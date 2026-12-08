
/* WISDOM LIBRARY - CUSTOMER LOGIN & LICENSE SYSTEM */
(function () {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyCStpHWLHFqYq3QcSoiBNtW-ja5o58oxdc",
    authDomain: "wisdom-library-1480b.firebaseapp.com",
    projectId: "wisdom-library-1480b",
    storageBucket: "wisdom-library-1480b.firebasestorage.app",
    messagingSenderId: "757213612817",
    appId: "1:757213612817:web:44180d96fa8a2aa252dab0",
    measurementId: "G-M52SY22B8X"
  };

  const ADMIN_UID = "mV3gTCz1tDfEZhLEakdRJM6S9Wy1";

  // Default Firebase App मौजूद रखें।
  if (!firebase.apps.some(app => app.name === "[DEFAULT]")) {
    firebase.initializeApp(firebaseConfig);
  }

  // Customer के लिए अलग Firebase App और Auth Session।
  const portalApp =
    firebase.apps.find(app => app.name === "CustomerPortal") ||
    firebase.initializeApp(firebaseConfig, "CustomerPortal");

  const auth = portalApp.auth();
  const db = portalApp.firestore();

  const gate = document.getElementById("licenseGate");
  const form = document.getElementById("customerLoginForm");
  const message = document.getElementById("licenseMessage");
  const loginButton = document.getElementById("customerLoginBtn");
  const logoutButton = document.getElementById("licenseLogoutBtn");
  const splash = document.getElementById("splashScreen");
  const appShell = document.getElementById("mainApp");

  let handling = false;

  window.WisdomLicense = { authorized: false };

  function showMessage(text) {
    message.textContent = text;
    message.style.display = "block";
  }

  function showGate(text) {
    window.WisdomLicense.authorized = false;

    if (appShell) appShell.style.display = "none";
    if (splash) splash.style.display = "none";

    gate.style.display = "flex";

    if (text) showMessage(text);
  }

  function deviceType() {
    return /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(
      navigator.userAgent
    ) ? "mobile" : "desktop";
  }

  function getDeviceId(type) {
    const key = "wisdom_library_device_" + type;

    let id = localStorage.getItem(key);

    if (!id) {
      id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : "wl-" + Date.now().toString(36) +
          "-" + Math.random().toString(36).slice(2);

      localStorage.setItem(key, id);
    }

    return id;
  }

  function todayLocal() {
    const d = new Date();

    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  async function validateLicense(user) {

    if (!user || user.uid === ADMIN_UID) {
      throw new Error(
        "यह Customer Login है। कृपया Customer ID और Password डालें।"
      );
    }

    const ref = db.collection("userLicenses").doc(user.uid);
    const snap = await ref.get();

    if (!snap.exists) {
      throw new Error("आपका License रिकॉर्ड नहीं मिला। Admin से संपर्क करें।");
    }

    const data = snap.data() || {};

    if (data.role !== "customer") {
      throw new Error("इस अकाउंट को Customer Dashboard की अनुमति नहीं है।");
    }

    if (data.active !== true) {
      throw new Error("आपका License बंद है। Admin से संपर्क करें।");
    }

    if (!data.expiryDate || data.expiryDate < todayLocal()) {
      throw new Error("आपका License Expire हो गया है। Renewal के लिए Admin से संपर्क करें।");
    }

    const type = deviceType();

    const field = type === "mobile"
      ? "mobileDeviceId"
      : "desktopDeviceId";

    const myId = getDeviceId(type);

    await db.runTransaction(async tx => {

      const latest = await tx.get(ref);

      if (!latest.exists) {
        throw new Error("License रिकॉर्ड उपलब्ध नहीं है।");
      }

      const current = latest.data() || {};

      if (current.role !== "customer" || current.active !== true) {
        throw new Error("आपका License सक्रिय नहीं है।");
      }

      if (!current.expiryDate || current.expiryDate < todayLocal()) {
        throw new Error("आपका License Expire हो गया है।");
      }

      const registered = current[field] || "";

      if (registered && registered !== myId) {
        throw new Error(
          type === "mobile"
            ? "यह Mobile Device पहले से Register है। Admin से Mobile Reset करवाएँ।"
            : "यह Desktop Device पहले से Register है। Admin से Desktop Reset करवाएँ।"
        );
      }

      if (!registered) {
        tx.update(ref, { [field]: myId });
      }
    });

    return data;
  }

  // Customer Login
  form.addEventListener("submit", async function(e) {

    e.preventDefault();

    message.style.display = "none";
    loginButton.disabled = true;
    loginButton.textContent = "Checking License...";

    try {

      await auth.setPersistence(
        firebase.auth.Auth.Persistence.LOCAL
      );

      const email =
        document.getElementById("customerLoginEmail").value.trim();

      const password =
        document.getElementById("customerLoginPassword").value;

      await auth.signInWithEmailAndPassword(email, password);

      // आगे का License Check Auth State Listener करेगा।

    } catch(err) {

      showMessage(err.message || "Login नहीं हो पाया।");

      loginButton.disabled = false;
      loginButton.textContent = "Login to Dashboard";
    }
  });

  // Customer Logout
  if (logoutButton) {
    logoutButton.addEventListener("click", async function() {

      window.WisdomLicense.authorized = false;

      if (appShell) appShell.style.display = "none";
      if (splash) splash.style.display = "none";

      await auth.signOut();

      showGate("आप सफलतापूर्वक Logout हो गए हैं।");
    });
  }

  // Authentication Session Check
  auth.onAuthStateChanged(async function(user) {

    if (handling) return;

    if (!user) {

      showGate();

      loginButton.disabled = false;
      loginButton.textContent = "Login to Dashboard";

      return;
    }

    handling = true;

    try {

      await validateLicense(user);

      window.WisdomLicense.authorized = true;

      gate.style.display = "none";

      if (logoutButton) {
        logoutButton.style.display = "inline-block";
      }

      if (typeof window.startWisdomApp === "function") {
        window.startWisdomApp();
      }

    } catch(err) {

      await auth.signOut();

      showGate(err.message || "License verification failed.");

      loginButton.disabled = false;
      loginButton.textContent = "Login to Dashboard";

    } finally {

      handling = false;
    }
  });

})();
