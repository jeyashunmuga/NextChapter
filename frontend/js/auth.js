import {
  auth,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword
} from "./firebase-config.js";
import {
  getElement,
  getUserProfile,
  isCollegeEmail,
  profileIsComplete,
  showMessage
} from "./utils.js";

let authMode = "login";

const loginTab = getElement("loginTab");
const signupTab = getElement("signupTab");
const authButton = getElement("authButton");
const authForm = getElement("authForm");

function setMode(mode) {
  authMode = mode;
  if (loginTab) {
    loginTab.classList.toggle("active", mode === "login");
  }
  if (signupTab) {
    signupTab.classList.toggle("active", mode === "signup");
  }
  if (authButton) {
    authButton.textContent = mode === "login" ? "Login" : "Create Account";
  }
  showMessage("authMessage", "");
}

async function redirectAfterLogin(user) {
  if (!user.emailVerified) {
    window.location.href = "verify-email.html";
    return;
  }

  // Refresh the Firebase token so Firestore receives email_verified: true.
  await user.getIdToken(true);

  const profile = await getUserProfile(user.uid);
  window.location.href = profileIsComplete(profile) ? "dashboard.html" : "profile.html";
}

if (loginTab) {
  loginTab.addEventListener("click", () => setMode("login"));
}

if (signupTab) {
  signupTab.addEventListener("click", () => setMode("signup"));
}

if (!authForm) {
  throw new Error("Auth form not found on this page.");
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = getElement("email").value.trim();
  const password = getElement("password").value;

  if (!isCollegeEmail(email)) {
    showMessage("authMessage", "Only @student.tce.edu email addresses are allowed.");
    return;
  }

  try {
    authButton.disabled = true;
    const result = authMode === "login"
      ? await signInWithEmailAndPassword(auth, email, password)
      : await createUserWithEmailAndPassword(auth, email, password);

    if (authMode === "signup") {
      await sendEmailVerification(result.user);
      showMessage("authMessage", "Account created. Verification link sent to your college email.", true);
      window.location.href = "verify-email.html";
      return;
    }

    await redirectAfterLogin(result.user);
  } catch (error) {
    showMessage("authMessage", error.message);
  } finally {
    authButton.disabled = false;
  }
});
