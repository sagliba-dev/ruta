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
  } catch (e) { aerr(e.message); }
}

// Email: must click the link sent to the inbox
const demoSubmit = submitAuth;
submitAuth = async function () {
  if (A.method !== "email") return demoSubmit(); // phone stays in demo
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
  } catch (e) { aerr(e.message); }
};