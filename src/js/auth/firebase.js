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
  aerr(msg[e.code] || "Something went wrong (" + (e.code || e.message) + "). Please try again.");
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

// 6-digit code login
const CODE_URL = "https://script.google.com/macros/s/AKfycbwF6GAEcFQjRUa4C8ry37pTf-78lfsi7Db5UrqfMkaIs1ldxFQ0nNzk2h3sCrSs-Kuy/exec";

async function askServer(action, code) {
  try {
    const idToken = await auth.currentUser.getIdToken();
    const res = await fetch(CODE_URL, { method: "POST", body: JSON.stringify({ action, idToken, code }) });
    return await res.json();
  } catch (e) {
    return { ok: false, message: "Could not reach the code server. Try again." };
  }
}

function showCodeBox(user) {
  const wrap = document.body.appendChild(document.createElement("div"));
  wrap.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center";
  wrap.innerHTML = `<div style="background:#fff;color:#111;padding:24px;border-radius:16px;width:280px;text-align:center">
    <h3>Enter your code</h3>
    <p id="cMsg">Sending code...</p>
    <input id="cIn" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="font-size:24px;letter-spacing:8px;text-align:center;width:100%;box-sizing:border-box;padding:8px">
    <p><button id="cOk">Verify</button> <button id="cNew">Resend</button> <button id="cNo">Cancel</button></p>
  </div>`;
  const q = s => wrap.querySelector(s);
  const send = async () => {
    q("#cMsg").textContent = "Sending code...";
    const r = await askServer("send");
    q("#cMsg").textContent = r.ok ? "Code sent to " + user.email + ". Check Spam too." : r.message;
  };
  q("#cIn").oninput = e => e.target.value = e.target.value.replace(/\D/g, "");
  q("#cNew").onclick = send;
  q("#cNo").onclick = () => { wrap.remove(); user.delete().catch(() => auth.signOut()); };
  q("#cOk").onclick = async () => {
    q("#cOk").disabled = true;
    const r = await askServer("verify", q("#cIn").value);
    q("#cOk").disabled = false;
    if (!r.ok) return q("#cMsg").textContent = r.message;
    await user.reload();
    wrap.remove();
    startSession({ id: user.email, name: user.displayName || "Rider", type: "email" }, true);
  };
  send();
}

const codeBaseSubmit = submitAuth;
submitAuth = async function () {
  if (A.method !== "email") return codeBaseSubmit();
  const email = val("aEmail").trim(), pw = val("aPw");
  try {
    let user;
    if (A.mode === "signup") {
      const name = val("aName");
      ({ user } = await auth.createUserWithEmailAndPassword(email, pw));
      await user.updateProfile({ displayName: name });
    } else {
      ({ user } = await auth.signInWithEmailAndPassword(email, pw));
    }
    if (user.emailVerified) return startSession({ id: user.email, name: user.displayName || "Rider", type: "email" }, true);
    showCodeBox(user);
  } catch (e) { niceError(e); }
};

// Signup-only verification
submitAuth = async function () {
  if (A.method !== "email") return codeBaseSubmit();
  const email = val("aEmail").trim(), pw = val("aPw");
  const enter = u => startSession({ id: u.email, name: u.displayName || "Rider", type: "email" }, true);
  try {
    if (A.mode !== "signup") {
      const { user } = await auth.signInWithEmailAndPassword(email, pw);
      if (user.emailVerified) return enter(user);
      await auth.signOut();
      return aerr("Sign up not finished. Tap Create account with the same details.");
    }
    const name = val("aName").trim();
    const agree = document.querySelector('#authBody input[type="checkbox"]');
    if (!name) return aerr("Enter your name.");
    if (agree && !agree.checked) return aerr("Please agree to the Terms and Privacy Policy.");
    let user;
    try {
      ({ user } = await auth.createUserWithEmailAndPassword(email, pw));
    } catch (e) {
      if (e.code !== "auth/email-already-in-use") throw e;
      try { ({ user } = await auth.signInWithEmailAndPassword(email, pw)); }
      catch (_) { throw e; }
      if (user.emailVerified) { await auth.signOut(); throw e; }
    }
    await user.updateProfile({ displayName: name });
    showCodeBox(user);
  } catch (e) { niceError(e); }
};

// RUTA-styled code box
showCodeBox = function (user) {
  clearInterval(A.tm);
  A.step = "otp";
  const dest = user.email.replace(/^(.{2}).*(@.*)$/, "$1\u2022\u2022\u2022$2");
  $("#authBody").innerHTML = `<div class="logo big"><i></i>RUTA</div>
    <h1 class="h1">Enter your code</h1>
    <p class="sub" id="cMsg">Sending code...</p>
    <input class="otp" id="aOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="\u00b7\u00b7\u00b7\u00b7\u00b7\u00b7">
    <div class="err" id="authErr"></div>
    <button class="btn" id="cOk">Verify</button>
    <div class="between" style="margin-top:14px"><button class="lnk" id="resend">Resend code</button><button class="lnk" id="cNo">Go back</button></div>`;
  $("#auth").classList.add("on");
  const input = $("#aOtp"), ok = $("#cOk"), again = $("#resend"), msg = $("#cMsg");

  const send = async () => {
    aerr("");
    again.disabled = true;
    msg.textContent = "Sending code...";
    const r = await askServer("send");
    if (r.ok) msg.textContent = "We sent a 6-digit code to " + dest + ". Check Spam too.";
    else { msg.textContent = "Enter the 6-digit code for " + dest + "."; aerr(r.message); }
    let left = 60;
    clearInterval(A.tm);
    const tick = () => {
      again.disabled = left > 0;
      again.textContent = left > 0 ? "Resend in " + left + "s" : "Resend code";
      if (left-- <= 0) clearInterval(A.tm);
    };
    tick();
    A.tm = setInterval(tick, 1000);
  };

  const verify = async () => {
    if (ok.disabled) return;
    if (input.value.length !== 6) return aerr("Enter all 6 digits.");
    ok.disabled = true;
    aerr("");
    const r = await askServer("verify", input.value);
    if (!r.ok) { ok.disabled = false; return aerr(r.message); }
    clearInterval(A.tm);
    await user.reload();
    A.step = "form";
    startSession({ id: user.email, name: user.displayName || "Rider", type: "email" }, true);
  };

  input.oninput = () => { input.value = input.value.replace(/\D/g, ""); if (input.value.length === 6) verify(); };
  ok.onclick = verify;
  again.onclick = send;
  $("#cNo").onclick = async () => {
    clearInterval(A.tm);
    await user.delete().catch(() => auth.signOut());
    A.step = "form";
    renderAuth();
  };
  send();
};

// Keep sign-up details on Go back (held in memory only, never saved)
let signupDraft = null;

const codeScreen = showCodeBox;
showCodeBox = function (user) {
  if ($("#aName")) signupDraft = {
    name: val("aName"), email: val("aEmail"), pw: val("aPw"), cc: val("aCC"),
    terms: !!($("#aTerms") && $("#aTerms").checked)
  };
  codeScreen(user);
  $("#cNo").onclick = () => {
    clearInterval(A.tm);
    A.step = "form"; A.mode = "signup"; A.method = "email";
    renderAuth();
    const d = signupDraft;
    if (!d) return;
    $("#aName").value = d.name;
    $("#aEmail").value = d.email;
    $("#aPw").value = d.pw;
    $("#aCC").value = d.cc;
    $("#aTerms").checked = d.terms;
    pwMeter();
  };
};

// Pressing Create account again reuses the unfinished account
const signupSubmit = submitAuth;
submitAuth = async function () {
  const u = auth.currentUser;
  if (A.method !== "email" || A.mode !== "signup" || !u || u.emailVerified) return signupSubmit();
  aerr("");
  const name = val("aName").trim(), email = val("aEmail").trim().toLowerCase(), pw = val("aPw");
  try {
    if (u.email !== email) {
      await u.delete().catch(() => auth.signOut());
      return signupSubmit();
    }
    if (!name) return aerr("Enter your name.");
    if (pw.length < 8) return aerr("Password needs at least 8 characters.");
    if (!$("#aTerms").checked) return aerr("Please agree to the Terms and Privacy Policy.");
    try { await u.updatePassword(pw); await u.updateProfile({ displayName: name }); } catch (_) { await auth.signOut(); return signupSubmit(); }
    showCodeBox(u);
  } catch (e) { niceError(e); }
};

// Save the engine cc once the account is verified
const enterSession = startSession;
startSession = function (u, keep) {
  if (signupDraft && u.id === signupDraft.email.trim().toLowerCase() && +signupDraft.cc) u.cc = +signupDraft.cc;
  signupDraft = null;
  return enterSession(u, keep);
};

// RUTA password reset (code version)
let fp = { email: "", code: "" };

async function forgotServer(action, extra) {
  try {
    const res = await fetch(CODE_URL, { method: "POST",
      body: JSON.stringify(Object.assign({ action, email: fp.email }, extra)) });
    return await res.json();
  } catch (e) { return { ok: false, message: "Could not reach the server. Try again." }; }
}

const renderBeforeReset = renderAuth;
renderAuth = function (...args) {
  const typed = val("aEmail");
  renderBeforeReset(...args);
  if (A.step === "forgot") {
    $("#authBody .h1").textContent = "Find your account";
    $("#authBody .sub").textContent = "Enter your email and we'll send you a 6-digit code.";
    $("#authBody .btn").textContent = "Continue";
    $("#aEmail").value = typed || fp.email;
  }
  if (A.step === "reset") {
    $("#authBody .stack").insertAdjacentHTML("beforeend",
      '<div class="field"><label class="lbl">Confirm password</label><input id="aPw2" type="password" autocomplete="new-password"></div>');
    $("#authBody .sub").textContent = "Create a new password for " + fp.email + ".";
    $("#authBody .btn").textContent = "Change password";
    $("#authBody .btn").insertAdjacentHTML("afterend",
      '<p class="swap"><a href="#" onclick="setMode(\'login\');return false">Cancel</a></p>');
  }
};

function showResetCode() {
  clearInterval(A.tm);
  A.step = "otp";
  $("#authBody").innerHTML = `<div class="logo big"><i></i>RUTA</div>
    <h1 class="h1">Enter security code</h1>
    <p class="sub" id="fMsg"></p>
    <input class="otp" id="fCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="\u00b7\u00b7\u00b7\u00b7\u00b7\u00b7">
    <div class="err" id="authErr"></div>
    <button class="btn" id="fOk">Continue</button>
    <div class="between" style="margin-top:14px"><button class="lnk" id="fAgain">Resend code</button><button class="lnk" id="fBack">Not you?</button></div>`;
  $("#fMsg").textContent = "If " + fp.email + " has a RUTA account, we sent it a code. Check Spam too.";
  const input = $("#fCode"), ok = $("#fOk"), again = $("#fAgain");
  const countdown = () => {
    let left = 60;
    const tick = () => {
      again.disabled = left > 0;
      again.textContent = left > 0 ? "Resend in " + left + "s" : "Resend code";
      if (left-- <= 0) clearInterval(A.tm);
    };
    clearInterval(A.tm);
    tick();
    A.tm = setInterval(tick, 1000);
  };
  const check = async () => {
    if (ok.disabled) return;
    if (input.value.length !== 6) return aerr("Enter all 6 digits.");
    ok.disabled = true;
    aerr("");
    const r = await forgotServer("forgotCheck", { code: input.value });
    if (!ok.isConnected) return;
    if (!r.ok) { ok.disabled = false; return aerr(r.message); }
    clearInterval(A.tm);
    fp.code = input.value;
    A.step = "reset";
    renderAuth();
  };
  input.oninput = () => { input.value = input.value.replace(/\D/g, ""); if (input.value.length === 6) check(); };
  ok.onclick = check;
  again.onclick = async () => {
    aerr("");
    again.disabled = true;
    const r = await forgotServer("forgotSend");
    if (!r.ok) aerr(r.message);
    countdown();
  };
  $("#fBack").onclick = () => { clearInterval(A.tm); A.step = "forgot"; renderAuth(); };
  countdown();
}

forgotGo = async function () {
  const email = val("aEmail").trim().toLowerCase();
  if (!email) return aerr("Enter your email address.");
  const btn = $("#authBody .btn");
  btn.disabled = true;
  aerr("");
  fp = { email, code: "" };
  const r = await forgotServer("forgotSend");
  if (!btn.isConnected) return;
  if (r.ok || /wait a minute/.test(r.message)) return showResetCode();
  btn.disabled = false;
  aerr(r.message);
};

doReset = async function () {
  const pw = val("aPw");
  if (pw.length < 8 || pwScore(pw) < 2) return aerr("Use 8+ characters with a number or capital letter.");
  if (pw !== val("aPw2")) return aerr("The passwords don't match.");
  const btn = $("#authBody .btn");
  btn.disabled = true;
  aerr("");
  const r = await forgotServer("forgotSet", { code: fp.code, password: pw });
  if (!r.ok) { btn.disabled = false; return aerr(r.message); }
  try {
    const { user } = await auth.signInWithEmailAndPassword(fp.email, pw);
    fp = { email: "", code: "" };
    A.step = "form";
    startSession({ id: user.email, name: user.displayName || "Rider", type: "email" }, true);
  } catch (e) { setMode("login"); aerr("Password changed. Log in with your new password."); }
};