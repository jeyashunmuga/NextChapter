import {
  db,
  doc,
  serverTimestamp,
  setDoc
} from "./firebase-config.js";
import {
  getElement,
  requireLogin,
  showMessage,
  uploadImage
} from "./utils.js";

let currentUser = null;
let currentProfile = null;

function fillProfileForm(user, profile) {
  currentUser = user;
  currentProfile = profile || {};

  getElement("profileEmail").textContent = user.email;
  getElement("name").value = currentProfile.name || "";
  getElement("registerNumber").value = currentProfile.registerNumber || "";
  getElement("department").value = currentProfile.department || "";
  getElement("year").value = currentProfile.year || "";
  getElement("phone").value = currentProfile.phone || "";

  getElement("profileName").textContent = currentProfile.name || "Complete your profile";
  getElement("booksSold").textContent = currentProfile.booksSold || 0;
  getElement("booksBought").textContent = currentProfile.booksBought || 0;
  getElement("averageRating").textContent = Number(currentProfile.rating || 0).toFixed(1);

  if (currentProfile.profileImage) {
    getElement("profilePreview").src = currentProfile.profileImage;
  }
}

const profileImageInput = getElement("profileImage");
const profileForm = getElement("profileForm");

if (profileImageInput) {
  profileImageInput.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file) {
      getElement("profilePreview").src = URL.createObjectURL(file);
    }
  });
}

if (profileForm) {
  profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    showMessage("profileMessage", "Saving profile...", true);
    const file = getElement("profileImage").files[0];
    const uploadedImage = file
      ? await uploadImage("profiles", currentUser.uid, file)
      : currentProfile.profileImage || "";

    await setDoc(doc(db, "users", currentUser.uid), {
      uid: currentUser.uid,
      email: currentUser.email,
      name: getElement("name").value.trim(),
      registerNumber: getElement("registerNumber").value.trim(),
      department: getElement("department").value.trim(),
      year: getElement("year").value,
      phone: getElement("phone").value.trim(),
      profileImage: uploadedImage,
      rating: currentProfile.rating || 0,
      ratingCount: currentProfile.ratingCount || 0,
      booksSold: currentProfile.booksSold || 0,
      booksBought: currentProfile.booksBought || 0,
      updatedAt: serverTimestamp()
    }, { merge: true });

    showMessage("profileMessage", "Profile saved successfully.", true);
    setTimeout(() => window.location.href = "dashboard.html", 800);
  } catch (error) {
    showMessage("profileMessage", error.message);
  }
  });
}

requireLogin(fillProfileForm, { allowIncompleteProfile: true });
