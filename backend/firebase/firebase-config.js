import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAzvtT3oZmUufFI4_MGboD04AxOBuPulVg",
  authDomain: "nextchapter-7177a.firebaseapp.com",
  projectId: "nextchapter-7177a",
  messagingSenderId: "1071576635907",
  appId: "1:1071576635907:web:c59d100b8b098852f14c36",
  measurementId: "G-BFF16Y3EKX"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
