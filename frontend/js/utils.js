import {
  auth,
  db,
  doc,
  getDoc,
  onAuthStateChanged,
  signOut
} from "./firebase-config.js";
import { cloudinaryConfig } from "./cloudinary-config.js";

export const collegeDomain = "@student.tce.edu";

export function isCollegeEmail(email) {
  return email.toLowerCase().endsWith(collegeDomain);
}

export function getElement(id) {
  return document.getElementById(id);
}

export function showMessage(id, text, isSuccess = false) {
  const element = getElement(id);
  if (!element) return;
  element.textContent = text;
  element.style.color = isSuccess ? "#15803d" : "#b91c1c";
}

export function getQueryValue(name) {
  return new URLSearchParams(window.location.search).get(name);
}

export async function getUserProfile(uid) {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export function profileIsComplete(profile) {
  return Boolean(
    profile &&
    profile.name &&
    profile.registerNumber &&
    profile.department &&
    profile.year &&
    profile.phone
  );
}

export async function uploadImage(folder, uid, file) {
  if (!file) return "";

  if (
    cloudinaryConfig.cloudName === "YOUR_CLOUDINARY_CLOUD_NAME" ||
    cloudinaryConfig.uploadPreset === "YOUR_UNSIGNED_UPLOAD_PRESET"
  ) {
    throw new Error("Please add your Cloudinary cloud name and unsigned upload preset.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", cloudinaryConfig.uploadPreset);
  formData.append("folder", `nextchapter/${folder}/${uid}`);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData
    }
  );

  if (!response.ok) {
    throw new Error("Cloudinary image upload failed.");
  }

  const result = await response.json();
  return result.secure_url;
}

export function createNavigation() {
  const nav = getElement("mainNav");
  if (!nav) return;

  nav.innerHTML = `
    <a href="browse.html">Browse</a>
    <a href="upload.html">Upload</a>
    <a href="mybooks.html">My Books</a>
    <a href="requests.html">Requests</a>
    <a href="chat.html">Chats</a>
    <a href="profile.html">Profile</a>
    <button id="logoutButton" type="button">Logout</button>
  `;

  getElement("logoutButton").addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "login.html";
  });
}

export function requireLogin(callback, options = {}) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = "login.html";
      return;
    }

    if (!isCollegeEmail(user.email || "")) {
      await signOut(auth);
      window.location.href = "login.html";
      return;
    }

    if (!options.allowUnverifiedEmail && !user.emailVerified) {
      window.location.href = "verify-email.html";
      return;
    }

    // Firestore rules check email_verified, so keep the ID token fresh.
    if (user.emailVerified) {
      await user.getIdToken(true);
    }

    const profile = await getUserProfile(user.uid);

    if (!options.allowIncompleteProfile && !profileIsComplete(profile)) {
      window.location.href = "profile.html";
      return;
    }

    createNavigation();
    callback(user, profile);
  });
}

export function formatMoney(value) {
  return `Rs. ${Number(value || 0).toFixed(0)}`;
}

export function statusClass(status) {
  return String(status || "").toLowerCase();
}
