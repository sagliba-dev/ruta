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

// Email only: hide the Mobile number tab and the prototype note
const oldRender = renderAuth;
renderAuth = function (...args) {
  A.method = "email";
  oldRender(...args);
  document.querySelectorAll("#authBody button").forEach(b => {
    if (b.textContent.trim() === "Mobile number") b.parentElement.style.display = "none";
  });
  document.querySelectorAll("#authBody .fine").forEach(el => el.remove());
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