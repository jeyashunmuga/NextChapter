import {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where
} from "./firebase-config.js";
import {
  formatMoney,
  getElement,
  getQueryValue,
  getUserProfile,
  requireLogin,
  showMessage,
  statusClass
} from "./utils.js";

let currentUser = null;
let allAvailableBooks = [];
const fallbackBookImage = "assets/images/bookshelf.svg";

async function getBook(bookId) {
  const snapshot = await getDoc(doc(db, "books", bookId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

async function sellerName(sellerId) {
  const profile = await getUserProfile(sellerId);
  return profile && profile.name ? profile.name : "Student seller";
}

function bookCard(book, seller) {
  return `
    <article class="card book-card" data-id="${book.id}">
      <img class="book-image" src="${book.imageURL || fallbackBookImage}" alt="${book.title}">
      <h2>${book.title}</h2>
      <p class="muted">${book.author}</p>
      <p><strong>${formatMoney(book.price)}</strong></p>
      <p>${book.condition}</p>
      <p class="muted">Seller: ${seller}</p>
    </article>
  `;
}

async function renderBrowseBooks() {
  const grid = getElement("booksGrid");
  if (!grid) return;

  const search = getElement("searchInput").value.toLowerCase();
  const department = getElement("departmentFilter").value.toLowerCase();
  const semester = getElement("semesterFilter").value;

  const filteredBooks = allAvailableBooks.filter((book) => {
    const matchesSearch =
      book.title.toLowerCase().includes(search) ||
      book.subject.toLowerCase().includes(search);
    const matchesDepartment = !department || book.department.toLowerCase().includes(department);
    const matchesSemester = !semester || String(book.semester) === semester;
    return matchesSearch && matchesDepartment && matchesSemester;
  });

  const cards = [];
  for (const book of filteredBooks) {
    cards.push(bookCard(book, await sellerName(book.sellerId)));
  }

  grid.innerHTML = cards.join("");
  showMessage("browseMessage", filteredBooks.length ? "" : "No available books found.");

  grid.querySelectorAll(".book-card").forEach((card) => {
    card.addEventListener("click", () => {
      window.location.href = `book.html?id=${card.dataset.id}`;
    });
  });
}

async function loadBrowsePage() {
  const grid = getElement("booksGrid");
  if (!grid) return;

  const booksQuery = query(collection(db, "books"), where("status", "==", "Available"));
  const snapshot = await getDocs(booksQuery);
  allAvailableBooks = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
  await renderBrowseBooks();

  ["searchInput", "departmentFilter", "semesterFilter"].forEach((id) => {
    getElement(id).addEventListener("input", renderBrowseBooks);
  });

  getElement("clearFilters").addEventListener("click", () => {
    getElement("searchInput").value = "";
    getElement("departmentFilter").value = "";
    getElement("semesterFilter").value = "";
    renderBrowseBooks();
  });
}

async function requestBook(book) {
  if (book.sellerId === currentUser.uid) {
    showMessage("bookMessage", "You cannot request your own book.");
    return;
  }

  const duplicateQuery = query(
    collection(db, "requests"),
    where("buyerId", "==", currentUser.uid),
    where("bookId", "==", book.id)
  );
  const duplicateSnapshot = await getDocs(duplicateQuery);

  if (!duplicateSnapshot.empty) {
    showMessage("bookMessage", "You have already requested this book.");
    return;
  }

  const requestReference = await addDoc(collection(db, "requests"), {
    buyerId: currentUser.uid,
    sellerId: book.sellerId,
    bookId: book.id,
    status: "Pending",
    createdAt: serverTimestamp()
  });
  await updateDoc(doc(db, "requests", requestReference.id), { requestId: requestReference.id });

  showMessage("bookMessage", "Request sent to the seller.", true);
}

async function loadBookDetails() {
  const wrapper = getElement("bookDetails");
  if (!wrapper) return;

  const book = await getBook(getQueryValue("id"));
  if (!book) {
    wrapper.innerHTML = "<p>Book not found.</p>";
    return;
  }

  const seller = await sellerName(book.sellerId);
  const canRequest = book.status === "Available" && book.sellerId !== currentUser.uid;

  wrapper.innerHTML = `
    <img class="book-details-image" src="${book.imageURL || fallbackBookImage}" alt="${book.title}">
    <article class="card">
      <h1>${book.title}</h1>
      <p class="muted">${book.description}</p>
      <div class="meta-list">
        <div><span>Author</span><strong>${book.author}</strong></div>
        <div><span>Subject</span><strong>${book.subject}</strong></div>
        <div><span>Department</span><strong>${book.department}</strong></div>
        <div><span>Semester</span><strong>${book.semester}</strong></div>
        <div><span>Condition</span><strong>${book.condition}</strong></div>
        <div><span>Price</span><strong>${formatMoney(book.price)}</strong></div>
        <div><span>Seller</span><strong>${seller}</strong></div>
        <div><span>Status</span><strong class="status ${statusClass(book.status)}">${book.status}</strong></div>
      </div>
      <button id="requestBookButton" class="button" ${canRequest ? "" : "disabled"}>Request Book</button>
    </article>
  `;

  getElement("requestBookButton").addEventListener("click", () => requestBook(book));
}

async function hasActiveRequests(bookId) {
  const activeQuery = query(
    collection(db, "requests"),
    where("bookId", "==", bookId),
    where("status", "in", ["Pending", "Accepted"])
  );
  const snapshot = await getDocs(activeQuery);
  return !snapshot.empty;
}

async function editBook(book) {
  if (book.status !== "Available") {
    showMessage("myBooksMessage", "Only available books can be edited.");
    return;
  }

  const newPrice = prompt("Enter updated price", book.price);
  const newDescription = prompt("Enter updated description", book.description);
  if (newPrice === null || newDescription === null) return;

  await updateDoc(doc(db, "books", book.id), {
    price: Number(newPrice),
    description: newDescription.trim()
  });
  showMessage("myBooksMessage", "Book updated.", true);
  loadMyBooksPage();
}

async function deleteBook(book) {
  if (await hasActiveRequests(book.id)) {
    showMessage("myBooksMessage", "Cannot delete a book with active requests.");
    return;
  }

  if (!confirm("Delete this book?")) return;
  await deleteDoc(doc(db, "books", book.id));
  showMessage("myBooksMessage", "Book deleted.", true);
  loadMyBooksPage();
}

async function loadMyBooksPage() {
  const grid = getElement("myBooksGrid");
  if (!grid) return;

  try {
    const myBooksQuery = query(collection(db, "books"), where("sellerId", "==", currentUser.uid));
    const snapshot = await getDocs(myBooksQuery);
    const books = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));

    grid.innerHTML = books.map((book) => `
      <article class="card">
        <img class="book-image" src="${book.imageURL || fallbackBookImage}" alt="${book.title}">
        <h2>${book.title}</h2>
        <p class="status ${statusClass(book.status)}">${book.status}</p>
        <p>${formatMoney(book.price)}</p>
        <div class="request-actions">
          <button class="button secondary edit-book" data-id="${book.id}">Edit</button>
          <button class="button danger delete-book" data-id="${book.id}">Delete</button>
        </div>
      </article>
    `).join("");

    showMessage("myBooksMessage", books.length ? "" : "You have not uploaded any books.");

    grid.querySelectorAll(".edit-book").forEach((button) => {
      button.addEventListener("click", () => editBook(books.find((book) => book.id === button.dataset.id)));
    });

    grid.querySelectorAll(".delete-book").forEach((button) => {
      button.addEventListener("click", () => deleteBook(books.find((book) => book.id === button.dataset.id)));
    });
  } catch (error) {
    showMessage("myBooksMessage", error.message);
  }
}

requireLogin(async (user) => {
  currentUser = user;
  await loadBrowsePage();
  await loadBookDetails();
  await loadMyBooksPage();
});
