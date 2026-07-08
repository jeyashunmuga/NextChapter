import {
  addDoc,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "./firebase-config.js";
import {
  formatMoney,
  getUserProfile,
  requireLogin,
  showMessage,
  statusClass
} from "./utils.js";
import {
  createQrPayload,
  createRandomQrToken,
  payloadMatchesRequest
} from "./qr.js";

let currentUser = null;
let stopRequestsListener = null;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

async function getBook(bookId) {
  const snapshot = await getDoc(doc(db, "books", bookId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

async function getRequestRows(fieldName) {
  const requestQuery = query(collection(db, "requests"), where(fieldName, "==", currentUser.uid));
  const snapshot = await getDocs(requestQuery);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

async function expireRequest(request) {
  if (!request || !request.id) return;

  await updateDoc(doc(db, "requests", request.id), {
    status: "Expired",
    qrToken: null,
    qrExpiresAt: null
  });
  await updateDoc(doc(db, "books", request.bookId), { status: "Available" });
}

async function acceptRequest(request) {
  const qrToken = createRandomQrToken();
  const qrExpiresAt = Date.now() + ONE_DAY_MS;

  await updateDoc(doc(db, "requests", request.id), {
    status: "Accepted",
    qrToken,
    qrExpiresAt
  });
  await updateDoc(doc(db, "books", request.bookId), { status: "Reserved" });

  const chatReference = await addDoc(collection(db, "chats"), {
    requestId: request.id,
    buyerId: request.buyerId,
    sellerId: request.sellerId,
    bookId: request.bookId,
    createdAt: serverTimestamp()
  });
  await updateDoc(doc(db, "chats", chatReference.id), { chatId: chatReference.id });

  const competingQuery = query(
    collection(db, "requests"),
    where("bookId", "==", request.bookId),
    where("status", "==", "Pending")
  );
  const competingSnapshot = await getDocs(competingQuery);
  for (const item of competingSnapshot.docs) {
    if (item.id !== request.id) {
      await updateDoc(doc(db, "requests", item.id), { status: "Rejected" });
    }
  }

  showMessage("requestMessage", "Request accepted and chat enabled.", true);
  loadRequests();
}

async function rejectRequest(request) {
  await updateDoc(doc(db, "requests", request.id), { status: "Rejected" });
  showMessage("requestMessage", "Request rejected.", true);
  loadRequests();
}

async function updateAverageRating(toUser, stars) {
  const profile = await getUserProfile(toUser);
  const oldTotal = Number(profile.rating || 0) * Number(profile.ratingCount || 0);
  const newCount = Number(profile.ratingCount || 0) + 1;
  const newAverage = (oldTotal + stars) / newCount;

  await updateDoc(doc(db, "users", toUser), {
    rating: newAverage,
    ratingCount: newCount
  });
}

async function rateUser(request, toUser) {
  const stars = Number(prompt("Enter rating from 1 to 5"));
  if (!stars || stars < 1 || stars > 5) {
    showMessage("requestMessage", "Rating must be between 1 and 5.");
    return;
  }

  const review = prompt("Optional review") || "";
  await addDoc(collection(db, "ratings"), {
    requestId: request.id,
    fromUser: currentUser.uid,
    toUser,
    stars,
    review,
    createdAt: serverTimestamp()
  });
  await updateAverageRating(toUser, stars);
  showMessage("requestMessage", "Rating saved.", true);
}

function buildScannerBox() {
  let scanner = document.getElementById("scannerBox");
  if (scanner) scanner.remove();

  const container = document.querySelector(".container.section");
  if (!container) return null;

  scanner = document.createElement("section");
  scanner.id = "scannerBox";
  scanner.className = "card";
  scanner.innerHTML = `
    <h2>Scan Seller QR</h2>
    <video id="qrVideo" style="width:100%;max-height:320px;border-radius:8px;background:#111"></video>
    <canvas id="qrCanvas" class="hidden"></canvas>
    <div class="request-actions" style="margin-top:12px">
      <button id="manualQrButton" class="button secondary" type="button">Paste QR Text</button>
      <button id="closeScannerButton" class="button danger" type="button">Close</button>
    </div>
  `;
  container.appendChild(scanner);
  return scanner;
}

async function completeRequest(request, payloadText) {
  if (!payloadText) return;

  if (!payloadMatchesRequest(payloadText, request)) {
    if (request.status === "Accepted" && Number(request.qrExpiresAt || 0) <= Date.now()) {
      await expireRequest(request);
      showMessage("requestMessage", "This QR code has expired. The book is available again.", false);
    } else {
      showMessage("requestMessage", "QR details do not match this request.");
    }
    return;
  }

  await updateDoc(doc(db, "requests", request.id), { status: "Completed" });
  await updateDoc(doc(db, "books", request.bookId), { status: "Sold" });
  await updateDoc(doc(db, "users", request.sellerId), { booksSold: increment(1) });
  await updateDoc(doc(db, "users", request.buyerId), { booksBought: increment(1) });
  showMessage("requestMessage", "Exchange verified and completed.", true);
  loadRequests();
}

async function completeWithQr(request) {
  const scanner = buildScannerBox();
  if (!scanner) return;

  const video = document.getElementById("qrVideo");
  const canvas = document.getElementById("qrCanvas");
  const context = canvas.getContext("2d");
  let stream = null;
  let stopped = false;

  function stopScanner() {
    stopped = true;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    scanner.remove();
  }

  document.getElementById("closeScannerButton").addEventListener("click", stopScanner);
  document.getElementById("manualQrButton").addEventListener("click", async () => {
    const payloadText = prompt("Paste the scanned QR code text here");
    await completeRequest(request, payloadText);
    stopScanner();
  });

  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    video.srcObject = stream;
    await video.play();

    function scanFrame() {
      if (stopped) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code) {
          completeRequest(request, code.data);
          stopScanner();
          return;
        }
      }
      requestAnimationFrame(scanFrame);
    }

    scanFrame();
  } catch (error) {
    showMessage("requestMessage", "Camera unavailable. Use Paste QR Text instead.");
  }
}

function showQr(button, request) {
  const box = document.getElementById(`qr-${request.id}`);
  box.innerHTML = "";
  new QRCode(box, {
    text: createQrPayload(request),
    width: 160,
    height: 160
  });
  button.disabled = true;
}

async function requestCard(request, type) {
  const book = await getBook(request.bookId);
  const otherId = type === "sent" ? request.sellerId : request.buyerId;
  const otherUser = await getUserProfile(otherId);
  const otherName = otherUser && otherUser.name ? otherUser.name : "Student";
  const title = book ? book.title : "Deleted book";

  const sellerActions = request.status === "Pending" && type === "received"
    ? `<button class="button accept" data-id="${request.id}">Accept</button>
       <button class="button danger reject" data-id="${request.id}">Reject</button>`
    : "";

  const qrAction = request.status === "Accepted" && type === "received"
    ? `<button class="button secondary qr" data-id="${request.id}">Show QR</button><div id="qr-${request.id}"></div>`
    : "";

  const verifyAction = request.status === "Accepted" && type === "sent"
    ? `<button class="button verify" data-id="${request.id}">Verify QR</button>`
    : "";

  const ratingAction = request.status === "Completed"
    ? `<button class="button secondary rate" data-id="${request.id}" data-user="${otherId}">Rate ${otherName}</button>`
    : "";

  return `
    <article class="card">
      <h3>${title}</h3>
      <p class="muted">${type === "sent" ? "Seller" : "Buyer"}: ${otherName}</p>
      <p>${book ? formatMoney(book.price) : ""}</p>
      <p class="status ${statusClass(request.status)}">${request.status}</p>
      <div class="request-actions">${sellerActions}${qrAction}${verifyAction}${ratingAction}</div>
    </article>
  `;
}

async function renderRequestList(elementId, requests, type) {
  const element = document.getElementById(elementId);
  const section = document.getElementById(`${type === "sent" ? "sent" : "received"}Section`);

  if (!element || !section) return;

  if (requests.length === 0) {
    element.innerHTML = `<p class="muted">${type === "sent" ? "No requests you made yet." : "No requests received yet."}</p>`;
    section.classList.remove("hidden");
    return;
  }

  section.classList.remove("hidden");

  const cards = [];
  for (const request of requests) {
    cards.push(await requestCard(request, type));
  }
  element.innerHTML = cards.join("");
}

function bindRequestButtons(allRequests) {
  document.querySelectorAll(".accept").forEach((button) => {
    button.addEventListener("click", () => acceptRequest(allRequests.find((item) => item.id === button.dataset.id)));
  });

  document.querySelectorAll(".reject").forEach((button) => {
    button.addEventListener("click", () => rejectRequest(allRequests.find((item) => item.id === button.dataset.id)));
  });

  document.querySelectorAll(".qr").forEach((button) => {
    button.addEventListener("click", () => showQr(button, allRequests.find((item) => item.id === button.dataset.id)));
  });

  document.querySelectorAll(".verify").forEach((button) => {
    button.addEventListener("click", () => completeWithQr(allRequests.find((item) => item.id === button.dataset.id)));
  });

  document.querySelectorAll(".rate").forEach((button) => {
    button.addEventListener("click", () => {
      const request = allRequests.find((item) => item.id === button.dataset.id);
      rateUser(request, button.dataset.user);
    });
  });
}

async function refreshExpiredRequests(requests) {
  const now = Date.now();

  for (const request of requests) {
    if (request.status === "Accepted" && Number(request.qrExpiresAt || 0) <= now) {
      await expireRequest(request);
    }
  }
}

function loadRequests() {
  if (stopRequestsListener) {
    stopRequestsListener();
  }

  let sentRequests = [];
  let receivedRequests = [];

  const renderLists = async () => {
    await refreshExpiredRequests([...sentRequests, ...receivedRequests]);
    await renderRequestList("sentRequests", sentRequests, "sent");
    await renderRequestList("receivedRequests", receivedRequests, "received");
    bindRequestButtons([...sentRequests, ...receivedRequests]);
  };

  const sentQuery = query(collection(db, "requests"), where("buyerId", "==", currentUser.uid));
  const receivedQuery = query(collection(db, "requests"), where("sellerId", "==", currentUser.uid));

  const unsubscribeSent = onSnapshot(sentQuery, async (snapshot) => {
    sentRequests = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    await renderLists();
  });

  const unsubscribeReceived = onSnapshot(receivedQuery, async (snapshot) => {
    receivedRequests = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    await renderLists();
  });

  stopRequestsListener = () => {
    unsubscribeSent();
    unsubscribeReceived();
  };
}

requireLogin(async (user) => {
  currentUser = user;
  loadRequests();
});
