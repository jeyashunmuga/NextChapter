import { getElement, requireLogin } from "./utils.js";

requireLogin((user, profile) => {
  const welcomeText = getElement("welcomeText");
  if (!welcomeText) return;

  const name = profile && profile.name ? profile.name : user.email;
  welcomeText.textContent = `Welcome, ${name}`;
});
