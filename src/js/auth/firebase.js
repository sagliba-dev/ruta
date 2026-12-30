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
  const keep = $("#aKeep") ? $("#aKeep").checked : true;
  auth.setPersistence(keep ? "local" : "session");
  try {
    const { user } = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    startSession({ id: "g:" + user.email, name: user.displayName, type: "google" }, keep);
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
    const keep = $("#aKeep") ? $("#aKeep").checked : true;
  auth.setPersistence(keep ? "local" : "session");
  const enter = u => startSession({ id: u.email, name: u.displayName || "Rider", type: "email" }, keep);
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

const appLogout = logout;
logout = function (toSignup) {
  auth.signOut();
  appLogout(toSignup);
};

// RUTA: Terms of Service + Privacy Policy (paste at the very bottom of your JS file)
(() => {
  const EMAIL = "ruta.customerservice@gmail.com";// your team's real email
  const DATE  = "December 31, 2026";       // date you publish

  document.body.insertAdjacentHTML("beforeend", `
<style>
#rl{width:min(640px,94vw);max-height:88vh;padding:0;border:1px solid #2a2f3a;border-radius:16px;background:#12151b;color:#e6e8ec;font:14px/1.6 system-ui,sans-serif}
#rl::backdrop{background:rgba(0,0,0,.7)}
#rl header{position:sticky;top:0;display:flex;gap:8px;padding:12px;background:#12151b;border-bottom:1px solid #2a2f3a}
#rl button{border:0;border-radius:10px;padding:8px 12px;background:#1d2129;color:#e6e8ec;font-weight:700;cursor:pointer}
#rl button[aria-pressed=true]{background:#ff6a1f;color:#fff}
#rl .x{margin-left:auto}
#rl article{padding:4px 20px 24px}
#rl h2{font-size:20px}#rl h3{font-size:15px;margin:18px 0 4px;color:#ff8a3d}
.rl-link{color:#ff8a3d;text-decoration:underline;cursor:pointer}
</style>

<dialog id="rl" aria-label="Terms of Service and Privacy Policy">
<header>
  <button type="button" data-tab="terms">Terms of Service</button>
  <button type="button" data-tab="privacy">Privacy Policy</button>
  <button type="button" class="x" aria-label="Close">✕</button>
</header>

<article data-page="terms">
<h2>Terms of Service</h2>
<p>Effective date: <span class="rl-date"></span></p>
<p>RUTA is a motorcycle ride-planning web app for riders in Luzon, developed as an academic research project by J. J. E. Almocera, J. N. P. Catalan, and S. K. A. Sagliba, BS Computer Science, Arellano University. By creating an account or using RUTA, including as a guest, you agree to these Terms.</p>
<h3>1. Eligibility</h3>
<p>You must be at least 18 years old. To ride a route, you must hold a valid LTO driver’s license that covers your motorcycle and follow all registration and insurance requirements.</p>
<h3>2. The service</h3>
<p>RUTA suggests stops and routes based on your motorcycle, time, budget, and preferences. It may show fuel estimates, toll points, opening hours, reviews, hazards, and safety or ride scores. RUTA does not book, sell, or take payment for anything.</p>
<h3>3. Estimates only</h3>
<p>Routes, times, costs, fuel range, opening hours, tolls, hazards, and scores are estimates and may be wrong or outdated. A high safety score does not guarantee a safe road. Check actual conditions and the business or local government before you travel.</p>
<h3>4. Ride safely and legally</h3>
<p>You alone are responsible for how you ride. Do not operate your phone while riding (Republic Act No. 10913). Wear a standard protective helmet (Republic Act No. 10054). Road signs, traffic enforcers, and the law always override RUTA. Motorcycles below 400cc are not allowed on expressways, even if a map shows that road.</p>
<h3>5. Your account</h3>
<p>Give accurate information, keep your password and verification codes private, and tell us if someone else uses your account.</p>
<h3>6. Your content and sharing</h3>
<p>You keep ownership of reviews, hazard reports, and plans you post. You allow RUTA to store, display, and analyze them (including sentiment analysis) to run the service. Only share plans with people you trust. Do not post false, unlawful, abusive, or private information about others, attack the service, or copy its data in bulk. We may remove content or suspend accounts that break these Terms.</p>
<h3>7. Third-party services</h3>
<p>Maps, routing, sign-in, and hosting come from third parties with their own terms. They may be unavailable at times.</p>
<h3>8. Liability</h3>
<p>RUTA is free and provided “as is.” To the extent Philippine law allows, the developers are not liable for losses from relying on estimates, service interruptions, or your riding decisions. Nothing here limits liability for fraud, gross negligence, or any right that cannot legally be waived.</p>
<h3>9. Changes, ending use, and law</h3>
<p>You may stop using RUTA or ask us to delete your account at any time. We will announce important changes in the app and ask you to agree again. Philippine law governs these Terms. Disputes go to the proper Philippine courts.</p>
<h3>10. Contact</h3>
<p class="rl-mail"></p>
</article>

<article data-page="privacy">
<h2>Privacy Policy</h2>
<p>Effective date: <span class="rl-date"></span></p>
<p>This policy follows the Data Privacy Act of 2012 (Republic Act No. 10173). The RUTA developers named in the Terms of Service decide how your data is used.</p>
<h3>1. What we collect</h3>
<p><b>Account:</b> name, email, password (handled by Firebase Authentication), basic Google profile if you use Google sign-in, and email verification and password reset codes.<br>
<b>Sign-up:</b> an account is created before you verify your email. If you go back or do not finish, the unverified account may be kept so you can finish later. You can ask us to delete it.<br>
<b>Motorcycle and trip:</b> engine size, fuel economy, tank size, start point, budget, riding hours, and preferences.<br>
<b>Location:</b> your device’s position, only if you allow it.<br>
<b>Content:</b> saved rides, shared plans, reviews, and hazard reports.<br>
<b>Technical:</b> data such as IP address and browser type that hosting and map providers receive when your device connects.</p>
<h3>2. Why, and on what basis</h3>
<p>To create and secure your account and to plan and save rides (needed to provide the service you asked for). To show your position and guide navigation (your consent). To prevent abuse and improve reliability (our legitimate interest). To comply with the law. We do not sell your data or use it for ads.</p>
<h3>3. Location</h3>
<p>Your browser asks before RUTA can read your location. You can refuse or turn it off in your browser settings and type a start point instead. Live navigation will not work without it.</p>
<h3>4. Who receives data</h3>
<p>Google (Firebase, sign-in, and Apps Script for verification and password reset emails; during a reset, your new password passes through it), OSRM (route coordinates), OpenFreeMap and terrain providers (map requests), and GitHub Pages (hosting). Some process data outside the Philippines. People you share a plan with can see it, and reviews and hazard reports may be visible to other users. We may disclose data when the law requires it.</p>
<h3>5. Storage and retention</h3>
<p>Some data stays in your browser; clearing browser data removes it. Account data is kept while your account is active and deleted within 30 days of a verified deletion request, unless the law requires us to keep it. Data for this research project that is no longer needed will be deleted or anonymized.</p>
<h3>6. Security</h3>
<p>We use encrypted connections, Firebase Authentication, and limited access. No system is perfectly secure. If a breach meets the legal threshold, we will notify the National Privacy Commission and affected users within 72 hours of knowing of it.</p>
<h3>7. Your rights</h3>
<p>You may be informed, access, correct, object, withdraw consent, request erasure or blocking, get a portable copy, claim damages, and file a complaint with the National Privacy Commission (privacy.gov.ph). Email us; we may need to verify your identity. Withdrawal does not affect earlier lawful processing.</p>
<h3>8. Age</h3>
<p>RUTA is for adults 18 and over. If we learn that a minor created an account, we will delete it.</p>
<h3>9. Changes and contact</h3>
<p>We will announce important changes in the app.</p>
<p class="rl-mail"></p>
</article>
</dialog>`);

  const dlg = document.getElementById("rl");
  dlg.querySelectorAll(".rl-date").forEach(e => e.textContent = DATE);
  dlg.querySelectorAll(".rl-mail").forEach(e => e.textContent = "Privacy and support: " + EMAIL);

  window.openLegal = (tab = "terms") => {
    dlg.querySelectorAll("[data-page]").forEach(p => p.hidden = p.dataset.page !== tab);
    dlg.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === tab));
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  };
  dlg.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => openLegal(b.dataset.tab));
  dlg.querySelector(".x").onclick = () => dlg.close();

  // Turns the text beside the #aTerms checkbox into links, on every re-render
  const linkTerms = () => {
    const box = document.getElementById("aTerms");
    if (!box || box.dataset.linked) return;
    const label = box.closest("label") || (box.labels && box.labels[0]);
    if (!label) return;
    box.dataset.linked = "1";
    const text = document.createElement("span");
    text.innerHTML = 'I am at least 18 years old, I agree to the <a href="#" class="rl-link" data-legal="terms">Terms of Service</a>, and I have read the <a href="#" class="rl-link" data-legal="privacy">Privacy Policy</a>.';
    if (label.contains(box)) label.replaceChildren(box, " ", text);
    else label.replaceChildren(text);
  };
  new MutationObserver(linkTerms).observe(document.body, { childList: true, subtree: true });
  linkTerms();

  const agreedBefore = () => {
    try { return JSON.parse(localStorage.getItem("rutaConsent")).version === DATE; } catch { return false; }
  };
  const remember = () => {
    try { localStorage.setItem("rutaConsent", JSON.stringify({ version: DATE, at: new Date().toISOString() })); } catch {}
  };

  // Capture phase: runs before the app's own click handlers
  document.addEventListener("click", e => {
    const link = e.target.closest("[data-legal]");
    if (link) { e.preventDefault(); e.stopPropagation(); openLegal(link.dataset.legal); return; }

    const btn = e.target.closest("button");
    if (!btn) return;
    const box = document.getElementById("aTerms");
    const social = /Continue with Google/i.test(btn.textContent);
    const create = box && /Create account/i.test(btn.textContent);
    if (!social && !create) return;

    if (box ? box.checked : agreedBefore()) return remember();
    e.preventDefault(); e.stopImmediatePropagation();
    if (!box) setMode("signup");   // login screen: send first-timers to the checkbox
    aerr("Please agree to the Terms of Service and Privacy Policy first.");
  }, true);

  // Shareable links: yoursite/#terms or yoursite/#privacy
  if (["#terms", "#privacy"].includes(location.hash)) openLegal(location.hash.slice(1));
})();