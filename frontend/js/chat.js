import {
  addDoc,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where
} from "./firebase-config.js";
import {
  getElement,
  getUserProfile,
  requireLogin,
  showMessage
} from "./utils.js";

let currentUser = null;
let selectedChat = null;
let stopListening = null;

async function getBookTitle(bookId) {
  const snapshot = await getDoc(doc(db, "books", bookId));
  return snapshot.exists() ? snapshot.data().title : "Book";
}

async function getMyChats() {
  const buyerQuery = query(collection(db, "chats"), where("buyerId", "==", currentUser.uid));
  const sellerQuery = query(collection(db, "chats"), where("sellerId", "==", currentUser.uid));
  const buyerSnapshot = await getDocs(buyerQuery);
  const sellerSnapshot = await getDocs(sellerQuery);

  const chats = [];
  buyerSnapshot.forEach((item) => chats.push({ id: item.id, ...item.data() }));
  sellerSnapshot.forEach((item) => chats.push({ id: item.id, ...item.data() }));
  return chats;
}

async function renderChatList() {
  const chatList = getElement("chatList");
  const chats = await getMyChats();

  if (!chats.length) {
    chatList.innerHTML = "<p class='muted'>No accepted requests yet.</p>";
    return;
  }

  const rows = [];
  for (const chat of chats) {
    const otherId = chat.buyerId === currentUser.uid ? chat.sellerId : chat.buyerId;
    const otherProfile = await getUserProfile(otherId);
    rows.push(`
      <button class="chat-item" type="button" data-id="${chat.id}">
        <strong>${await getBookTitle(chat.bookId)}</strong><br>
        <span class="muted">${otherProfile && otherProfile.name ? otherProfile.name : "Student"}</span>
      </button>
    `);
  }

  chatList.innerHTML = rows.join("");
  chatList.querySelectorAll(".chat-item").forEach((button) => {
    button.addEventListener("click", () => {
      selectedChat = chats.find((chat) => chat.id === button.dataset.id);
      openChat(selectedChat);
    });
  });
}

async function openChat(chat) {
  getElement("chatTitle").textContent = await getBookTitle(chat.bookId);
  getElement("chatForm").classList.remove("hidden");

  if (stopListening) {
    stopListening();
  }

  const messagesQuery = query(
    collection(db, "chats", chat.id, "messages"),
    orderBy("timestamp", "asc")
  );

  stopListening = onSnapshot(messagesQuery, (snapshot) => {
    const messages = getElement("messages");
    messages.innerHTML = "";

    snapshot.forEach((item) => {
      const message = item.data();
      const bubble = document.createElement("div");
      bubble.className = message.senderId === currentUser.uid ? "bubble mine" : "bubble";
      bubble.textContent = message.text;
      messages.appendChild(bubble);
    });

    messages.scrollTop = messages.scrollHeight;
  });
}

const chatForm = getElement("chatForm");
if (chatForm) {
  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedChat) {
      showMessage("chatMessage", "Select a chat first.");
      return;
    }

    const input = getElement("messageText");
    if (!input) return;

    await addDoc(collection(db, "chats", selectedChat.id, "messages"), {
      senderId: currentUser.uid,
      text: input.value.trim(),
      timestamp: serverTimestamp()
    });

    input.value = "";
  });
}

requireLogin(async (user) => {
  currentUser = user;
  await renderChatList();
});
