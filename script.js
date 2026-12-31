/* Wisdom Library Advanced Dashboard
   Permanent Admission History + existing dashboard features
   Existing localStorage keys preserved: seats, payments
   New localStorage key: admissionHistory
*/
'use strict';
var isApplyingFirebaseUpdate = false;
const DEFAULT_SEAT_COUNT = 56;
let seats = loadSeats();
let admissionHistory = loadAdmissionHistory();
let editIndex = null;
let currentFilter = 'all';
let toastTimer = null;
const $ = id => document.getElementById(id);
/* ---------------- DYNAMIC LIBRARY NAME ---------------- */

function getCurrentLibraryName() {
  return window.WisdomBranding?.libraryName || 'Wisdom Library';
}


/* ---------------- LIBRARY PROFILE SETUP ---------------- */

window.WisdomBranding = window.WisdomBranding || null;


/* ---------------- SAVE LIBRARY PROFILE ---------------- */

async function saveLibraryProfile(libraryName, tagline, photo) {

  const user = firebase.auth().currentUser;

  if (!user) {
    alert('कृपया पहले Login करें।');
    return false;
  }

  libraryName = String(libraryName || '').trim();
  tagline = String(tagline || '').trim();

  if (!libraryName) {
    alert('कृपया Library का नाम लिखें।');
    return false;
  }

  try {

    await firebase.firestore()
      .collection('libraryProfiles')
      .doc(user.uid)
      .set({
        libraryName: libraryName,
        tagline: tagline,
        photo: photo || '',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

    window.WisdomBranding = {
      uid: user.uid,
      libraryName: libraryName,
      tagline: tagline,
      photo: photo || '',
      isNew: false
    };

    return true;

  } catch (error) {

    console.error('Library Profile Save Error:', error);

    alert('Library Profile सेव नहीं हो पाई। कृपया दोबारा प्रयास करें।');

    return false;
  }
}


/* ---------------- SHOW LIBRARY PROFILE SETUP ---------------- */

function showLibraryProfileSetup() {

  if (document.getElementById('libraryProfileModal')) return;

  const modal = document.createElement('div');
  modal.id = 'libraryProfileModal';

  modal.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:rgba(5,12,30,.94);
    display:flex;
    align-items:center;
    justify-content:center;
    padding:20px;
  `;

  modal.innerHTML = `
    <div style="
      width:100%;
      max-width:430px;
      background:#172440;
      color:white;
      padding:25px;
      border-radius:18px;
      box-shadow:0 15px 50px #0008;
    ">

      <h2 style="margin-top:0;">📚 Set Up Your Library</h2>

      <p style="color:#cbd5e1;">
        अपनी लाइब्रेरी का नाम और फोटो सेट करें।
      </p>

      <label>Library Name</label>
      <input id="brandLibraryName"
        type="text"
        placeholder="Enter Library Name"
        style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

      <label>Tagline</label>
      <input id="brandTagline"
        type="text"
        placeholder="Enter Tagline"
        style="width:100%;padding:12px;margin:8px 0 15px;box-sizing:border-box;">

      <label>Library Photo</label>
      <input id="brandPhotoFile"
        type="file"
        accept="image/*"
        style="width:100%;margin:10px 0;">

      <img id="brandPhotoPreview"
        style="display:none;width:110px;height:110px;
        object-fit:cover;border-radius:12px;margin:10px 0;">

      <button id="saveBrandProfileBtn"
        style="width:100%;padding:13px;background:#2563eb;
        color:white;border:0;border-radius:10px;
        font-weight:bold;cursor:pointer;">
        Save Library Profile
      </button>

    </div>
  `;

  document.body.appendChild(modal);

  let selectedPhoto = '';

  const photoInput = document.getElementById('brandPhotoFile');
  const preview = document.getElementById('brandPhotoPreview');

  photoInput.addEventListener('change', function () {

    const file = this.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('कृपया सही Image चुनें।');
      this.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = function (e) {

      const img = new Image();

      img.onload = function () {

        const canvas = document.createElement('canvas');
        const maxSize = 600;

        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round(height * maxSize / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round(width * maxSize / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        selectedPhoto = canvas.toDataURL('image/jpeg', 0.65);

        preview.src = selectedPhoto;
        preview.style.display = 'block';
      };

      img.src = e.target.result;
    };

    reader.readAsDataURL(file);
  });

  document.getElementById('saveBrandProfileBtn')
    .addEventListener('click', async function () {

      const name = document.getElementById('brandLibraryName').value;
      const tagline = document.getElementById('brandTagline').value;

      this.disabled = true;
      this.textContent = 'Saving...';

      const saved = await saveLibraryProfile(
        name,
        tagline,
        selectedPhoto
      );

     if (saved) {
  modal.remove();
  applyLibraryBranding();
  alert('Library Profile Successfully Saved!');

  // Profile save होने के बाद Splash Screen शुरू करें
  startApp();
} else {
        this.disabled = false;
        this.textContent = 'Save Library Profile';
      }
    });
}


/* ---------------- APPLY LIBRARY BRANDING ---------------- */

function applyLibraryBranding() {

  const brand = window.WisdomBranding;

  if (!brand) return;

  if (brand.libraryName) {
    document.title = brand.libraryName + ' | Management Dashboard';
  }

  const splashTitle = document.getElementById('splashText');

  if (splashTitle && brand.libraryName) {
    splashTitle.textContent = brand.libraryName;
  }

  const splashTagline = document.getElementById('splashSubText');

  if (splashTagline && brand.tagline) {
    splashTagline.textContent = brand.tagline;
  }

  const splashPhoto = document.getElementById('splashPhoto');

  if (splashPhoto && brand.photo) {
    splashPhoto.src = brand.photo;
  }
  // Sidebar Library Name
  const sidebarName = document.getElementById('sidebarLibraryName');
  if (sidebarName) {
    sidebarName.textContent = brand.libraryName || 'Wisdom Library';
  }

  // Sidebar Tagline
  const sidebarTagline = document.getElementById('sidebarLibraryTagline');
  if (sidebarTagline) {
    sidebarTagline.textContent = brand.tagline || 'LIBRARY';
  }

  // Welcome Heading
  const welcomeName = document.getElementById('welcomeLibraryName');
  if (welcomeName) {
    welcomeName.textContent = brand.libraryName || 'Wisdom Library';
  }

  // Footer Library Name
  const footerName = document.getElementById('footerLibraryName');
  if (footerName) {
    footerName.textContent = brand.libraryName || 'Wisdom Library';
  }

  // Sidebar Footer Tagline
  const footerTagline = document.getElementById('sidebarFooterTagline');
  if (footerTagline) {
    footerTagline.textContent = brand.tagline || '';
  }
}




/* ---------------- SEAT DATA ---------------- */

function emptySeat(seatNo) {
  return {
    seatNo, name: '', mobile: '', admissionDate: '', months: '',
    dueDate: '', fees: '', photo: '', outstanding: '', remark: '',
    studentId: ''
  };
}

function normalizeSeat(s, i) {
  return {
    ...emptySeat(Number(s?.seatNo) || i + 1),
    ...(s || {}),
    seatNo: Number(s?.seatNo) || i + 1,
    name: s?.name || '',
    mobile: s?.mobile || '',
    admissionDate: s?.admissionDate || '',
    months: s?.months || '',
    dueDate: s?.dueDate || '',
    fees: s?.fees || '',
    photo: s?.photo || '',
    outstanding: s?.outstanding || '',
    remark: s?.remark || '',
    studentId: s?.studentId || ''
  };
}
/* -------- FIREBASE DATA DOWNLOAD -------- */

async function downloadFirebaseData() {
  const uid = window.firebaseAuth?.currentUser?.uid;

  if (!uid || !window.firebaseDb) {
    throw new Error('Firebase Login उपलब्ध नहीं है।');
  }

  const customerRef = window.firebaseDb
    .collection('customerData')
    .doc(uid);

  const [seatSnapshot, historySnapshot] = await Promise.all([
    customerRef.collection('seats').get(),
    customerRef.collection('admissionHistory').get()
  ]);

  return {
    seats: seatSnapshot.docs.map(doc => doc.data()),
    admissionHistory: historySnapshot.docs.map(doc => doc.data())
  };
}
async function checkFirebaseData() {
  const remote = await downloadFirebaseData();

  console.log('Firebase में सीटें:', remote.seats.length);
  console.log('Firebase में Admission History:', remote.admissionHistory.length);

  alert(
    'Firebase में सीटें: ' + remote.seats.length +
    '\nAdmission History: ' + remote.admissionHistory.length
  );
}
async function prepareFirebaseData() {
  const remote = await downloadFirebaseData();

  // Firebase खाली है तो पहले मोबाइल का पुराना डेटा अपलोड करें।
  if (
    remote.seats.length === 0 &&
    remote.admissionHistory.length === 0
  ) {
    const occupiedSeats = seats.filter(isOccupied).length;

    // खाली कंप्यूटर से गलती से डेटा अपलोड न हो।
    if (
      seats.length !== DEFAULT_SEAT_COUNT ||
      occupiedSeats === 0 ||
      admissionHistory.length === 0
    ) {
      console.log('इस डिवाइस में अपलोड करने के लिए पूरा डेटा नहीं मिला।');
      return false;
    }

    const confirmed = confirm(
      'Firebase अभी खाली है।\n\n' +
      'इस डिवाइस का ' + seats.length + ' सीटों का डेटा और ' +
      admissionHistory.length + ' Admission History रिकॉर्ड Firebase में अपलोड करें?'
    );

    if (!confirmed) return false;

    const customerRef = getCustomerDataRef();
    const documents = [];

    seats.forEach(seat => {
      documents.push({
        ref: customerRef.collection('seats').doc(String(seat.seatNo)),
        data: seat
      });
    });

    admissionHistory.forEach(record => {
      if (!record.id) {
        throw new Error('Admission History में एक रिकॉर्ड की ID नहीं मिली।');
      }

      documents.push({
        ref: customerRef.collection('admissionHistory').doc(String(record.id)),
        data: record
      });
    });

    // 1 MiB Firestore सीमा से पहले बड़ी फाइल रोकें।
    for (const item of documents) {
      const size = new TextEncoder().encode(
        JSON.stringify(item.data)
      ).length;

      if (size > 900 * 1024) {
        throw new Error(
          'एक रिकॉर्ड बहुत बड़ा है। Seat/Admission ID: ' +
          item.ref.id + '. उसकी फोटो छोटी करनी होगी।'
        );
      }
    }

    // एक बार में अधिकतम 400 रिकॉर्ड अपलोड करें।
    for (let i = 0; i < documents.length; i += 400) {
      const batch = window.firebaseDb.batch();
      documents.slice(i, i + 400).forEach(item => {
        batch.set(item.ref, item.data);
      });
      await batch.commit();
    }

    alert('आपका पुराना डेटा Firebase में सफलतापूर्वक अपलोड हो गया।');

    return true;
  }

  // आधा डेटा मिलने पर अपने आप बदलाव न करें।
  if (
    remote.seats.length === 0 ||
    remote.admissionHistory.length === 0
  ) {
    throw new Error(
      'Firebase में अधूरा डेटा मिला है। पहले डेटा की जाँच जरूरी है।'
    );
  }

  if (remote.seats.length !== DEFAULT_SEAT_COUNT) {
    throw new Error('Firebase में सीटों का रिकॉर्ड अधूरा है।');
  }

  seats = remote.seats.map(normalizeSeat);
  admissionHistory = remote.admissionHistory;

  localStorage.setItem('seats', JSON.stringify(seats));
  localStorage.setItem(
    'admissionHistory',
    JSON.stringify(admissionHistory)
  );

  return true;
}

function loadSeats() {
  try {
    const saved = JSON.parse(localStorage.getItem('seats') || 'null');
    if (Array.isArray(saved)) {
      const normalized = saved.map(normalizeSeat);
      for (let i = normalized.length; i < DEFAULT_SEAT_COUNT; i++) {
        normalized.push(emptySeat(i + 1));
      }
      return normalized;
    }
  } catch (e) {
    console.warn('Could not read saved seats', e);
  }
  return Array.from({ length: DEFAULT_SEAT_COUNT }, (_, i) => emptySeat(i + 1));
}

function saveToStorage() {
  localStorage.setItem('seats', JSON.stringify(seats));

  if (!isApplyingFirebaseUpdate) {
    syncSeatsToFirebase();
  }
}
function createId(prefix = 'adm') {
  if (window.crypto?.randomUUID) return `${prefix}_${window.crypto.randomUUID()}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function isOccupied(seat) {
  return !!(seat && String(seat.name || '').trim());
}

function sameStudent(oldSeat, newSeat) {
  const oldMobile = String(oldSeat.mobile || '').replace(/\D/g, '');
  const newMobile = String(newSeat.mobile || '').replace(/\D/g, '');

  // If both mobile numbers exist, they are the strongest available identity.
  if (oldMobile && newMobile) return oldMobile === newMobile;

  // If mobile is missing on either side, use the name as a fallback.
  return String(oldSeat.name || '').trim().toLowerCase() ===
         String(newSeat.name || '').trim().toLowerCase();
}

/* ---------------- PERMANENT ADMISSION HISTORY ---------------- */

function loadAdmissionHistory() {
  let history = [];
  try {
    const saved = JSON.parse(localStorage.getItem('admissionHistory') || '[]');
    if (Array.isArray(saved)) history = saved;
  } catch (e) {
    console.warn('Could not read admission history', e);
  }

  history = history.map(record => ({
    id: record.id || createId('adm'),
    studentId: record.studentId || record.id || createId('student'),
    seatNo: Number(record.seatNo) || '',
    name: record.name || '',
    mobile: record.mobile || '',
    admissionDate: record.admissionDate || '',
    months: record.months || '',
    dueDate: record.dueDate || '',
    fees: record.fees || '',
    status: record.status || 'active',
    leftDate: record.leftDate || '',
    createdAt: record.createdAt || new Date().toISOString()
  }));

  // Reconnect current occupied seats to their active history records.
  seats.forEach(seat => {
    if (!isOccupied(seat)) return;

    let record = history.find(r =>
      r.status === 'active' &&
      r.seatNo === seat.seatNo &&
      sameStudent(
        { name: r.name, mobile: r.mobile },
        { name: seat.name, mobile: seat.mobile }
      )
    );

    if (!record && seat.studentId) {
      record = history.find(r => r.status === 'active' && r.studentId === seat.studentId);
    }

    if (record) {
      seat.studentId = record.studentId;
      record.seatNo = seat.seatNo;
      record.name = seat.name;
      record.mobile = seat.mobile;
    } else {
      // One-time migration for students already present before history existed.
      seat.studentId = seat.studentId || createId('student');
      history.push(makeAdmissionRecord(seat, true));
    }
  });

  localStorage.setItem('admissionHistory', JSON.stringify(history));
  saveToStorage();
  return history;
}

function makeAdmissionRecord(seat, legacy = false) {
  return {
    id: createId('adm'),
    studentId: seat.studentId || createId('student'),
    seatNo: Number(seat.seatNo) || '',
    name: String(seat.name || '').trim(),
    mobile: String(seat.mobile || '').trim(),
    admissionDate: seat.admissionDate || localDateString(),
    months: seat.months || '',
    dueDate: seat.dueDate || '',
    fees: seat.fees || '',
    status: 'active',
    leftDate: '',
    legacy: !!legacy,
    createdAt: new Date().toISOString()
  };
}

function saveAdmissionHistory() {
  localStorage.setItem('admissionHistory', JSON.stringify(admissionHistory));

  if (!isApplyingFirebaseUpdate) {
    syncAdmissionHistoryToFirebase();
  }
}

function findActiveAdmission(studentId) {
  return admissionHistory.find(r => r.status === 'active' && r.studentId === studentId);
}


function addAdmission(seat) {
  const studentName = String(seat.name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  const studentMobile = String(seat.mobile || '')
    .replace(/\D/g, '');

  // Check whether the same student already exists in history.
  const existingRecord = admissionHistory.find(record => {
    const oldName = String(record.name || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');

    const oldMobile = String(record.mobile || '')
      .replace(/\D/g, '');

    return studentName &&
           studentMobile &&
           oldName === studentName &&
           oldMobile === studentMobile;
  });

  // If student already exists, reuse the old history record.
  if (existingRecord) {
    seat.studentId = existingRecord.studentId;

    existingRecord.seatNo = seat.seatNo;
    existingRecord.name = seat.name;
    existingRecord.mobile = seat.mobile;
    existingRecord.months = seat.months;
    existingRecord.dueDate = seat.dueDate;
    existingRecord.fees = seat.fees;
    existingRecord.status = 'active';
    existingRecord.leftDate = '';

    saveAdmissionHistory();
    return;
  }

  // Otherwise create a completely new admission record.
  seat.studentId = createId('student');
  admissionHistory.push(makeAdmissionRecord(seat));
  saveAdmissionHistory();
}


function closeAdmission(seat, leftDate = localDateString()) {
  if (!seat?.studentId) return;
  const record = findActiveAdmission(seat.studentId);
  if (record) {
    record.status = 'left';
    record.leftDate = leftDate;
    record.seatNo = seat.seatNo;
    record.name = seat.name || record.name;
    record.mobile = seat.mobile || record.mobile;
  }
  saveAdmissionHistory();
}

function syncActiveAdmission(seat) {
  let record = findActiveAdmission(seat.studentId);
  if (!record) {
    // Safety fallback if an active student has no linked history record.
    if (!seat.studentId) seat.studentId = createId('student');
    record = makeAdmissionRecord(seat, true);
    admissionHistory.push(record);
  }
  // Keep the original admissionDate unchanged; renewals must not rewrite history.
  record.seatNo = seat.seatNo;
  record.name = seat.name;
  record.mobile = seat.mobile;
  record.months = seat.months;
  record.dueDate = seat.dueDate;
  record.fees = seat.fees;
  saveAdmissionHistory();
}

/* ---------------- COMMON HELPERS ---------------- */

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function localDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dateOnly(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function dayDifference(dueDate) {
  const due = dateOnly(dueDate);
  if (!due) return null;
  const today = dateOnly(localDateString());
  return Math.round((due - today) / 86400000);
}

function getStatus(dueDate) {
  const diff = dayDifference(dueDate);
  if (diff === null) return { text: '', class: '', priority: 3, diff: null };
  if (diff < 0) return { text: `Overdue ${Math.abs(diff)} days`, class: 'overdue', priority: 1, diff };
  if (diff <= 3) return { text: diff === 0 ? 'Due today' : `Due in ${diff} day${diff === 1 ? '' : 's'}`, class: 'due', priority: 2, diff };
  return { text: '', class: '', priority: 3, diff };
}

function updateStats() {
  const filled = seats.filter(isOccupied).length;
  const alerts = seats.filter(s => {
    const st = getStatus(s.dueDate);
    return st.priority < 3 && isOccupied(s);
  }).length;
  if ($('totalSeatsStat')) $('totalSeatsStat').textContent = seats.length;
  if ($('filledSeatsStat')) $('filledSeatsStat').textContent = filled;
  if ($('emptySeatsStat')) $('emptySeatsStat').textContent = seats.length - filled;
  if ($('feeAlertsStat')) $('feeAlertsStat').textContent = alerts;
  if ($('alertCount')) $('alertCount').textContent = `${alerts} alert${alerts === 1 ? '' : 's'}`;
  updateMonthlyDashboardStats();
}

function studentInitial(name) {
  return (String(name || '').trim().charAt(0) || 'S').toUpperCase();
}

/* ---------------- SEAT RENDERING ---------------- */

function renderSeats(showEmptyOnly = false, filter = currentFilter) {
  currentFilter = filter;
  const grid = $('seatGrid');
  if (!grid) return;
  grid.innerHTML = '';
  grid.classList.toggle('grid-view', showEmptyOnly);
  grid.classList.toggle('show-all', !showEmptyOnly);

  const ordered = [...seats].sort((a, b) =>
    getStatus(a.dueDate).priority - getStatus(b.dueDate).priority || a.seatNo - b.seatNo
  );

  ordered.forEach(seat => {
    const isEmpty = !isOccupied(seat);
    if (filter === 'empty' && !isEmpty) return;
    if (filter === 'filled' && isEmpty) return;

    const status = getStatus(seat.dueDate);
    const card = document.createElement('article');
    card.className = `seat-card ${isEmpty ? 'empty' : 'occupied'} ${status.class}`;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Seat ${seat.seatNo}${isEmpty ? ', empty' : `, ${seat.name}`}`);
    card.addEventListener('click', () => editSeatByNo(seat.seatNo));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        editSeatByNo(seat.seatNo);
      }
    });

    const stateText = isEmpty ? 'Available' : status.priority === 1 ? 'Overdue' : status.priority === 2 ? 'Due soon' : 'Occupied';

    if (showEmptyOnly) {
      card.innerHTML = `<div class="seat-card-head"><span class="seat-number">${seat.seatNo}</span></div>`;
    } else if (isEmpty) {
      card.innerHTML = `<div class="seat-card-head"><span class="seat-number">SEAT ${seat.seatNo}</span><span class="seat-state empty">Available</span></div><div class="student-row"><div class="student-initial">＋</div><div><div class="student-name">Empty Seat</div><div class="student-mobile">Tap to add student</div></div></div><div class="seat-card-footer"><span class="remark-text">Ready for admission</span><button class="mini-edit" type="button">Add Student</button></div>`;
      card.querySelector('button').addEventListener('click', e => {
        e.stopPropagation();
        editSeatByNo(seat.seatNo);
      });
    } else {
      const photo = seat.photo
        ? `<img class="student-photo" src="${escapeHTML(seat.photo)}" alt="Student photo" onerror="this.style.display='none'">`
        : `<div class="student-initial">${escapeHTML(studentInitial(seat.name))}</div>`;
      card.innerHTML = `
        <div class="seat-card-head"><span class="seat-number">SEAT ${seat.seatNo}</span><span class="seat-state ${status.class}">${stateText}</span></div>
        <div class="student-row">${photo}<div><div class="student-name">${escapeHTML(seat.name)}</div><div class="student-mobile">${escapeHTML(seat.mobile || 'No mobile number')}</div></div></div>
        <div class="student-details">
          <div class="detail-item"><small>Admission</small><b>${escapeHTML(formatDate(seat.admissionDate) || '—')}</b></div>
          <div class="detail-item"><small>Due date</small><b>${escapeHTML(formatDate(seat.dueDate) || '—')}</b></div>
          <div class="detail-item"><small>Months</small><b>${escapeHTML(seat.months || '—')}</b></div>
          <div class="detail-item"><small>Fees</small><b>₹${escapeHTML(seat.fees || '0')}</b></div>
          <div class="detail-item"><small>Outstanding</small><b>₹${escapeHTML(seat.outstanding || '0')}</b></div>
          <div class="detail-item">
  <small>Remark</small>
  <b>
    ${escapeHTML(seat.remark || '—')}
    ${status.priority === 1
      ? '<br><span style="color:#dc2626;font-weight:700;">Overdue</span>'
      : ''}
  </b>
</div>
        </div>
        <div class="seat-card-footer"><span class="remark-text">${status.text ? escapeHTML(status.text) : 'Student record'}</span><button class="mini-edit" type="button">Edit</button></div>`;
      card.querySelector('button').addEventListener('click', e => {
        e.stopPropagation();
        editSeatByNo(seat.seatNo);
      });
    }
    grid.appendChild(card);
  });

  if (!grid.children.length) grid.innerHTML = '<div class="empty-alert">No seats found in this view.</div>';
  updateStats();
}
// -------- SEAT EDIT CONFLICT PROTECTION --------

let activeSeatLockRef = null;
let activeSeatLockOwner = null;

function getSeatEditDeviceId() {
  let id = localStorage.getItem('wisdomEditDeviceId');

  if (!id) {
    id = 'device-' + Date.now() + '-' +
      Math.random().toString(36).slice(2);
    localStorage.setItem('wisdomEditDeviceId', id);
  }

  return id;
}

async function acquireSeatEditLock(seatNo) {
  const customerRef = getCustomerDataRef();
  const deviceId = getSeatEditDeviceId();

  const lockRef = customerRef
    .collection('editLocks')
    .doc('seat_' + seatNo);

  await firebase.firestore().runTransaction(async transaction => {
    const doc = await transaction.get(lockRef);
    const now = Date.now();

    if (doc.exists) {
      const lock = doc.data();

      if (
        lock.deviceId !== deviceId &&
        lock.expiresAt > now
      ) {
        throw new Error(
          'यह सीट दूसरे डिवाइस पर Edit हो रही है।'
        );
      }
    }

    transaction.set(lockRef, {
      deviceId: deviceId,
      seatNo: seatNo,
      expiresAt: now + (30 * 60 * 1000),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  });

  activeSeatLockRef = lockRef;
  activeSeatLockOwner = deviceId;
}

async function releaseSeatEditLock() {
  if (!activeSeatLockRef) return;

  const lockRef = activeSeatLockRef;
  const deviceId = activeSeatLockOwner;

  activeSeatLockRef = null;
  activeSeatLockOwner = null;

  try {
    await firebase.firestore().runTransaction(async transaction => {
      const doc = await transaction.get(lockRef);

      if (doc.exists && doc.data().deviceId === deviceId) {
        transaction.delete(lockRef);
      }
    });
  } catch (error) {
    console.error('Seat Lock Release Error:', error);
  }
}

async function editSeatByNo(seatNo) {
  const index = seats.findIndex(
    s => Number(s.seatNo) === Number(seatNo)
  );

  if (index >= 0) await editSeat(index);
}

async function editSeat(index) {
  const seat = seats[index];
  if (!seat) return;

  try {
    await acquireSeatEditLock(seat.seatNo);
  } catch (error) {
    alert(error.message || 'यह सीट दूसरे डिवाइस पर Edit हो रही है।');
    return;
  }

  editIndex = index;

  refreshTransferSeatOptions();

  ['Name', 'Mobile', 'AdmissionDate', 'Months', 'DueDate', 'Fees', 'Outstanding', 'Remark'].forEach(field => {
    const key = field.charAt(0).toLowerCase() + field.slice(1);
    const el = $('edit' + field);
    if (el) el.value = seat[key] ?? '';
  });

  if ($('photoPreview')) $('photoPreview').src = seat.photo || '';
  if ($('photoPlaceholder')) $('photoPlaceholder').style.display = seat.photo ? 'none' : 'block';
  if ($('editPhoto')) $('editPhoto').value = '';

  updateContactLinks();
  $('editModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}
  editIndex = index;
  const seat = seats[index];
  if (!seat) return;
  refreshTransferSeatOptions();
  ['Name', 'Mobile', 'AdmissionDate', 'Months', 'DueDate', 'Fees', 'Outstanding', 'Remark'].forEach(field => {
    const key = field.charAt(0).toLowerCase() + field.slice(1);
    const el = $('edit' + field);
    if (el) el.value = seat[key] ?? '';
  });
  if ($('photoPreview')) $('photoPreview').src = seat.photo || '';
  if ($('photoPlaceholder')) $('photoPlaceholder').style.display = seat.photo ? 'none' : 'block';
  if ($('editPhoto')) $('editPhoto').value = '';
  updateContactLinks();
  $('editModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  $('editModal').style.display = 'none';
  document.body.style.overflow = '';
  editIndex = null;

  releaseSeatEditLock();
}

function updateDueDate() {
  const admission = $('editAdmissionDate').value;
  const months = parseInt($('editMonths').value, 10);
  if (!admission || !Number.isFinite(months) || months < 0) return;
  const d = dateOnly(admission);
  const originalDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(originalDay, lastDay));
  $('editDueDate').value = localDateString(d);
 
}

/* ---------------- SAVE / DELETE STUDENT ---------------- */
/* ---------------- TRANSFER STUDENT TO EMPTY SEAT ---------------- */

function refreshTransferSeatOptions() {
  const box = $('transferSeatBox');
  const select = $('transferSeatSelect');

  if (!box || !select || editIndex === null) return;

  const sourceSeat = seats[editIndex];

  if (!isOccupied(sourceSeat)) {
    box.style.display = 'none';
    return;
  }

  box.style.display = 'block';
  select.innerHTML = '<option value="">Select Empty Seat</option>';

  seats
    .filter(s => !isOccupied(s) && Number(s.seatNo) !== Number(sourceSeat.seatNo))
    .sort((a, b) => a.seatNo - b.seatNo)
    .forEach(s => {
      const option = document.createElement('option');
      option.value = s.seatNo;
      option.textContent = 'Seat ' + s.seatNo;
      select.appendChild(option);
    });
}

function transferSeat() {
  if (editIndex === null || !seats[editIndex]) return;

  const sourceSeat = seats[editIndex];
  const targetSeatNo = Number($('transferSeatSelect').value);

  if (!isOccupied(sourceSeat)) {
    alert('No student found in this seat.');
    return;
  }

  if (!targetSeatNo) {
    alert('Please select an empty seat.');
    return;
  }

  const targetIndex = seats.findIndex(
    s => Number(s.seatNo) === targetSeatNo
  );

  if (targetIndex < 0 || isOccupied(seats[targetIndex])) {
    alert('Selected seat is not empty. Please select another seat.');
    refreshTransferSeatOptions();
    return;
  }

  const oldSeatNo = sourceSeat.seatNo;
  const newSeatNo = seats[targetIndex].seatNo;

  if (!confirm(
    'Transfer ' + sourceSeat.name +
    ' from Seat ' + oldSeatNo +
    ' to Seat ' + newSeatNo + ' ?'
  )) return;

  // Preserve the complete student record.
  const movedStudent = {
    ...sourceSeat,
    seatNo: newSeatNo,
    studentId: sourceSeat.studentId || createId('student')
  };

  // Put student in the selected empty seat.
  seats[targetIndex] = movedStudent;

  // Make the previous seat completely empty.
  seats[editIndex] = emptySeat(oldSeatNo);

  // Update existing admission history without creating a new admission.
  syncActiveAdmission(movedStudent);

  saveToStorage();
  saveAdmissionHistory();

  closeModal();

  renderSeats(false, currentFilter);
  renderAlerts();
  refreshSearchResult();
  updateMonthlyDashboardStats();

  showToast(
    'Student transferred from Seat ' +
    oldSeatNo + ' to Seat ' + newSeatNo + ' successfully.'
  );
}

function saveSeat() {
  if (editIndex === null || !seats[editIndex]) return;

  const seat = seats[editIndex];
  const previous = { ...seat };
  const wasOccupied = isOccupied(previous);

  const updated = {
    ...seat,
    name: $('editName').value.trim(),
    mobile: $('editMobile').value.trim(),
    admissionDate: $('editAdmissionDate').value,
    months: $('editMonths').value,
    dueDate: $('editDueDate').value,
    fees: $('editFees').value,
    outstanding: $('editOutstanding').value,
    remark: $('editRemark').value.trim(),
    photo: $('photoPreview').getAttribute('src') || ''
  };

  const nowOccupied = isOccupied(updated);

  if (!wasOccupied && nowOccupied) {
    // Empty seat -> new student: create a fresh permanent admission.
    Object.assign(seat, updated);
    addAdmission(seat);
  } else if (wasOccupied && !nowOccupied) {
    // Clearing the name is treated as the student leaving.
    closeAdmission(previous);
    Object.assign(seat, emptySeat(seat.seatNo));
  } else if (wasOccupied && nowOccupied && !sameStudent(previous, updated)) {
    // Different student takes the same seat: close old admission, create new one.
    closeAdmission(previous);
    Object.assign(seat, updated);
    addAdmission(seat);
  } else {
    // Existing student edit / renewal: keep same studentId and original admission history.
    updated.studentId = previous.studentId || createId('student');
    Object.assign(seat, updated);
    syncActiveAdmission(seat);
  }

  saveToStorage();
  closeModal();
  renderSeats(false, currentFilter);
renderAlerts();
refreshSearchResult();
updateMonthlyDashboardStats();
  showToast('Seat details saved successfully.');
}

function deleteSeat() {
  if (editIndex === null || !seats[editIndex]) return;
  if (!confirm('Are you sure you want to delete this seat’s student data?')) return;

  const seatNo = seats[editIndex].seatNo;
  const previous = { ...seats[editIndex] };
  if (isOccupied(previous)) closeAdmission(previous);
  seats[editIndex] = emptySeat(seatNo);

  saveToStorage();
  saveAdmissionHistory();
  closeModal();
  renderSeats(false, currentFilter);
  renderAlerts();
  updateMonthlyDashboardStats();
  $('searchResult').innerHTML = '';
  $('searchInput').value = '';
  $('clearSearchBtn').style.display = 'none';
  showToast('Seat data deleted. Admission history preserved.');
}


function updateOverdueRemarks() {
  // Original student remarks will never be changed.
  // Overdue status is displayed separately from the due date.
  saveToStorage();
  renderSeats(false, currentFilter);
  renderAlerts();
  refreshSearchResult();
  showToast('Overdue status updated successfully.');
}

 

/* ---------------- FEE ALERTS ---------------- */


function renderAlerts() {
  const list = $('alertsList');
  if (!list) return;

  list.innerHTML = '';

  const alerts = seats.filter(s => isOccupied(s) && getStatus(s.dueDate).priority < 3)
    .sort((a, b) => getStatus(a.dueDate).priority - getStatus(b.dueDate).priority || a.seatNo - b.seatNo);

  $('alertCount').textContent = `${alerts.length} alert${alerts.length === 1 ? '' : 's'}`;

  if (!alerts.length) {
    list.innerHTML = '<div class="empty-alert">No fee alerts right now.</div>';
    updateStats();
    return;
  }

  alerts.forEach(s => {
    const st = getStatus(s.dueDate);

   
const row = document.createElement('div');
row.className = `alert-item ${st.priority === 1 ? 'overdue-alert' : 'due-alert'}`;

row.style.cssText = `
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:8px;
`;

const text = document.createElement('span');
text.textContent = `${st.priority === 1 ? '🚨' : '⏳'} Seat ${s.seatNo} · ${s.name} · ${st.text}`;

text.style.cssText = `
  flex:1;
  min-width:0;
`;

const actions = document.createElement('div');
actions.style.cssText = `
  display:flex;
  flex-wrap:nowrap;
  gap:4px;
  align-items:center;
  flex-shrink:0;
`;

    actions.style.cssText = `
  display:flex;
  flex-wrap:nowrap;
  gap:4px;
  align-items:center;
  flex-shrink:0;
`;

    // Common button design
    const createButton = (label, background, callback) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.style.cssText = `
        padding:5px 8px;
        border:0;
        border-radius:7px;
        background:${background};
        color:#fff;
        font-family:inherit;
        font-size:11px;
        font-weight:600;
        cursor:pointer;
        white-space:nowrap;
      `;
      button.addEventListener('click', callback);
      return button;
    };

    // View Button
    const edit = createButton('View', '#52647f', () => {
      editSeatByNo(s.seatNo);
    });

    // WhatsApp Button
    const whatsapp = createButton('WhatsApp', '#159b58', () => {
      if (!cleanPhone(s.mobile)) {
        alert('Student mobile number is not available.');
        return;
      }
      openWhatsApp(s.mobile, s.name, s.dueDate);
    });

    // SMS Button
    const sms = createButton('SMS', '#2563b8', () => {
      if (!cleanPhone(s.mobile)) {
        alert('Student mobile number is not available.');
        return;
      }
      openSMS(s.mobile, s.name, s.dueDate);
    });

    // Call Button
    const call = createButton('Call', '#16834a', () => {
      const phone = cleanPhone(s.mobile);
      if (!phone) {
        alert('Student mobile number is not available.');
        return;
      }
      window.location.href = `tel:${phone}`;
    });

    actions.append(edit, whatsapp, sms, call);
    // Student name and due status on the first line
row.style.display = 'flex';
row.style.flexDirection = 'column';
row.style.alignItems = 'stretch';
row.style.gap = '8px';

text.style.display = 'block';
text.style.fontWeight = '600';
text.style.width = '100%';

// Four buttons on the next line
actions.style.display = 'flex';
actions.style.flexDirection = 'row';
actions.style.flexWrap = 'wrap';
actions.style.gap = '8px';
actions.style.marginTop = '0';

row.append(text, actions);
list.appendChild(row);
  });

  updateStats();
}

/* ---------------- PAGE NAVIGATION ---------------- */

const PAGE_TITLES = {
  'page-dashboard': 'Dashboard',
  'page-seat-management': 'Seat Management',
  'page-fee-alerts': 'Fee Alerts',
  'page-reports': 'Reports',
  'page-backup-storage': 'Backup & Storage',
  'page-admission-history': 'Admission History'
};

function showPage(pageId) {
  if (!PAGE_TITLES[pageId]) pageId = 'page-dashboard';
  document.querySelectorAll('.app-page').forEach(p => p.classList.toggle('active', p.id === pageId));
  document.querySelectorAll('.nav-link[data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === pageId));
  const title = $('currentPageTitle');
  if (title) title.textContent = PAGE_TITLES[pageId];
  if (pageId === 'page-fee-alerts') {
    $('alertsCard').style.display = 'block';
    renderAlerts();
  }
  if (pageId === 'page-admission-history') renderAdmissionHistory();
  $('sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showNotifications() {
  showPage('page-fee-alerts');
  $('alertsCard').style.display = 'block';
  renderAlerts();
}

function formatDate(dateStr) {
  const d = dateOnly(dateStr);
  if (!d) return '';
  return `${String(d.getDate()).padStart(2, '0')}-${d.toLocaleString('en-IN', { month: 'short' })}-${String(d.getFullYear()).slice(-2)}`;
}

function showToast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function updateContactLinks() {
  const number = ($('editMobile')?.value || '').replace(/\D/g, '');
  if ($('callBtn')) $('callBtn').href = number ? `tel:${number}` : 'tel:';
}

/* ---------------- SMS / WHATSAPP ---------------- */

function openSMS(number, name, dueDateStr) {
const libraryName = getCurrentLibraryName();
  if (!/Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent)) {
    alert('SMS feature is only available on mobile devices.');
    return;
  }
  const clean = cleanPhone(number);
  const due = dateOnly(dueDateStr);
  if (!due) {
    alert('Please enter a valid due date.');
    return;
  }
  const days = -dayDifference(dueDateStr);
  const date = formatDate(dueDateStr);
  let message;
  if (days > 11) {
    message = `Fees Reminder — ${libraryName}\n\nप्रिय ${name}, आपकी लाइब्रेरी फीस ${date} से बकाया है (${days} दिन)। यदि भुगतान कर दिया है तो कृपया screenshot भेजें। अन्यथा बताएं कि किस तारीख को फीस जमा करेंगे।\n\nCall/WhatsApp: +91-9425373085\nTeam ${libraryName}`;
  } else if (days > 5) {
    message = `${libraryName} — Fee Reminder\n\nHi ${name}, आपकी फीस ${date} से लंबित है (${days} दिन)। यदि payment कर दिया है तो इस संदेश को नज़रअंदाज़ करें। किसी परेशानी की स्थिति में हमें बताएं।\n\nCall: +91-9425373085\nTeam ${libraryName}`;
  } else {
    message = `${libraryName} — Gentle Fee Reminder\n\nHello ${name}, आपकी लाइब्रेरी फीस ${date} को due थी (${days} दिन पहले)। कृपया बता दें कि payment कब तक कर पाएंगे। धन्यवाद।\n\nCall: +91-9425373085\nTeam ${libraryName}`;
  }
  const url = /iPhone|iPad|iPod/.test(navigator.userAgent)
    ? `sms:${clean}&body=${encodeURIComponent(message)}`
    : `sms:${clean}?body=${encodeURIComponent(message)}`;
  window.location.href = url;
}

function cleanPhone(number) {
  let n = String(number || '').replace(/\D/g, '');
  if (n.length === 10) n = '91' + n;
  return n;
}

function openWhatsApp(number, name, dueDateStr) {
const libraryName = getCurrentLibraryName();
  const clean = cleanPhone(number);
  const due = dateOnly(dueDateStr);
  if (!due) {
    alert('Invalid due date provided.');
    return;
  }
  const days = -dayDifference(dueDateStr);
  const date = formatDate(dueDateStr);
  let message;
  if (days > 11) {
    message = `📢 *Fees Reminder — ${libraryName}*\n\nप्रिय ${name},\n\nआपकी लाइब्रेरी फीस *${date}* से बकाया है — यानी *${days} दिन* हो चुके हैं। यदि payment कर दी है तो कृपया screenshot भेजें। यदि नहीं, तो बताएं कि किस तारीख को fees जमा करेंगे।\n\n☎️ *Call/WhatsApp:* +91-9425373085\n\n*Team ${libraryName}* 📚`;
  } else if (days > 5) {
    message = `📚 *${libraryName} — Fee Reminder*\n\nHi ${name} 👋\n\nआपकी लाइब्रेरी फीस *${date}* से लंबित है (*${days} दिन*)। यदि payment कर दिया है तो कृपया इस संदेश को नज़रअंदाज़ करें। किसी परेशानी की स्थिति में हमें बताएं।\n\n☎️ +91-9425373085\n*Team ${libraryName}*`;
  } else {
    message = `🔔 *${libraryName} — Gentle Reminder*\n\nHello ${name}, आपकी लाइब्रेरी फीस *${date}* को due थी (*${days} दिन पहले*)। कृपया बता दें कि payment कब तक कर पाएंगे। धन्यवाद 🙏\n\n☎️ +91-9425373085\n*Team ${libraryName}*`;
  }
  window.open(`https://wa.me/${clean}?text=${encodeURIComponent(message)}`, '_blank');
}
/* ---------------- SEARCH ---------------- */


function searchSeats() {
  const type = $('searchType').value;
  const raw = $('searchInput').value.trim();
  const result = $('searchResult');

  result.innerHTML = '';

  if (!raw) {
    result.innerHTML = '<div class="empty-alert">Please enter a search term.</div>';
    return;
  }

  const found = seats.find(s => type === 'name'
    ? (s.name || '').trim().toLowerCase() === raw.toLowerCase()
    : Number(s.seatNo) === Number(raw));

  if (!found) {
    result.innerHTML = '<div class="empty-alert">No matching seat found.</div>';
    $('clearSearchBtn').style.display = 'inline-flex';
    return;
  }

  const status = getStatus(found.dueDate);
  const box = document.createElement('div');

  box.className = 'seat-card';
  box.style.maxWidth = '440px';

  const photo = found.photo
    ? `<img class="student-photo"
         src="${escapeHTML(found.photo)}"
         alt="Student photo"
         onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
       <div class="student-initial" style="display:none">
         ${escapeHTML(studentInitial(found.name))}
       </div>`
    : `<div class="student-initial">
         ${escapeHTML(studentInitial(found.name))}
       </div>`;

  box.innerHTML = `
    <div class="seat-card-head">
      <span class="seat-number">SEAT ${found.seatNo}</span>
      <span class="seat-state ${status.class}">
        ${escapeHTML(status.text || 'Occupied')}
      </span>
    </div>

    <div class="student-row">
      ${photo}
      <div>
        <div class="student-name">${escapeHTML(found.name)}</div>
        <div class="student-mobile">${escapeHTML(found.mobile || '')}</div>
      </div>
    </div>

    <div class="student-details">
      <div class="detail-item">
        <small>Admission</small>
        <b>${escapeHTML(formatDate(found.admissionDate))}</b>
      </div>
      <div class="detail-item">
        <small>Due date</small>
        <b>${escapeHTML(formatDate(found.dueDate))}</b>
      </div>
      <div class="detail-item">
        <small>Fees</small>
        <b>₹${escapeHTML(found.fees || '0')}</b>
      </div>
      <div class="detail-item">
        <small>Outstanding</small>
        <b>₹${escapeHTML(found.outstanding || '0')}</b>
      </div>
      <div class="detail-item">
        <small>Months</small>
        <b>${escapeHTML(found.months || '—')}</b>
      </div>
      <div class="detail-item">
        <small>Remark</small>
        <b>${escapeHTML(found.remark || '—')}</b>
      </div>
    </div>
  `;

  const btn = document.createElement('button');
  btn.className = 'mini-edit';
  btn.textContent = 'Edit Student';
  btn.style.marginTop = '12px';

  btn.addEventListener('click', () => editSeatByNo(found.seatNo));

  box.appendChild(btn);
  result.appendChild(box);

  $('clearSearchBtn').style.display = 'inline-flex';
}

function refreshSearchResult() {
  const input = $('searchInput');

  if (input && input.value.trim()) {
    searchSeats();
  }
}



/* ---------------- BACKUP / RESTORE ---------------- */

function makeBackupData() {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    seats: seats.slice(0, DEFAULT_SEAT_COUNT),
    admissionHistory: admissionHistory
  };
}

async function backupData() {
  const dataStr = JSON.stringify(makeBackupData(), null, 2);
  if (typeof AndroidBridge !== 'undefined' && AndroidBridge.backup) {
    AndroidBridge.backup(dataStr);
    return;
  }
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: 'wisdom-library-backup.json',
        types: [{ description: 'JSON Files', accept: { 'application/json': ['.json'] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(dataStr);
      await writable.close();
      showToast('Backup saved with admission history.');
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const blob = new Blob([dataStr], { type: 'application/json' });
  downloadFile(blob, 'wisdom-library-backup.json');
  showToast('Backup download started.');
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function normalizeImportedSeats(data) {
  const source = Array.isArray(data) ? data : data.seats;
  if (!Array.isArray(source)) throw new Error('Invalid backup format');
  const imported = source.slice(0, DEFAULT_SEAT_COUNT).map(normalizeSeat);
  while (imported.length < DEFAULT_SEAT_COUNT) imported.push(emptySeat(imported.length + 1));
  return imported;
}

function restoreBackupObject(data) {
  const importedSeats = normalizeImportedSeats(data);

  if (!Array.isArray(data)) {
    if (Array.isArray(data.admissionHistory)) {
      admissionHistory = data.admissionHistory.map(r => ({
        ...r,
        id: r.id || createId('adm'),
        studentId: r.studentId || r.id || createId('student'),
        status: r.status || 'active'
      }));
    }
  }

  seats = importedSeats;

  // Legacy array backups did not include history. Keep existing history and
  // create missing active records for imported students without erasing old records.
  seats.forEach(seat => {
    if (!isOccupied(seat)) return;
    let record = seat.studentId
      ? findActiveAdmission(seat.studentId)
      : admissionHistory.find(r => r.status === 'active' && r.seatNo === seat.seatNo &&
          sameStudent({ name: r.name, mobile: r.mobile }, seat));
    if (record) {
      seat.studentId = record.studentId;
    } else {
      seat.studentId = seat.studentId || createId('student');
      admissionHistory.push(makeAdmissionRecord(seat, true));
    }
  });

  saveToStorage();
  saveAdmissionHistory();
}

function restoreData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      restoreBackupObject(data);
      renderSeats();
      renderAlerts();
refreshSearchResult();
      updateMonthlyDashboardStats();
      showToast('Data and admission history restored successfully.');
    } catch (err) {
      console.error(err);
      alert('Invalid backup file.');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

function restoreDataFromAndroid(jsonStr) {
  try {
    const data = JSON.parse(jsonStr);
    restoreBackupObject(data);
    renderSeats();
    renderAlerts();
refreshSearchResult();
    updateMonthlyDashboardStats();
    alert('Data restored successfully from Android!');
  } catch (e) {
    alert('Failed to restore data: ' + e.message);
  }
}

/* ---------------- PDF REPORTS ---------------- */

function getPdf() {
  if (!window.jspdf?.jsPDF) {
    alert('PDF library could not load. Please check your internet connection.');
    return null;
  }
  return new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
}

function exportPdf(doc, filename) {
  if (typeof AndroidBridge !== 'undefined' && AndroidBridge.savePdfFromBase64) {
    AndroidBridge.savePdfFromBase64(doc.output('datauristring'));
  } else if (typeof AndroidBridge !== 'undefined' && AndroidBridge.saveBase64File) {
    const reader = new FileReader();
    reader.onload = () => AndroidBridge.saveBase64File(reader.result, filename);
    reader.readAsDataURL(doc.output('blob'));
  } else {
    downloadFile(doc.output('blob'), filename);
  }
}

function pdfFooter(doc, data) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`${getCurrentLibraryName()}  •  Page ${data.pageNumber}`, w / 2, h - 5, { align: 'center' });
}



function downloadPDF() {
  const doc = getPdf();
  if (!doc) return;

  // PDF Heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(25, 48, 85);

  doc.text(
    `${getCurrentLibraryName()} - Seat Report`,
    doc.internal.pageSize.getWidth() / 2,
    15,
    { align: 'center' }
  );

  // सभी सीटें 1 से 56 तक क्रम से
  const rows = Array.from({ length: DEFAULT_SEAT_COUNT }, (_, index) => {
    const seatNo = index + 1;
    const s = seats.find(x => Number(x.seatNo) === seatNo);

    // खाली सीट
    if (!s || !isOccupied(s)) {
      return [seatNo, 'Empty', '', '', '', '', '', ''];
    }

    // भरी हुई सीट की जानकारी
    return [
      seatNo,
      s.name || '',
      s.mobile || '',
      formatDate(s.admissionDate),
      s.months || '',
      formatDate(s.dueDate),
      s.outstanding || '',
      s.remark || ''
    ];
  });

  // Seat Report Table
  doc.autoTable({
    startY: 23,

    head: [[
      'Seat',
      'Name',
      'Mobile',
      'Admission',
      'Months',
      'Due Date',
      'Outstanding',
      'Remark'
    ]],

    body: rows,

    theme: 'grid',

    styles: {
      fontSize: 8,
      halign: 'center',
      overflow: 'linebreak'
    },

    headStyles: {
      fillColor: [24, 92, 160],
      textColor: 255
    },

    alternateRowStyles: {
      fillColor: [242, 246, 252]
    },

    columnStyles: {
      1: { halign: 'left' },
      7: { halign: 'left', cellWidth: 35 }
    },

    didParseCell: d => {
      if (
        d.section === 'body' &&
        (d.column.index === 6 || d.column.index === 7)
      ) {
        d.cell.styles.textColor = [210, 45, 65];
      }
    },

    didDrawPage: d => pdfFooter(doc, d)
  });

  // केवल Filled Seats का Total
  const filled = seats.filter(isOccupied);

  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 8,

    body: [[
      'Filled Seats',
      filled.length
    ]],

    theme: 'plain',

    styles: {
      fontSize: 10,
      fontStyle: 'bold',
      halign: 'center'
    }
  });

  // Download PDF
  exportPdf(doc, 'wisdom-library-seat-report.pdf');
}


function downloadOverduePDF() {
  const doc = getPdf();
  if (!doc) return;
  const overdue = seats.filter(s => isOccupied(s) && s.dueDate && dayDifference(s.dueDate) < 0)
    .sort((a, b) => dayDifference(a.dueDate) - dayDifference(b.dueDate));
  if (!overdue.length) {
    alert('No overdue students found!');
    return;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(180, 35, 55);
 doc.text(`${getCurrentLibraryName()} - Overdue Students Report`, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
  const rows = overdue.map(s => [s.seatNo, s.name, s.mobile || '', formatDate(s.dueDate), `${Math.abs(dayDifference(s.dueDate))} days`]);
  doc.autoTable({
    startY: 24,
    head: [['Seat', 'Name', 'Mobile', 'Due Date', 'Overdue Days']],
    body: rows,
    theme: 'grid',
    styles: { fontSize: 9, halign: 'center' },
    headStyles: { fillColor: [190, 35, 55], textColor: 255 },
    didParseCell: d => {
      if (d.section === 'body' && d.column.index === 4) d.cell.styles.textColor = [210, 25, 45];
    },
    didDrawPage: d => pdfFooter(doc, d)
  });
  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 8,
    body: [['Total Overdue Students', overdue.length]],
    theme: 'plain',
    styles: { fontSize: 11, fontStyle: 'bold', halign: 'right' }
  });
  exportPdf(doc, 'wisdom-library-overdue-report.pdf');
}

function photoToJpeg(dataUrl) {
  return new Promise(resolve => {
    if (!dataUrl) {
      resolve('');
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const max = 700;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch (e) {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

async function downloadStudentPhotoListPDF() {
  const students = seats.filter(isOccupied).sort((a, b) => a.seatNo - b.seatNo);
  if (!students.length) {
    alert('No student records found.');
    return;
  }
  const doc = getPdf();
  if (!doc) return;
  const photos = await Promise.all(students.map(s => photoToJpeg(s.photo)));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(25, 48, 85);
  doc.text(`${getCurrentLibraryName()} - Student Photo List`, doc.internal.pageSize.getWidth() / 2, 14, { align: 'center' });
  const body = students.map(s => ['', s.seatNo, s.name, s.mobile || '', formatDate(s.admissionDate), formatDate(s.dueDate)]);
  doc.autoTable({
    startY: 21,
    head: [['Photo', 'Seat', 'Student Name', 'Mobile', 'Admission Date', 'Due Date']],
    body,
    theme: 'grid',
    styles: { fontSize: 8, minCellHeight: 22, cellPadding: 2, halign: 'center', valign: 'middle' },
    headStyles: { fillColor: [24, 92, 160], textColor: 255 },
    columnStyles: { 0: { cellWidth: 22 }, 2: { halign: 'left' } },
    didDrawCell: data => {
      if (data.section === 'body' && data.column.index === 0) {
        const photo = photos[data.row.index];
        if (photo) {
          try { doc.addImage(photo, 'JPEG', data.cell.x + 2, data.cell.y + 2, 18, 18); } catch (e) {}
        }
      }
    },
    didDrawPage: d => pdfFooter(doc, d)
  });
  exportPdf(doc, 'wisdom-library-student-photo-list.pdf');
}

async function downloadStudentPhotosPDF() {
  const students = seats.filter(s => isOccupied(s) && s.photo).sort((a, b) => a.seatNo - b.seatNo);
  if (!students.length) {
    alert('No student photos found. Please add student photos first.');
    return;
  }
  const doc = getPdf();
  if (!doc) return;
  const photos = await Promise.all(students.map(s => photoToJpeg(s.photo)));
  const usable = students.map((s, i) => ({ student: s, photo: photos[i] })).filter(x => x.photo);
  if (!usable.length) {
    alert('Student photos could not be read. Please check the saved photos.');
    return;
  }
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  usable.forEach((item, i) => {
    if (i) doc.addPage();
    const s = item.student;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(25, 48, 85);
    doc.text(`${getCurrentLibraryName()} - Student Photo`, pageW / 2, 20, { align: 'center' });
    doc.addImage(item.photo, 'JPEG', (pageW - 90) / 2, 35, 90, 90, '', 'FAST');
    doc.setFontSize(13);
    doc.setTextColor(30, 40, 60);
    doc.text(`Name: ${s.name}`, pageW / 2, 140, { align: 'center', maxWidth: pageW - 30 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(`Seat No: ${s.seatNo}`, pageW / 2, 150, { align: 'center' });
    if (s.mobile) doc.text(`Mobile: ${s.mobile}`, pageW / 2, 159, { align: 'center' });
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(`${getCurrentLibraryName()}  •  Page ${i + 1} of ${usable.length}`, pageW / 2, pageH - 8, { align: 'center' });
  });
  exportPdf(doc, 'wisdom-library-student-photos.pdf');
}

/* ---------------- ADMISSION HISTORY SCREEN ---------------- */

function createAdmissionHistoryUI() {
  if ($('page-admission-history')) return;

  const firstPage = document.querySelector('.app-page');
  if (!firstPage || !firstPage.parentElement) return;

  const page = document.createElement('section');
  page.id = 'page-admission-history';
  page.className = 'app-page';
  page.innerHTML = `
    <style>
      #page-admission-history .history-toolbar{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
      #page-admission-history .history-toolbar input,#page-admission-history .history-toolbar select{min-width:170px;flex:1;padding:11px 12px;border:1px solid #d8deea;border-radius:10px;background:var(--card-bg,#fff);color:inherit}
      #page-admission-history .history-summary{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
      #page-admission-history .history-chip{padding:10px 14px;border-radius:10px;background:rgba(80,110,180,.10);font-weight:600}
      #page-admission-history .history-table-wrap{width:100%;overflow:auto;border-radius:12px;border:1px solid rgba(130,145,170,.25)}
      #page-admission-history table{width:100%;border-collapse:collapse;min-width:850px;font-size:13px}
      #page-admission-history th,#page-admission-history td{padding:12px 10px;text-align:left;border-bottom:1px solid rgba(130,145,170,.2);white-space:nowrap}
      #page-admission-history th{background:rgba(80,110,180,.10);font-weight:700}
      #page-admission-history .history-status{display:inline-block;padding:4px 9px;border-radius:20px;font-size:11px;font-weight:700}
      #page-admission-history .history-status.active{background:#dcfce7;color:#166534}
      #page-admission-history .history-status.left{background:#fee2e2;color:#991b1b}
      #page-admission-history .history-empty{padding:28px;text-align:center;opacity:.7}
      #page-admission-history .history-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      #page-admission-history .history-count{font-size:13px;opacity:.75}
    </style>
    <div class="page-header history-head">
      <div><h2>Admission History</h2><p>सभी पुराने और वर्तमान विद्यार्थियों का स्थायी रिकॉर्ड</p></div>
      <button type="button" id="refreshAdmissionHistory" class="primary-btn">Refresh</button>
    </div>
    <div class="history-summary">
      <div class="history-chip">Total Admissions: <span id="historyTotal">0</span></div>
      <div class="history-chip">Active: <span id="historyActive">0</span></div>
      <div class="history-chip">Left: <span id="historyLeft">0</span></div>
    </div>
    <div class="history-toolbar">
      <input id="historySearch" type="search" placeholder="Search name, mobile or seat number…" aria-label="Search admission history">
      <select id="historyStatus"><option value="all">All Records</option><option value="active">Active Students</option><option value="left">Students Left</option></select>
      <select id="historySort"><option value="newest">Newest Admission First</option><option value="oldest">Oldest Admission First</option></select>
    </div>
    <div class="history-count" id="historyResultCount"></div>
    <div class="history-table-wrap">
      <table><thead><tr><th>#</th><th>Student Name</th><th>Mobile</th><th>Seat</th><th>Admission Date</th><th>Months</th><th>Due Date</th><th>Fees</th><th>Status</th><th>Left Date</th></tr></thead>
      <tbody id="admissionHistoryRows"></tbody></table>
      <div class="history-empty" id="admissionHistoryEmpty" style="display:none">अभी कोई Admission History रिकॉर्ड उपलब्ध नहीं है।</div>
    </div>`;
  firstPage.parentElement.appendChild(page);

  // Add only one Admission History menu item
// Add Admission History using the existing sidebar button design
const navContainer = document.querySelector('.side-nav');

if (
  navContainer &&
  !navContainer.querySelector('[data-page="page-admission-history"]')
) {
  const link = document.createElement('a');

  link.className = 'nav-link';
  link.dataset.page = 'page-admission-history';
  link.href = '#';

  link.innerHTML = '<span>📋</span>Admission History';

  navContainer.appendChild(link);
}

  $('historySearch').addEventListener('input', renderAdmissionHistory);
  $('historyStatus').addEventListener('change', renderAdmissionHistory);
  $('historySort').addEventListener('change', renderAdmissionHistory);
  $('refreshAdmissionHistory').addEventListener('click', () => {
    try { admissionHistory = JSON.parse(localStorage.getItem('admissionHistory') || '[]'); }
    catch (_) { admissionHistory = []; }
    renderAdmissionHistory();
  });
}

function renderAdmissionHistory() {
  const body = $('admissionHistoryRows');
  if (!body) return;
  try {
    const saved = JSON.parse(localStorage.getItem('admissionHistory') || '[]');
    if (Array.isArray(saved)) admissionHistory = saved;
  } catch (_) {}

  const total = admissionHistory.length;
  const active = admissionHistory.filter(r => r.status === 'active').length;
  const left = admissionHistory.filter(r => r.status === 'left').length;
  $('historyTotal').textContent = total;
  $('historyActive').textContent = active;
  $('historyLeft').textContent = left;

  const term = ($('historySearch').value || '').trim().toLowerCase();
  const status = $('historyStatus').value;
  const direction = $('historySort').value;
  let rows = admissionHistory.filter(r => {
    const matchesStatus = status === 'all' || r.status === status;
    const haystack = [r.name, r.mobile, r.seatNo].join(' ').toLowerCase();
    return matchesStatus && (!term || haystack.includes(term));
  });
  rows.sort((a,b) => {
    const diff = String(a.admissionDate || '').localeCompare(String(b.admissionDate || ''));
    return direction === 'oldest' ? diff : -diff;
  });

  body.innerHTML = rows.map((r,i) => `
    <tr>
      <td>${i+1}</td><td>${escapeHTML(r.name || '—')}</td><td>${escapeHTML(r.mobile || '—')}</td>
      <td>${escapeHTML(r.seatNo || '—')}</td><td>${escapeHTML(formatDate(r.admissionDate) || '—')}</td>
      <td>${escapeHTML(r.months || '—')}</td><td>${escapeHTML(formatDate(r.dueDate) || '—')}</td>
      <td>${r.fees === '' ? '—' : '₹'+escapeHTML(r.fees)}</td>
      <td><span class="history-status ${r.status === 'left' ? 'left' : 'active'}">${r.status === 'left' ? 'Left' : 'Active'}</span></td>
      <td>${escapeHTML(formatDate(r.leftDate) || '—')}</td>
    </tr>`).join('');
  $('historyResultCount').textContent = `Showing ${rows.length} of ${total} records`;
  $('admissionHistoryEmpty').style.display = rows.length ? 'none' : 'block';
}

/* ---------------- FILTERS & INIT ---------------- */

function setFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));
  renderSeats(filter !== 'all', filter);
}
/* -------- FIREBASE SEAT SYNC -------- */

function getCustomerUID() {
  return window.firebaseAuth?.currentUser?.uid || '';
}

function getCustomerDataRef() {
  const uid = getCustomerUID();

  if (!uid || !window.firebaseDb) {
    throw new Error('Firebase customer login नहीं मिला।');
  }

  return window.firebaseDb
    .collection('customerData')
    .doc(uid);
}

async function saveSeatToFirebase(seat) {
  const ref = getCustomerDataRef();

  await ref.collection('seats')
    .doc(String(seat.seatNo))
    .set(seat);
}

async function saveAdmissionToFirebase(record) {
  const ref = getCustomerDataRef();

  await ref.collection('admissionHistory')
    .doc(String(record.id || record.studentId))
    .set(record);
}

/* -------- TWO WAY FIREBASE SAVE -------- */

let firebaseWriteQueue = Promise.resolve();



function queueFirebaseSync(collectionName, records, getId) {
  if (
    !window.WisdomLicense?.authorized ||
    !getCustomerUID() ||
    !window.firebaseDb
  ) return;

  const data = records.map(record => ({
    id: String(getId(record)),
    data: record
  })).filter(item => item.id && item.id !== 'undefined');

  firebaseWriteQueue = firebaseWriteQueue.then(async () => {
    const customerRef = getCustomerDataRef();

    for (let i = 0; i < data.length; i += 400) {
      const batch = window.firebaseDb.batch();

      data.slice(i, i + 400).forEach(item => {
        const docRef = customerRef
          .collection(collectionName)
          .doc(item.id);

        batch.set(docRef, item.data);
      });

      await batch.commit();
    }

    console.log(collectionName + ' Firebase में सेव हो गया।');
  }).catch(error => {
    console.error(collectionName + ' Firebase Save Error:', error);
  });
}

function syncSeatsToFirebase() {
  queueFirebaseSync(
    'seats',
    seats,
    seat => seat.seatNo
  );
}

function syncAdmissionHistoryToFirebase() {
  queueFirebaseSync(
    'admissionHistory',
    admissionHistory,
    record => record.id || record.studentId
  );
}


async function loadFirebaseSeats() {
  const ref = getCustomerDataRef();

  const snapshot = await ref.collection('seats').get();

  return snapshot.docs.map(doc => doc.data());
}

async function loadFirebaseAdmissionHistory() {
  const ref = getCustomerDataRef();

  const snapshot = await ref.collection('admissionHistory').get();

  return snapshot.docs.map(doc => doc.data());
}
/* -------- AUTOMATIC DAILY FIREBASE BACKUP -------- */

async function createDailyFirebaseBackup() {
  if (
    !window.WisdomLicense?.authorized ||
    !getCustomerUID() ||
    !window.firebaseDb
  ) return;

  try {
    const customerRef = getCustomerDataRef();

    const now = new Date();
    const backupDate =
      now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');

    const backupRef = customerRef
      .collection('backups')
      .doc(backupDate);

    const existingBackup = await backupRef.get();

    // आज का बैकअप पहले से है तो दोबारा नहीं बनाएँ
    if (
  existingBackup.exists &&
  existingBackup.data()?.includesPayments === true
) {
  console.log('आज का पूरा Backup पहले से मौजूद है।');
  return;
}

    const [seatSnapshot, historySnapshot] = await Promise.all([
      customerRef.collection('seats').get(),
      customerRef.collection('admissionHistory').get()
    ]);
const paymentsData = JSON.parse(
  localStorage.getItem('payments') || '[]'
);

const paymentRecords = Array.isArray(paymentsData)
  ? paymentsData
  : Object.values(paymentsData || {});

    const allRecords = [
      ...seatSnapshot.docs.map(doc => ({
        collection: 'seats',
        id: doc.id,
        data: doc.data()
      })),
      ...historySnapshot.docs.map(doc => ({
        collection: 'admissionHistory',
        id: doc.id,
        data: doc.data()
      }))
,
...paymentRecords.map((record, index) => ({
  collection: 'payments',
  id: String(record.id || record.paymentId || index),
  data: record
}))
    ];

    for (let i = 0; i < allRecords.length; i += 400) {
      const batch = window.firebaseDb.batch();

      allRecords.slice(i, i + 400).forEach(item => {
        const docRef = backupRef
          .collection(item.collection)
          .doc(item.id);

        batch.set(docRef, item.data);
      });

      await batch.commit();
    }

    await backupRef.set({
  backupDate: backupDate,
  seatCount: seatSnapshot.size,
  admissionHistoryCount: historySnapshot.size,
  paymentCount: paymentRecords.length,
  includesPayments: true,
  createdAt: new Date().toISOString(),
  status: 'completed'
});

    console.log('Daily Firebase Backup सफल हुआ।');

  } catch (error) {
    console.error('Automatic Backup Error:', error);
  }
}

/* -------- FIREBASE REAL-TIME LISTENERS -------- */

let unsubscribeSeats = null;
let unsubscribeHistory = null;

function startFirebaseRealtimeSync() {
  const customerRef = getCustomerDataRef();

  // पुराने listeners बंद करें
  if (unsubscribeSeats) unsubscribeSeats();
  if (unsubscribeHistory) unsubscribeHistory();

  // Seat Management का Live Sync
  unsubscribeSeats = customerRef.collection('seats')
    .onSnapshot(snapshot => {
      if (snapshot.empty) return;

      const remoteSeats = snapshot.docs.map(doc =>
        normalizeSeat(doc.data())
      );


      isApplyingFirebaseUpdate = true;
seats = remoteSeats;

      while (seats.length < DEFAULT_SEAT_COUNT) {
        seats.push(emptySeat(seats.length + 1));
      }

      seats.sort((a, b) => Number(a.seatNo) - Number(b.seatNo));

      localStorage.setItem('seats', JSON.stringify(seats));

      renderSeats();
      renderAlerts();
      refreshSearchResult();
      updateMonthlyDashboardStats();
isApplyingFirebaseUpdate = false;

    }, error => {
      console.error('Seat Live Sync Error:', error);
    });

  // Admission History का Live Sync
  unsubscribeHistory = customerRef.collection('admissionHistory')
    .onSnapshot(snapshot => {
      isApplyingFirebaseUpdate = true;
admissionHistory = snapshot.docs.map(doc => doc.data());


      localStorage.setItem(
        'admissionHistory',
        JSON.stringify(admissionHistory)
      );

      renderAdmissionHistory();
      updateMonthlyDashboardStats();
isApplyingFirebaseUpdate = false;

    }, error => {
      console.error('Admission History Live Sync Error:', error);
    });
}


function init() {
  createAdmissionHistoryUI();
  $('todayLabel').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  $('yearLabel').textContent = new Date().getFullYear();

  $('feeAlertsBtn').addEventListener('click', showNotifications);
  $('showFilledQuickBtn').addEventListener('click', () => { showPage('page-seat-management'); setFilter('filled'); });
  $('showEmptyQuickBtn').addEventListener('click', () => { showPage('page-seat-management'); setFilter('empty'); });
  $('markOverduesBtn').addEventListener('click', updateOverdueRemarks);
  $('backupBtn').addEventListener('click', backupData);
  $('restoreBtn').addEventListener('click', () => {
    if (typeof AndroidBridge !== 'undefined' && AndroidBridge.requestRestore) AndroidBridge.requestRestore();
    else $('restoreFileInput').click();
  });

  $('downloadPdfBtn').addEventListener('click', downloadPDF);
  $('overduePdfBtn').addEventListener('click', downloadOverduePDF);
  $('studentPhotoListPdfBtn').addEventListener('click', downloadStudentPhotoListPDF);
  $('downloadPhotoPdfBtn').addEventListener('click', downloadStudentPhotosPDF);

  $('searchBtn').addEventListener('click', searchSeats);
  $('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') searchSeats(); });
  $('searchType').addEventListener('change', () => {
    $('searchInput').placeholder = $('searchType').value === 'seatNo' ? 'Enter seat number' : 'Enter student name';
    $('searchInput').value = '';
  });
  $('clearSearchBtn').addEventListener('click', () => {
    $('searchResult').innerHTML = '';
    $('searchInput').value = '';
    $('clearSearchBtn').style.display = 'none';
  });

  $('showAllBtn').dataset.filter = 'all';
  $('showFilledBtn').dataset.filter = 'filled';
  $('showEmptyBtn').dataset.filter = 'empty';
  document.querySelectorAll('.view-btn').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.filter)));

  $('closeBoxBtn').addEventListener('click', () => $('alertsCard').style.display = 'none');
  $('closeAllBtn').addEventListener('click', () => { $('alertsList').innerHTML = '<div class="empty-alert">Alerts cleared from this view.</div>'; });
  $('scrollBtn').addEventListener('click', () => $('alertsList').scrollTo({ top: $('alertsList').scrollHeight, behavior: 'smooth' }));

  $('editMonths').addEventListener('change', updateDueDate);
  $('editAdmissionDate').addEventListener('change', updateDueDate);
  $('editMobile').addEventListener('input', updateContactLinks);
 $('editPhoto').addEventListener('change', e => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    alert('कृपया सही फोटो चुनें।');
    e.target.value = '';
    return;
  }

  const reader = new FileReader();

  reader.onload = ev => {
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxSize = 320;

      let width = img.width;
      let height = img.height;

      if (width > height && width > maxSize) {
        height = Math.round(height * maxSize / width);
        width = maxSize;
      } else if (height > maxSize) {
        width = Math.round(width * maxSize / height);
        height = maxSize;
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const compressedPhoto = canvas.toDataURL('image/jpeg', 0.5);

      $('photoPreview').src = compressedPhoto;
      $('photoPlaceholder').style.display = 'none';
    };

    img.onerror = () => alert('फोटो लोड नहीं हो सकी।');
    img.src = ev.target.result;
  };

  reader.readAsDataURL(file);
});
  $('removePhotoBtn').addEventListener('click', () => {
    $('photoPreview').src = '';
    $('photoPlaceholder').style.display = 'block';
    $('editPhoto').value = '';
  });
  

  $('menuToggle').addEventListener('click', () => $('sidebar').classList.toggle('open'));
  document.querySelectorAll('.nav-link[data-page]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    showPage(a.dataset.page);
  }));

  const restoreInput = document.createElement('input');
  restoreInput.type = 'file';
  restoreInput.accept = 'application/json,.json';
  restoreInput.id = 'restoreFileInput';
  restoreInput.hidden = true;
  restoreInput.addEventListener('change', restoreData);
  document.body.appendChild(restoreInput);

  renderSeats();
  renderAlerts();
  updateMonthlyDashboardStats();
  showPage('page-dashboard');
}


/* ---------------- SPLASH + LICENSE STARTUP ---------------- */

let wisdomSplashStarted = false;
let wisdomSplashFinished = false;
let wisdomAppInitialized = false;

function startApp() {

  const splash = $('splashScreen');
  const app = $('mainApp');
  const gate = $('licenseGate');

  // पहले Firebase Login और License की जाँच
  if (window.WisdomLicense && !window.WisdomLicense.authorized) {

    if (app) app.style.display = 'none';
    if (splash) splash.style.display = 'none';
    if (gate) gate.style.display = 'flex';

    return;
  }

  // नए ग्राहक को पहले अपनी Library Profile सेट करनी होगी
  if (window.WisdomBranding?.isNew) {

    if (app) app.style.display = 'none';
    if (splash) splash.style.display = 'none';
    if (gate) gate.style.display = 'none';

    showLibraryProfileSetup();
    return;
  }

  // Splash से पहले ग्राहक की Branding लागू करें
  applyLibraryBranding();

  if (gate) gate.style.display = 'none';
  if (app) app.style.display = 'none';

  // Splash Screen केवल एक बार शुरू होगी
  if (!wisdomSplashStarted) {

    wisdomSplashStarted = true;
    if (splash) splash.classList.remove('hide');

    if (splash) splash.style.display = 'flex';

    const sound = $('splashSound');

    if (sound) {
      sound.volume = 0.25;
      const play = sound.play();
      if (play && play.catch) play.catch(() => {});
    }

    setTimeout(() => {

      if (splash) {
        splash.classList.add('hide');

        setTimeout(() => {

          splash.style.display = 'none';

          wisdomSplashFinished = true;
          window.wisdomSplashFinished = true;

          startApp();

        }, 650);

      } else {

        wisdomSplashFinished = true;
        window.wisdomSplashFinished = true;

        startApp();
      }

    }, 2200);

    return;
  }

  if (!wisdomSplashFinished) return;

  // Splash के बाद Dashboard शुरू करें
  if (app) app.style.display = 'block';

  if (!wisdomAppInitialized) {

  wisdomAppInitialized = true;

  prepareFirebaseData()
    .then(() => {
     init();
startFirebaseRealtimeSync();
createDailyFirebaseBackup();
applyLibraryBranding();
    })
    .catch(error => {
      console.error('Firebase data loading error:', error);

      wisdomAppInitialized = false;
alert('Firebase Error Code: ' + (error.code || 'No Code') +
      '\nDetails: ' + (error.message || error));

      alert(
  'Firebase Error:\n' +
  (error.message || error.code || 'अज्ञात समस्या')
);
    });
}
}

window.startWisdomApp = startApp;

// पेज खुलने पर पहले Login Screen दिखाएँ, Splash नहीं
document.addEventListener('DOMContentLoaded', function () {

  const splash = $('splashScreen');
  const app = $('mainApp');
  const gate = $('licenseGate');

  if (splash) splash.style.display = 'none';
  if (app) app.style.display = 'none';
  if (gate) gate.style.display = 'flex';

});


/* ---------------- GLOBAL FUNCTIONS USED BY HTML / ANDROID ---------------- */

window.editSeat = editSeat;
window.closeModal = closeModal;
window.saveSeat = saveSeat;
window.deleteSeat = deleteSeat;
window.transferSeat = transferSeat;
window.openSMS = openSMS;
window.openWhatsApp = openWhatsApp;
window.restoreDataFromAndroid = restoreDataFromAndroid;
window.downloadPDF = downloadPDF;
window.downloadOverduePDF = downloadOverduePDF;
window.downloadStudentPhotoListPDF = downloadStudentPhotoListPDF;
window.downloadStudentPhotosPDF = downloadStudentPhotosPDF;
window.showNotifications = showNotifications;
window.updateOverdueRemarks = updateOverdueRemarks;
window.showPage = showPage;

/* ---------------- MONTHLY DASHBOARD STATS ---------------- */

function updateMonthlyDashboardStats() {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Count ALL admissions made this month, including students who have since left.
  const newAdmissions = admissionHistory.filter(record =>
    record &&
    typeof record.admissionDate === 'string' &&
    record.admissionDate.substring(0, 7) === currentMonth
  ).length;

  let monthlyRevenue = 0;
  try {
    const allPayments = JSON.parse(localStorage.getItem('payments') || '{}');
    Object.values(allPayments).forEach(studentPayments => {
      if (!Array.isArray(studentPayments)) return;
      studentPayments.forEach(payment => {
        if (payment && typeof payment.paymentDate === 'string' &&
            payment.paymentDate.substring(0, 7) === currentMonth) {
          monthlyRevenue += Number(payment.fees) || 0;
        }
      });
    });
  } catch (error) {
    console.error('Revenue calculation error:', error);
  }

  const admissionElement = $('newAdmissionsStat');
  const revenueElement = $('monthlyRevenueStat');
  if (admissionElement) admissionElement.textContent = newAdmissions;
  if (revenueElement) revenueElement.textContent = '₹' + monthlyRevenue.toLocaleString('en-IN');
}

document.addEventListener('DOMContentLoaded', updateMonthlyDashboardStats);
window.addEventListener('storage', event => {
  if (event.key === 'seats' || event.key === 'payments' || event.key === 'admissionHistory') {
    updateMonthlyDashboardStats();
  }
});
window.addEventListener('focus', updateMonthlyDashboardStats);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateMonthlyDashboardStats();
});
