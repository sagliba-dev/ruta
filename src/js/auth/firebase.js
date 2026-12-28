firebase.initializeApp({
  apiKey: "AIzaSyC8bmS7zqpRKja04g9NtkRof3j-GPGmwzs",
  authDomain: "ruta-64d17.firebaseapp.com",
  projectId: "ruta-64d17",
  storageBucket: "ruta-64d17.firebasestorage.app",
  messagingSenderId: "179150966767",
  appId: "1:179150966767:web:2d0b354f9bd1b41760301a"
});
const auth = firebase.auth();

// Google: opens the real account chooser
async function realGoogle() {
  try {
    const { user } = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    startSession({ id: "g:" + user.email, name: user.displayName, type: "google" }, true);
  } catch (e) { niceError(e); }
}

// Email: must click the link sent to the inbox
submitAuth = async function () {
  const email = val("aEmail").trim(), pw = val("aPw");
  try {
    if (A.mode === "signup") {
      const { user } = await auth.createUserWithEmailAndPassword(email, pw);
      await user.updateProfile({ displayName: val("aName") });
      await user.sendEmailVerification();
      return aerr("Check your email, click the link, then log in.");
    }
    const { user } = await auth.signInWithEmailAndPassword(email, pw);
    if (!user.emailVerified) return aerr("Please verify your email first.");
    startSession({ id: user.email, name: user.displayName || "Rider", type: "email" }, true);
  } catch (e) { niceError(e); }
};

// Hide the prototype note
const oldRender = renderAuth;
renderAuth = function (...args) {
  oldRender(...args);
  document.querySelectorAll("#authBody .fine").forEach(el => el.remove());
};

// Mobile number login (Firebase test numbers on the free plan)
const emailSubmit = submitAuth;
let captcha;
submitAuth = async function () {
  if (A.method === "email") return emailSubmit();
  const box = document.querySelector('#authBody input[placeholder^="9XX"]');
  const num = box.value.replace(/\D/g, "").replace(/^(63|0)/, "");
  if (!/^9\d{9}$/.test(num)) return aerr("Enter a valid mobile number.");
  const name = document.getElementById("aName") ? val("aName") : "";
  try {
    if (!captcha) {
      const div = document.body.appendChild(document.createElement("div"));
      captcha = new firebase.auth.RecaptchaVerifier(div, { size: "invisible" });
    }
    const sent = await auth.signInWithPhoneNumber("+63" + num, captcha);
    const code = prompt("Enter the 6-digit code");
    if (!code) return;
    const { user } = await sent.confirm(code.trim());
    if (name) await user.updateProfile({ displayName: name });
    startSession({ id: "p:" + user.phoneNumber, name: user.displayName || "Rider", type: "phone" }, true);
  } catch (e) { niceError(e); }
};

// Friendly error messages
function niceError(e) {
  // Closing the Google popup is not an error, so show nothing
  if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
  const msg = {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "That email already has an account. Log in instead.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many tries. Please wait a few minutes.",
    "auth/popup-blocked": "Allow popups for this site, then try again.",
    "auth/network-request-failed": "No internet connection. Please try again."
  };
  aerr(msg[e.code] || "Something went wrong. Please try again.");
}

// Mobile number limit: digits only, starts with 9, max 10 digits
document.addEventListener("input", e => {
  const box = e.target;
  if (!box.matches('#authBody input[placeholder^="9XX"]')) return;
  box.value = box.value.replace(/\D/g, "").replace(/^[^9]+/, "").slice(0, 10);
}, true);

// Hide mobile number (remove this block to bring it back)
const renderWithPhone = renderAuth;
renderAuth = function (...args) {
  A.method = "email";
  renderWithPhone(...args);
  document.querySelectorAll("#authBody button").forEach(b => {
    if (b.textContent.trim() === "Mobile number") b.parentElement.style.display = "none";
  });
};

// Force email only (remove this block to bring the number back)
function emailOnly() {
  const buttons = [...document.querySelectorAll("#authBody button")];
  const phone = buttons.find(b => b.textContent.trim() === "Mobile number");
  if (!phone) return;
  if (document.querySelector('#authBody input[placeholder^="9XX"]')) {
    const email = buttons.find(b => b.textContent.trim() === "Email");
    if (email) email.click();
    return;
  }
  phone.parentElement.style.display = "none";
}
new MutationObserver(emailOnly).observe(document.getElementById("authBody"), { childList: true, subtree: true });
emailOnly();