/* Wisdom Library customer authentication + license gate.
   Uses the existing Firebase project and Firestore userLicenses collection. */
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
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const auth = firebase.auth();
  const db = firebase.firestore();
  const gate = document.getElementById('licenseGate');
  const form = document.getElementById('customerLoginForm');
  const message = document.getElementById('licenseMessage');
  const loginButton = document.getElementById('customerLoginBtn');
  const logoutButton = document.getElementById('licenseLogoutBtn');
  const splash = document.getElementById('splashScreen');
  const appShell = document.getElementById('mainApp');
  let handling = false;

  window.WisdomLicense = { authorized: false };
  function showMessage(text) {
    message.textContent = text;
    message.style.display = 'block';
  }
  function showGate(text) {
  window.WisdomLicense.authorized = false;

  if (appShell) appShell.style.display = 'none';

  // Splash चल रहा हो तो Login Screen को अभी न दिखाएँ
  if (!window.wisdomSplashFinished) {
    gate.style.display = 'none';
    if (text) showMessage(text);
    return;
  }

  if (splash) splash.style.display = 'none';

  gate.style.display = 'flex';

  if (text) showMessage(text);
}
  function deviceType() {
    return /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
  }
  function getDeviceId(type) {
    const key = 'wisdom_library_device_' + type;
    let id = localStorage.getItem(key);
    if (!id) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() :
        'wl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
      localStorage.setItem(key, id);
    }
    return id;
  }
  function todayLocal() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  async function validateLicense(user) {
    if (!user || user.uid === ADMIN_UID) throw new Error('यह Customer Login है। कृपया ग्राहक की Login ID और Password डालें।');
    const ref = db.collection('userLicenses').doc(user.uid);
    const snap = await ref.get();
    if (!snap.exists) throw new Error('आपका License रिकॉर्ड नहीं मिला। Admin से संपर्क करें।');
    const data = snap.data() || {};
    if (data.role !== 'customer') throw new Error('इस अकाउंट को Customer Dashboard की अनुमति नहीं है।');
    if (data.active !== true) throw new Error('आपका License बंद है। कृपया Admin से संपर्क करें।');
    if (!data.expiryAt || typeof data.expiryAt.toDate !== 'function' || data.expiryAt.toDate().getTime() <= Date.now()) throw new Error('आपका License Expire हो गया है। Renewal के लिए Admin से संपर्क करें: 7415656581');

    const type = deviceType();
    const field = type === 'mobile' ? 'mobileDeviceId' : 'desktopDeviceId';
    const myId = getDeviceId(type);
    await db.runTransaction(async tx => {
      const latest = await tx.get(ref);
      if (!latest.exists) throw new Error('License रिकॉर्ड उपलब्ध नहीं है।');
      const current = latest.data() || {};
      if (current.active !== true) throw new Error('आपका License बंद कर दिया गया है।');
      if (!current.expiryAt || typeof current.expiryAt.toDate !== 'function' || current.expiryAt.toDate().getTime() <= Date.now()) throw new Error('आपका License Expire हो गया है। Renewal के लिए Admin से संपर्क करें: 7415656581');
      if (current.role !== 'customer') throw new Error('Customer access उपलब्ध नहीं है।');
      const registered = current[field] || '';
      if (registered && registered !== myId) {
        throw new Error(type === 'mobile'
          ? 'इस ग्राहक का Mobile Device पहले से Register है। Admin से Mobile Device Reset करवाएँ।'
          : 'इस ग्राहक का Desktop Device पहले से Register है। Admin से Desktop Device Reset करवाएँ।');
      }
      if (!registered) tx.update(ref, { [field]: myId });
    });
    return data;
  }
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    message.style.display = 'none';
    loginButton.disabled = true;
    loginButton.textContent = 'Checking License...';
    try {
      const email = document.getElementById('customerLoginEmail').value.trim();
      const password = document.getElementById('customerLoginPassword').value;
      await auth.signInWithEmailAndPassword(email, password);
      // Auth state listener performs license and device validation.
    } catch (err) {
      showMessage(err.message || 'Login नहीं हो पाया।');
      loginButton.disabled = false;
      loginButton.textContent = 'Login to Dashboard';
    }
  });
  if (logoutButton) logoutButton.addEventListener('click', async function () {
    window.WisdomLicense.authorized = false;
    if (appShell) appShell.style.display = 'none';
    if (splash) splash.style.display = 'none';
    showGate('आप सफलतापूर्वक Logout हो गए हैं।');
    await auth.signOut();
  });
  auth.onAuthStateChanged(async user => {
    if (handling) return;
    if (!user) {
      showGate();
      loginButton.disabled = false;
      loginButton.textContent = 'Login to Dashboard';
      return;
    }
    handling = true;
    try {
      
await validateLicense(user);

// Login करने वाले ग्राहक की अपनी Library Profile लोड करें
const profileRef = db.collection('libraryProfiles').doc(user.uid);
const profileSnap = await profileRef.get();

let profile = null;

if (profileSnap.exists) {
  profile = profileSnap.data();
}

window.WisdomBranding = {
  uid: user.uid,
  libraryName: profile?.libraryName || '',
  tagline: profile?.tagline || '',
  photo: profile?.photo || '',
  isNew: !profileSnap.exists
};

window.WisdomLicense.authorized = true;
gate.style.display = 'none';

if (logoutButton) {
  logoutButton.style.display = 'inline-block';
}

if (typeof window.startWisdomApp === 'function') {
  window.startWisdomApp();
}

    } catch (err) {
      if (logoutButton) logoutButton.style.display = 'inline-block';
      showGate(err.message || 'License verification failed.');
      loginButton.disabled = false;
      loginButton.textContent = 'Login to Dashboard';
    } finally {
      handling = false;
    }
  });
})();
