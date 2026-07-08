import {
  addDoc,
  collection,
  db,
  serverTimestamp,
  updateDoc,
  doc
} from "./firebase-config.js";
import {
  getElement,
  requireLogin,
  showMessage,
  uploadImage
} from "./utils.js";

let currentUser = null;

const bookForm = getElement("bookForm");

if (bookForm) {
  bookForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    showMessage("uploadMessage", "Uploading book...", true);
    const imageURL = await uploadImage("books", currentUser.uid, getElement("bookImage").files[0]);

    const bookData = {
      sellerId: currentUser.uid,
      title: getElement("title").value.trim(),
      author: getElement("author").value.trim(),
      subject: getElement("subject").value.trim(),
      department: getElement("department").value.trim(),
      semester: Number(getElement("semester").value),
      price: Number(getElement("price").value),
      condition: getElement("condition").value,
      description: getElement("description").value.trim(),
      imageURL,
      status: "Available",
      createdAt: serverTimestamp()
    };

    const bookReference = await addDoc(collection(db, "books"), bookData);
    await updateDoc(doc(db, "books", bookReference.id), { bookId: bookReference.id });

    showMessage("uploadMessage", "Book uploaded successfully.", true);
    if (bookForm) {
      bookForm.reset();
    }
  } catch (error) {
    showMessage("uploadMessage", error.message);
  }
  });
}

requireLogin((user) => {
  currentUser = user;
});
