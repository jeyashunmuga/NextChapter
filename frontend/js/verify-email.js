import {
  auth,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signOut
} from "./firebase-config.js";
import {
  getElement,
  getUserProfile,
  isCollegeEmail,
  profileIsComplete,
  showMessage
} from "./utils.js";

let currentUser = null;

async function goToNextPage(user) {
  // Refresh the Firebase token after email verification before reading Firestore.
  await user.getIdToken(true);
  const profile = await getUserProfile(user.uid);
  window.location.href = profileIsComplete(profile) ? "dashboard.html" : "profile.html";
}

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

  currentUser = user;
  getElement("emailText").textContent = user.email;

  if (user.emailVerified) {
    await goToNextPage(user);
  }
});

getElement("checkButton").addEventListener("click", async () => {
  try {
    await reload(currentUser);

    if (!currentUser.emailVerified) {
      showMessage("verifyMessage", "Email is not verified yet. Open the link from your inbox first.");
      return;
    }

    await goToNextPage(currentUser);
  } catch (error) {
    showMessage("verifyMessage", error.message);
  }
});

getElement("resendButton").addEventListener("click", async () => {
  try {
    await sendEmailVerification(currentUser);
    showMessage("verifyMessage", "Verification link sent again. Check inbox and spam folder.", true);
  } catch (error) {
    showMessage("verifyMessage", error.message);
  }
});

getElement("logoutButton").addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "login.html";
});
