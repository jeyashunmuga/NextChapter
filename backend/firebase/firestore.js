import { db } from "./firebase-config.js";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js";

export function userRef(uid) {
  return doc(db, "users", uid);
}

export async function getUserProfile(uid) {
  const snapshot = await getDoc(userRef(uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export function saveUserProfile(uid, data) {
  return setDoc(userRef(uid), {
    ...data,
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export function updateDocument(collectionName, id, data) {
  return updateDoc(doc(db, collectionName, id), data);
}
