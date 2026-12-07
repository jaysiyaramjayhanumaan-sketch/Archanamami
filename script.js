
/* =========================================
   WISDOM LIBRARY - ADVANCED DASHBOARD
   Preserves existing localStorage keys:
   seats and payments
========================================= */

'use strict';

const DEFAULT_SEAT_COUNT = 56;

let seats = loadSeats();
let editIndex = null;
let currentFilter = 'all';
let toastTimer = null;

const $ = id => document.getElementById(id);


/* =========================================
   SEAT STORAGE
========================================= */

function loadSeats(){
  try{
    const saved = JSON.parse(localStorage.getItem('seats') || 'null');

    if(Array.isArray(saved)){
      const normalized = saved.map((s,i)=>({
        seatNo:Number(s.seatNo)||i+1,
        name:s.name||'',
        mobile:s.mobile||'',
        admissionDate:s.admissionDate||'',
        months:s.months||'',
        dueDate:s.dueDate||'',
        fees:s.fees||'',
        photo:s.photo||'',
        outstanding:s.outstanding||'',
        remark:s.remark||''
      }));

      for(let i=normalized.length;i<DEFAULT_SEAT_COUNT;i++){
        normalized.push(emptySeat(i+1));
      }

      return normalized;
    }
  }catch(e){
    console.warn('Could not read saved seats',e);
  }

  return Array.from(
    {length:DEFAULT_SEAT_COUNT},
    (_,i)=>emptySeat(i+1)
  );
}

function emptySeat(seatNo){
  return {
    seatNo,
    name:'',
    mobile:'',
    admissionDate:'',
    months:'',
    dueDate:'',
    fees:'',
    photo:'',
    outstanding:'',
    remark:''
  };
}

function saveToStorage(){
  localStorage.setItem('seats',JSON.stringify(seats));
}

function escapeHTML(value){
  return String(value??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}


/* =========================================
   DATE FUNCTIONS
========================================= */

function localDateString(date=new Date()){
  const y=date.getFullYear();
  const m=String(date.getMonth()+1).padStart(2,'0');
  const d=String(date.getDate()).padStart(2,'0');

  return `${y}-${m}-${d}`;
}

function dateOnly(dateStr){
  if(!dateStr)return null;

  const [y,m,d]=dateStr.split('-').map(Number);

  if(!y||!m||!d)return null;

  return new Date(y,m-1,d);
}

function dayDifference(dueDate){
  const due=dateOnly(dueDate);

  if(!due)return null;

  const today=dateOnly(localDateString());

  return Math.round((due-today)/86400000);
}

function getStatus(dueDate){
  const diff=dayDifference(dueDate);

  if(diff===null){
    return {text:'',class:'',priority:3,diff:null};
  }

  if(diff<0){
    return {
      text:`Overdue ${Math.abs(diff)} days`,
      class:'overdue',
      priority:1,
      diff
    };
  }

  if(diff<=3){
    return {
      text:diff===0?'Due today':`Due in ${diff} day${diff===1?'':'s'}`,
      class:'due',
      priority:2,
      diff
    };
  }

  return {text:'',class:'',priority:3,diff};
}


/* =========================================
   DASHBOARD STATISTICS
========================================= */

function updateStats(){

  const filled=seats.filter(
    s=>s.name&&s.name.trim()
  ).length;

  const alerts=seats.filter(s=>{
    const st=getStatus(s.dueDate);

    return st.priority<3&&s.name&&s.name.trim();
  }).length;

  $('totalSeatsStat').textContent=seats.length;
  $('filledSeatsStat').textContent=filled;
  $('emptySeatsStat').textContent=seats.length-filled;
  $('feeAlertsStat').textContent=alerts;

  $('alertCount').textContent=
    `${alerts} alert${alerts===1?'':'s'}`;
}

function studentInitial(name){
  return (
    String(name||'').trim().charAt(0)||'S'
  ).toUpperCase();
}


/* =========================================
   SEAT RENDERING
========================================= */

function renderSeats(showEmptyOnly=false,filter=currentFilter){

  currentFilter=filter;

  const grid=$('seatGrid');

  if(!grid)return;

  grid.innerHTML='';

  grid.classList.toggle('grid-view',showEmptyOnly);
  grid.classList.toggle('show-all',!showEmptyOnly);

  const ordered=[...seats].sort((a,b)=>
    getStatus(a.dueDate).priority-getStatus(b.dueDate).priority ||
    a.seatNo-b.seatNo
  );

  ordered.forEach(seat=>{

    const isEmpty=!seat.name||!seat.name.trim();

    if(filter==='empty'&&!isEmpty)return;
    if(filter==='filled'&&isEmpty)return;

    const status=getStatus(seat.dueDate);

    const card=document.createElement('article');

    card.className=
      `seat-card ${isEmpty?'empty':'occupied'} ${status.class}`;

    card.setAttribute('role','button');
    card.setAttribute('tabindex','0');

    card.setAttribute(
      'aria-label',
      `Seat ${seat.seatNo}${isEmpty?', empty':`, ${seat.name}`}`
    );

    card.addEventListener('click',()=>{
      editSeatByNo(seat.seatNo);
    });

    card.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        editSeatByNo(seat.seatNo);
      }
    });

    const stateText=isEmpty
      ?'Available'
      :status.priority===1
        ?'Overdue'
        :status.priority===2
          ?'Due soon'
          :'Occupied';

    if(showEmptyOnly){

      card.innerHTML=`
        <div class="seat-card-head">
          <span class="seat-number">${seat.seatNo}</span>
        </div>
      `;

    }else if(isEmpty){

      card.innerHTML=`
        <div class="seat-card-head">
          <span class="seat-number">SEAT ${seat.seatNo}</span>
          <span class="seat-state empty">Available</span>
        </div>

        <div class="student-row">
          <div class="student-initial">＋</div>
          <div>
            <div class="student-name">Empty Seat</div>
            <div class="student-mobile">Tap to add student</div>
          </div>
        </div>

        <div class="seat-card-footer">
          <span class="remark-text">Ready for admission</span>
          <button class="mini-edit" type="button">Add Student</button>
        </div>
      `;

      card.querySelector('button').addEventListener('click',e=>{
        e.stopPropagation();
        editSeatByNo(seat.seatNo);
      });

    }else{

      const photo=seat.photo
        ?`<img class="student-photo" src="${escapeHTML(seat.photo)}" alt="Student photo" onerror="this.style.display='none'">`
        :`<div class="student-initial">${escapeHTML(studentInitial(seat.name))}</div>`;

      card.innerHTML=`
        <div class="seat-card-head">
          <span class="seat-number">SEAT ${seat.seatNo}</span>
          <span class="seat-state ${status.class}">${stateText}</span>
        </div>

        <div class="student-row">
          ${photo}
          <div>
            <div class="student-name">${escapeHTML(seat.name)}</div>
            <div class="student-mobile">${escapeHTML(seat.mobile||'No mobile number')}</div>
          </div>
        </div>

        <div class="student-details">

          <div class="detail-item">
            <small>Admission</small>
            <b>${escapeHTML(formatDate(seat.admissionDate)||'—')}</b>
          </div>

          <div class="detail-item">
            <small>Due date</small>
            <b>${escapeHTML(formatDate(seat.dueDate)||'—')}</b>
          </div>

          <div class="detail-item">
            <small>Months</small>
            <b>${escapeHTML(seat.months||'—')}</b>
          </div>

          <div class="detail-item">
            <small>Fees</small>
            <b>₹${escapeHTML(seat.fees||'0')}</b>
          </div>

          <div class="detail-item">
            <small>Outstanding</small>
            <b>₹${escapeHTML(seat.outstanding||'0')}</b>
          </div>

          <div class="detail-item">
            <small>Remark</small>
            <b>${escapeHTML(seat.remark||'—')}</b>
          </div>

        </div>

        <div class="seat-card-footer">
          <span class="remark-text">
            ${status.text?escapeHTML(status.text):'Student record'}
          </span>
          <button class="mini-edit" type="button">Edit</button>
        </div>
      `;

      card.querySelector('button').addEventListener('click',e=>{
        e.stopPropagation();
        editSeatByNo(seat.seatNo);
      });
    }

    grid.appendChild(card);
  });

  if(!grid.children.length){
    grid.innerHTML='<div class="empty-alert">No seats found in this view.</div>';
  }

  updateStats();
}


/* =========================================
   EDIT STUDENT
========================================= */

function editSeatByNo(seatNo){

  const index=seats.findIndex(
    s=>Number(s.seatNo)===Number(seatNo)
  );

  if(index>=0)editSeat(index);
}

function editSeat(index){

  editIndex=index;

  const seat=seats[index];

  if(!seat)return;

  [
    'Name',
    'Mobile',
    'AdmissionDate',
    'Months',
    'DueDate',
    'Fees',
    'Outstanding',
    'Remark'
  ].forEach(field=>{

    const key=field.charAt(0).toLowerCase()+field.slice(1);

    const el=$('edit'+field);

    if(el)el.value=seat[key]??'';
  });

  $('photoPreview').src=seat.photo||'';

  $('photoPlaceholder').style.display=
    seat.photo?'none':'block';

  $('editPhoto').value='';

  updateContactLinks();

  $('editModal').style.display='flex';

  document.body.style.overflow='hidden';
}

function closeModal(){

  $('editModal').style.display='none';

  document.body.style.overflow='';

  editIndex=null;
}

function updateDueDate(){

  const admission=$('editAdmissionDate').value;

  const months=parseInt($('editMonths').value,10);

  if(!admission||!Number.isFinite(months)||months<0)return;

  const d=dateOnly(admission);

  const originalDay=d.getDate();

  d.setDate(1);

  d.setMonth(d.getMonth()+months);

  const lastDay=new Date(
    d.getFullYear(),
    d.getMonth()+1,
    0
  ).getDate();

  d.setDate(Math.min(originalDay,lastDay));

  $('editDueDate').value=localDateString(d);

  if(dayDifference($('editDueDate').value)<0){
    $('editRemark').value='Overdue';
  }else if(($('editRemark').value||'').toLowerCase()==='overdue'){
    $('editRemark').value='';
  }
}


/* =========================================
   SAVE STUDENT
========================================= */

function saveSeat(){

  if(editIndex===null||!seats[editIndex])return;

  const seat=seats[editIndex];

  seat.name=$('editName').value.trim();
  seat.mobile=$('editMobile').value.trim();

  seat.admissionDate=$('editAdmissionDate').value;
  seat.months=$('editMonths').value;

  seat.dueDate=$('editDueDate').value;
  seat.fees=$('editFees').value;

  seat.outstanding=$('editOutstanding').value;
  seat.remark=$('editRemark').value.trim();

  seat.photo=$('photoPreview').getAttribute('src')||'';

  saveToStorage();

  closeModal();

  renderSeats(false,currentFilter);
  renderAlerts();

  updateMonthlyDashboardStats();

  showToast('Seat details saved successfully.');
}


/* =========================================
   DELETE STUDENT
========================================= */

function deleteSeat(){

  if(editIndex===null||!seats[editIndex])return;

  if(!confirm('Are you sure you want to delete this seat’s student data?'))return;

  const seatNo=seats[editIndex].seatNo;

  seats[editIndex]=emptySeat(seatNo);

  saveToStorage();

  closeModal();

  renderSeats(false,currentFilter);
  renderAlerts();

  $('searchResult').innerHTML='';
  $('searchInput').value='';
  $('clearSearchBtn').style.display='none';

  updateMonthlyDashboardStats();

  showToast('Seat data deleted.');
}


/* =========================================
   OVERDUE REMARKS
========================================= */

function updateOverdueRemarks(){

  seats.forEach(s=>{

    if(!s.dueDate)return;

    const diff=dayDifference(s.dueDate);

    if(diff<0){

      if(!s.remark||s.remark.toLowerCase()==='overdue'){
        s.remark='Overdue';
      }

    }else if((s.remark||'').toLowerCase()==='overdue'){

      s.remark='';
    }
  });

  saveToStorage();

  renderSeats(false,currentFilter);
  renderAlerts();

  showToast('Overdue remarks updated.');
}


/* =========================================
   UPDATED FEE ALERTS
   VIEW + WHATSAPP + SMS + CALL
========================================= */

function renderAlerts(){

  const list=$('alertsList');

  if(!list)return;

  list.innerHTML='';

  const alerts=seats
    .filter(s=>
      s.name &&
      s.name.trim() &&
      getStatus(s.dueDate).priority<3
    )
    .sort((a,b)=>
      getStatus(a.dueDate).priority-getStatus(b.dueDate).priority ||
      a.seatNo-b.seatNo
    );

  $('alertCount').textContent=
    `${alerts.length} alert${alerts.length===1?'':'s'}`;

  if(!alerts.length){

    list.innerHTML=
      '<div class="empty-alert">No fee alerts right now.</div>';

    updateStats();

    return;
  }

  alerts.forEach(s=>{

    const st=getStatus(s.dueDate);

    const row=document.createElement('div');

    row.className=
      `alert-item ${st.priority===1?'overdue-alert':'due-alert'}`;

    // Student information
    const studentInfo=document.createElement('span');

    studentInfo.className='alert-student-info';

    studentInfo.textContent=
      `${st.priority===1?'🚨':'⏳'} Seat ${s.seatNo} · ${s.name} · ${st.text}`;

    // Action buttons container
    const buttons=document.createElement('div');

    buttons.className='alert-action-buttons';

    // VIEW BUTTON
    const viewBtn=document.createElement('button');

    viewBtn.type='button';
    viewBtn.textContent='View';

    viewBtn.addEventListener('click',()=>{
      editSeatByNo(s.seatNo);
    });

    // WHATSAPP BUTTON
    const whatsappBtn=document.createElement('button');

    whatsappBtn.type='button';
    whatsappBtn.textContent='WhatsApp';
    whatsappBtn.className='whatsapp-alert-btn';

    // SMS BUTTON
    const smsBtn=document.createElement('button');

    smsBtn.type='button';
    smsBtn.textContent='SMS';
    smsBtn.className='sms-alert-btn';

    // CALL BUTTON
    const callBtn=document.createElement('a');

    callBtn.textContent='☎ Call';
    callBtn.className='call-alert-btn';

    callBtn.href=s.mobile
      ?`tel:${String(s.mobile).replace(/\D/g,'')}`
      :'tel:';

    // MOBILE NUMBER VALIDATION
    if(!s.mobile||!String(s.mobile).trim()){

      whatsappBtn.disabled=true;
      smsBtn.disabled=true;

      callBtn.style.opacity='0.4';
      callBtn.style.pointerEvents='none';

    }else{

      // WhatsApp action
      whatsappBtn.addEventListener('click',()=>{
        openWhatsApp(s.mobile,s.name,s.dueDate);
      });

      // SMS action
      smsBtn.addEventListener('click',()=>{
        openSMS(s.mobile,s.name,s.dueDate);
      });
    }

    buttons.append(
      viewBtn,
      whatsappBtn,
      smsBtn,
      callBtn
    );

    row.append(studentInfo,buttons);

    list.appendChild(row);
  });

  updateStats();
}


/* =========================================
   PAGE NAVIGATION
========================================= */

const PAGE_TITLES={

  'page-dashboard':'Dashboard',

  'page-seat-management':'Seat Management',

  'page-fee-alerts':'Fee Alerts',

  'page-reports':'Reports',

  'page-backup-storage':'Backup & Storage'
};

function showPage(pageId){

  if(!PAGE_TITLES[pageId]){
    pageId='page-dashboard';
  }

  document.querySelectorAll('.app-page').forEach(p=>{
    p.classList.toggle('active',p.id===pageId);
  });

  document.querySelectorAll('.nav-link[data-page]').forEach(a=>{
    a.classList.toggle('active',a.dataset.page===pageId);
  });

  const title=$('currentPageTitle');

  if(title){
    title.textContent=PAGE_TITLES[pageId];
  }

  if(pageId==='page-fee-alerts'){

    $('alertsCard').style.display='block';

    renderAlerts();
  }

  $('sidebar').classList.remove('open');

  window.scrollTo({
    top:0,
    behavior:'smooth'
  });
}

function showNotifications(){

  showPage('page-fee-alerts');

  $('alertsCard').style.display='block';

  renderAlerts();
}


/* =========================================
   DATE FORMAT
========================================= */

function formatDate(dateStr){

  const d=dateOnly(dateStr);

  if(!d)return '';

  return `${String(d.getDate()).padStart(2,'0')}-${d.toLocaleString('en-IN',{month:'short'})}-${String(d.getFullYear()).slice(-2)}`;
}


/* =========================================
   TOAST MESSAGE
========================================= */

function showToast(message){

  const el=$('toast');

  el.textContent=message;

  el.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer=setTimeout(()=>{
    el.classList.remove('show');
  },2600);
}


/* =========================================
   CALL / SMS / WHATSAPP
========================================= */

function updateContactLinks(){

  const number=($('editMobile')?.value||'').replace(/\D/g,'');

  $('callBtn').href=number?`tel:${number}`:'tel:';
}

function cleanPhone(number){

  let n=String(number||'').replace(/\D/g,'');

  if(n.length===10)n='91'+n;

  return n;
}


/* =========================================
   SMS REMINDER
========================================= */

function openSMS(number,name,dueDateStr){

  if(!/Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent)){

    alert('SMS feature is only available on mobile devices.');

    return;
  }

  const clean=cleanPhone(number);

  const due=dateOnly(dueDateStr);

  if(!due){

    alert('Please enter a valid due date.');

    return;
  }

  const days=-dayDifference(dueDateStr);

  const date=formatDate(dueDateStr);

  let message;

  if(days>11){

    message=`Fees Reminder — Wisdom Library

प्रिय ${name}, आपकी लाइब्रेरी फीस ${date} से बकाया है (${days} दिन)। यदि भुगतान कर दिया है तो कृपया screenshot भेजें। अन्यथा बताएं कि किस तारीख को फीस जमा करेंगे।

Call/WhatsApp: +91-9425373085
Team Wisdom Library`;

  }else if(days>5){

    message=`Wisdom Library — Fee Reminder

Hi ${name}, आपकी फीस ${date} से लंबित है (${days} दिन)। यदि payment कर दिया है तो इस संदेश को नज़रअंदाज़ करें। किसी परेशानी की स्थिति में हमें बताएं।

Call: +91-9425373085
Team Wisdom Library`;

  }else{

    message=`Wisdom Library — Gentle Fee Reminder

Hello ${name}, आपकी लाइब्रेरी फीस ${date} को due थी (${days} दिन पहले)। कृपया बता दें कि payment कब तक कर पाएंगे। धन्यवाद।

Call: +91-9425373085
Team Wisdom Library`;
  }

  const url=/iPhone|iPad|iPod/.test(navigator.userAgent)
    ?`sms:${clean}&body=${encodeURIComponent(message)}`
    :`sms:${clean}?body=${encodeURIComponent(message)}`;

  window.location.href=url;
}


/* =========================================
   WHATSAPP REMINDER
========================================= */

function openWhatsApp(number,name,dueDateStr){

  const clean=cleanPhone(number);

  const due=dateOnly(dueDateStr);

  if(!due){

    alert('Invalid due date provided.');

    return;
  }

  const days=-dayDifference(dueDateStr);

  const date=formatDate(dueDateStr);

  let message;

  if(days>11){

    message=`📢 *Fees Reminder — Wisdom Library*

प्रिय ${name},

आपकी लाइब्रेरी फीस *${date}* से बकाया है — यानी *${days} दिन* हो चुके हैं। यदि payment कर दी है तो कृपया screenshot भेजें। यदि नहीं, तो बताएं कि किस तारीख को fees जमा करेंगे।

☎️ *Call/WhatsApp:* +91-9425373085

*Team Wisdom Library* 📚`;

  }else if(days>5){

    message=`📚 *Wisdom Library — Fee Reminder*

Hi ${name} 👋

आपकी लाइब्रेरी फीस *${date}* से लंबित है (*${days} दिन*)। यदि payment कर दिया है तो कृपया इस संदेश को नज़रअंदाज़ करें। किसी परेशानी की स्थिति में हमें बताएं।

☎️ +91-9425373085
*Team Wisdom Library*`;

  }else{

    message=`🔔 *Wisdom Library — Gentle Reminder*

Hello ${name}, आपकी लाइब्रेरी फीस *${date}* को due थी (*${days} दिन पहले*)। कृपया बता दें कि payment कब तक कर पाएंगे। धन्यवाद 🙏

☎️ +91-9425373085
*Team Wisdom Library*`;
  }

  window.open(
    `https://wa.me/${clean}?text=${encodeURIComponent(message)}`,
    '_blank'
  );
}


/* =========================================
   STUDENT SEARCH
========================================= */

function searchSeats(){

  const type=$('searchType').value;

  const raw=$('searchInput').value.trim();

  const result=$('searchResult');

  result.innerHTML='';

  if(!raw){

    result.innerHTML=
      '<div class="empty-alert">Please enter a search term.</div>';

    return;
  }

  const found=seats.find(s=>
    type==='name'
      ?(s.name||'').trim().toLowerCase()===raw.toLowerCase()
      :Number(s.seatNo)===Number(raw)
  );

  if(!found){

    result.innerHTML=
      '<div class="empty-alert">No matching seat found.</div>';

    return;
  }

  const status=getStatus(found.dueDate);

  const box=document.createElement('div');

  box.className='seat-card';

  box.style.maxWidth='440px';

  box.innerHTML=`

    <div class="seat-card-head">

      <span class="seat-number">SEAT ${found.seatNo}</span>

      <span class="seat-state ${status.class}">
        ${status.text||'Occupied'}
      </span>

    </div>

    <div class="student-row">

      <div class="student-initial">
        ${escapeHTML(studentInitial(found.name))}
      </div>

      <div>

        <div class="student-name">
          ${escapeHTML(found.name)}
        </div>

        <div class="student-mobile">
          ${escapeHTML(found.mobile)}
        </div>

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
        <b>₹${escapeHTML(found.fees||'0')}</b>
      </div>

      <div class="detail-item">
        <small>Outstanding</small>
        <b>₹${escapeHTML(found.outstanding||'0')}</b>
      </div>

    </div>
  `;

  const btn=document.createElement('button');

  btn.className='mini-edit';

  btn.textContent='Edit Student';

  btn.style.marginTop='12px';

  btn.addEventListener('click',()=>{
    editSeatByNo(found.seatNo);
  });

  box.appendChild(btn);

  result.appendChild(box);

  $('clearSearchBtn').style.display='inline-flex';
}


/* =========================================
   BACKUP DATA
========================================= */

async function backupData(){

  const dataStr=JSON.stringify(
    seats.slice(0,DEFAULT_SEAT_COUNT)
  );

  if(
    typeof AndroidBridge!=='undefined' &&
    AndroidBridge.backup
  ){

    AndroidBridge.backup(dataStr);

    return;
  }

  if('showSaveFilePicker'in window){

    try{

      const handle=await window.showSaveFilePicker({

        suggestedName:'seat-backup.json',

        types:[{
          description:'JSON Files',
          accept:{
            'application/json':['.json']
          }
        }]
      });

      const writable=await handle.createWritable();

      await writable.write(dataStr);

      await writable.close();

      showToast('Backup saved.');

      return;

    }catch(e){

      if(e.name==='AbortError')return;
    }
  }

  const blob=new Blob(
    [dataStr],
    {type:'application/json'}
  );

  downloadFile(blob,'seat-backup.json');

  showToast('Backup download started.');
}


/* =========================================
   DOWNLOAD FILE
========================================= */

function downloadFile(blob,filename){

  const url=URL.createObjectURL(blob);

  const a=document.createElement('a');

  a.href=url;

  a.download=filename;

  document.body.appendChild(a);

  a.click();

  a.remove();

  setTimeout(()=>{
    URL.revokeObjectURL(url);
  },1500);
}


/* =========================================
   RESTORE DATA
========================================= */

function restoreData(event){

  const file=event.target.files?.[0];

  if(!file)return;

  const reader=new FileReader();

  reader.onload=e=>{

    try{

      const data=JSON.parse(e.target.result);

      if(!Array.isArray(data)){
        throw new Error('Invalid backup format');
      }

      const imported=data.slice(0,DEFAULT_SEAT_COUNT).map((s,i)=>({

        ...emptySeat(Number(s.seatNo)||i+1),

        ...s,

        seatNo:Number(s.seatNo)||i+1

      }));

      while(imported.length<DEFAULT_SEAT_COUNT){

        imported.push(emptySeat(imported.length+1));
      }

      seats=imported;

      saveToStorage();

      renderSeats();
      renderAlerts();

      showToast('Data restored successfully.');

    }catch(err){

      alert('Invalid backup file.');

    }finally{

      event.target.value='';
    }
  };

  reader.readAsText(file);
}

function restoreDataFromAndroid(jsonStr){

  try{

    const data=JSON.parse(jsonStr);

    if(!Array.isArray(data)){
      throw new Error('Invalid backup format');
    }

    seats=data.slice(0,DEFAULT_SEAT_COUNT).map((s,i)=>({

      ...emptySeat(i+1),

      ...s

    }));

    while(seats.length<DEFAULT_SEAT_COUNT){

      seats.push(emptySeat(seats.length+1));
    }

    saveToStorage();

    renderSeats();
    renderAlerts();

    alert('Data restored successfully from Android!');

  }catch(e){

    alert('Failed to restore data: '+e.message);
  }
}


/* =========================================
   PDF FUNCTIONS
========================================= */

function getPdf(){

  if(!window.jspdf?.jsPDF){

    alert('PDF library could not load. Please check your internet connection.');

    return null;
  }

  return new window.jspdf.jsPDF({
    orientation:'landscape',
    unit:'mm',
    format:'a4'
  });
}

function exportPdf(doc,filename){

  if(
    typeof AndroidBridge!=='undefined' &&
    AndroidBridge.savePdfFromBase64
  ){

    AndroidBridge.savePdfFromBase64(
      doc.output('datauristring')
    );

  }else if(
    typeof AndroidBridge!=='undefined' &&
    AndroidBridge.saveBase64File
  ){

    const reader=new FileReader();

    reader.onload=()=>{
      AndroidBridge.saveBase64File(reader.result,filename);
    };

    reader.readAsDataURL(doc.output('blob'));

  }else{

    downloadFile(doc.output('blob'),filename);
  }
}

function pdfFooter(doc,data){

  const w=doc.internal.pageSize.getWidth();

  const h=doc.internal.pageSize.getHeight();

  doc.setFontSize(9);

  doc.setTextColor(100);

  doc.text(
    `Wisdom Library  •  Page ${data.pageNumber}`,
    w/2,
    h-5,
    {align:'center'}
  );
}


/* =========================================
   SEAT REPORT PDF
========================================= */

function downloadPDF(){

  const doc=getPdf();

  if(!doc)return;

  const sorted=[...seats].sort(
    (a,b)=>a.seatNo-b.seatNo
  );

  doc.setFont('helvetica','bold');

  doc.setFontSize(18);

  doc.setTextColor(25,48,85);

  doc.text(
    'Wisdom Library - Seat Report',
    doc.internal.pageSize.getWidth()/2,
    15,
    {align:'center'}
  );

  const rows=sorted.map(s=>[

    s.seatNo,
    s.name||'',
    s.mobile||'',
    formatDate(s.admissionDate),
    s.months||'',
    formatDate(s.dueDate),
    s.fees||'',
    s.outstanding||'',
    s.remark||''

  ]);

  doc.autoTable({

    startY:23,

    head:[[
      'Seat',
      'Name',
      'Mobile',
      'Admission',
      'Months',
      'Due Date',
      'Fees',
      'Outstanding',
      'Remark'
    ]],

    body:rows,

    theme:'grid',

    styles:{
      fontSize:8,
      halign:'center'
    },

    headStyles:{
      fillColor:[24,92,160],
      textColor:255
    },

    alternateRowStyles:{
      fillColor:[242,246,252]
    },

    columnStyles:{
      1:{halign:'left'}
    },

    didParseCell:d=>{

      if(
        d.section==='body' &&
        (d.column.index===7||d.column.index===8)
      ){

        d.cell.styles.textColor=[210,45,65];
      }
    },

    didDrawPage:d=>pdfFooter(doc,d)

  });

  const filled=seats.filter(
    s=>s.name&&s.name.trim()
  );

  const fees=filled.reduce(
    (a,s)=>a+(Number(s.fees)||0),
    0
  );

  const outstanding=filled.reduce(
    (a,s)=>a+(Number(s.outstanding)||0),
    0
  );

  doc.autoTable({

    startY:doc.lastAutoTable.finalY+8,

    body:[[

      'Filled Seats',
      filled.length,
      'Total Fees',
      `Rs. ${fees}`,
      'Outstanding',
      `Rs. ${outstanding}`

    ]],

    theme:'plain',

    styles:{
      fontSize:10,
      fontStyle:'bold',
      halign:'center'
    }

  });

  exportPdf(doc,'wisdom-library-seat-report.pdf');
}


/* =========================================
   OVERDUE REPORT PDF
========================================= */

function downloadOverduePDF(){

  const doc=getPdf();

  if(!doc)return;

  const overdue=seats.filter(s=>
    s.name &&
    s.name.trim() &&
    s.dueDate &&
    dayDifference(s.dueDate)<0
  ).sort((a,b)=>
    dayDifference(a.dueDate)-dayDifference(b.dueDate)
  );

  if(!overdue.length){

    alert('No overdue students found!');

    return;
  }

  doc.setFont('helvetica','bold');

  doc.setFontSize(18);

  doc.setTextColor(180,35,55);

  doc.text(
    'Wisdom Library - Overdue Students Report',
    doc.internal.pageSize.getWidth()/2,
    15,
    {align:'center'}
  );

  const rows=overdue.map(s=>[

    s.seatNo,
    s.name,
    s.mobile||'',
    formatDate(s.dueDate),
    `${Math.abs(dayDifference(s.dueDate))} days`

  ]);

  doc.autoTable({

    startY:24,

    head:[[
      'Seat',
      'Name',
      'Mobile',
      'Due Date',
      'Overdue Days'
    ]],

    body:rows,

    theme:'grid',

    styles:{
      fontSize:9,
      halign:'center'
    },

    headStyles:{
      fillColor:[190,35,55],
      textColor:255
    },

    didParseCell:d=>{

      if(
        d.section==='body' &&
        d.column.index===4
      ){

        d.cell.styles.textColor=[210,25,45];
      }
    },

    didDrawPage:d=>pdfFooter(doc,d)

  });

  doc.autoTable({

    startY:doc.lastAutoTable.finalY+8,

    body:[[
      'Total Overdue Students',
      overdue.length
    ]],

    theme:'plain',

    styles:{
      fontSize:11,
      fontStyle:'bold',
      halign:'right'
    }

  });

  exportPdf(doc,'wisdom-library-overdue-report.pdf');
}


/* =========================================
   STUDENT PHOTO CONVERSION
========================================= */

function photoToJpeg(dataUrl){

  return new Promise(resolve=>{

    if(!dataUrl){

      resolve('');

      return;
    }

    const img=new Image();

    img.onload=()=>{

      try{

        const canvas=document.createElement('canvas');

        const max=700;

        const scale=Math.min(
          1,
          max/Math.max(img.width,img.height)
        );

        canvas.width=Math.max(
          1,
          Math.round(img.width*scale)
        );

        canvas.height=Math.max(
          1,
          Math.round(img.height*scale)
        );

        const ctx=canvas.getContext('2d');

        ctx.fillStyle='#ffffff';

        ctx.fillRect(
          0,
          0,
          canvas.width,
          canvas.height
        );

        ctx.drawImage(
          img,
          0,
          0,
          canvas.width,
          canvas.height
        );

        resolve(
          canvas.toDataURL('image/jpeg',0.82)
        );

      }catch(e){

        resolve('');
      }
    };

    img.onerror=()=>resolve('');

    img.src=dataUrl;
  });
}


/* =========================================
   STUDENT PHOTO LIST PDF
========================================= */

async function downloadStudentPhotoListPDF(){

  const students=seats.filter(
    s=>s.name&&s.name.trim()
  ).sort((a,b)=>a.seatNo-b.seatNo);

  if(!students.length){

    alert('No student records found.');

    return;
  }

  const doc=getPdf();

  if(!doc)return;

  const photos=await Promise.all(
    students.map(s=>photoToJpeg(s.photo))
  );

  doc.setFont('helvetica','bold');

  doc.setFontSize(17);

  doc.setTextColor(25,48,85);

  doc.text(
    'Wisdom Library - Student Photo List',
    doc.internal.pageSize.getWidth()/2,
    14,
    {align:'center'}
  );

  const body=students.map(s=>[

    '',
    s.seatNo,
    s.name,
    s.mobile||'',
    formatDate(s.admissionDate),
    formatDate(s.dueDate)

  ]);

  doc.autoTable({

    startY:21,

    head:[[

      'Photo',
      'Seat',
      'Student Name',
      'Mobile',
      'Admission Date',
      'Due Date'

    ]],

    body,

    theme:'grid',

    styles:{
      fontSize:8,
      minCellHeight:22,
      cellPadding:2,
      halign:'center',
      valign:'middle'
    },

    headStyles:{
      fillColor:[24,92,160],
      textColor:255
    },

    columnStyles:{
      0:{cellWidth:22},
      2:{halign:'left'}
    },

    didDrawCell:data=>{

      if(
        data.section==='body' &&
        data.column.index===0
      ){

        const photo=photos[data.row.index];

        if(photo){

          try{

            doc.addImage(
              photo,
              'JPEG',
              data.cell.x+2,
              data.cell.y+2,
              18,
              18
            );

          }catch(e){}
        }
      }
    },

    didDrawPage:d=>pdfFooter(doc,d)

  });

  exportPdf(
    doc,
    'wisdom-library-student-photo-list.pdf'
  );
}


/* =========================================
   DOWNLOAD STUDENT PHOTOS PDF
========================================= */

async function downloadStudentPhotosPDF(){

  const students=seats.filter(
    s=>s.name&&s.name.trim()&&s.photo
  ).sort((a,b)=>a.seatNo-b.seatNo);

  if(!students.length){

    alert('No student photos found. Please add student photos first.');

    return;
  }

  const doc=getPdf();

  if(!doc)return;

  const photos=await Promise.all(
    students.map(s=>photoToJpeg(s.photo))
  );

  const usable=students.map((s,i)=>({

    student:s,
    photo:photos[i]

  })).filter(x=>x.photo);

  if(!usable.length){

    alert('Student photos could not be read. Please check the saved photos.');

    return;
  }

  const pageW=doc.internal.pageSize.getWidth();

  const pageH=doc.internal.pageSize.getHeight();

  usable.forEach((item,i)=>{

    if(i)doc.addPage();

    const s=item.student;

    doc.setFont('helvetica','bold');

    doc.setFontSize(18);

    doc.setTextColor(25,48,85);

    doc.text(
      'Wisdom Library - Student Photo',
      pageW/2,
      20,
      {align:'center'}
    );

    doc.addImage(
      item.photo,
      'JPEG',
      (pageW-90)/2,
      35,
      90,
      90,
      '',
      'FAST'
    );

    doc.setFontSize(13);

    doc.setTextColor(30,40,60);

    doc.text(
      `Name: ${s.name}`,
      pageW/2,
      140,
      {
        align:'center',
        maxWidth:pageW-30
      }
    );

    doc.setFont('helvetica','normal');

    doc.setFontSize(11);

    doc.text(
      `Seat No: ${s.seatNo}`,
      pageW/2,
      150,
      {align:'center'}
    );

    if(s.mobile){

      doc.text(
        `Mobile: ${s.mobile}`,
        pageW/2,
        159,
        {align:'center'}
      );
    }

    doc.setFontSize(9);

    doc.setTextColor(110);

    doc.text(
      `Wisdom Library  •  Page ${i+1} of ${usable.length}`,
      pageW/2,
      pageH-8,
      {align:'center'}
    );

  });

  exportPdf(
    doc,
    'wisdom-library-student-photos.pdf'
  );
}


/* =========================================
   FILTERS
========================================= */

function setFilter(filter){

  currentFilter=filter;

  document.querySelectorAll('.view-btn').forEach(b=>{

    b.classList.toggle(
      'active',
      b.dataset.filter===filter
    );

  });

  renderSeats(filter!=='all',filter);
}


/* =========================================
   MONTHLY DASHBOARD STATISTICS
========================================= */

function updateMonthlyDashboardStats(){

  const now=new Date();

  const currentMonth=
    now.getFullYear()+'-'+
    String(now.getMonth()+1).padStart(2,'0');

  // NEW ADMISSIONS

  let newAdmissions=0;

  try{

    const savedSeats=JSON.parse(
      localStorage.getItem('seats')||'[]'
    );

    if(Array.isArray(savedSeats)){

      newAdmissions=savedSeats.filter(seat=>{

        return (
          seat &&
          seat.name &&
          typeof seat.admissionDate==='string' &&
          seat.admissionDate.substring(0,7)===currentMonth
        );

      }).length;
    }

  }catch(error){

    console.error('Admission data error:',error);
  }


  // MONTHLY REVENUE

  let monthlyRevenue=0;

  try{

    const allPayments=JSON.parse(
      localStorage.getItem('payments')||'{}'
    );

    Object.values(allPayments).forEach(studentPayments=>{

      if(!Array.isArray(studentPayments))return;

      studentPayments.forEach(payment=>{

        if(
          payment &&
          typeof payment.paymentDate==='string' &&
          payment.paymentDate.substring(0,7)===currentMonth
        ){

          monthlyRevenue+=Number(payment.fees)||0;
        }

      });

    });

  }catch(error){

    console.error('Payment data error:',error);
  }


  // UPDATE DASHBOARD CARDS

  const admissionElement=$('newAdmissionsStat');

  const revenueElement=$('monthlyRevenueStat');

  if(admissionElement){

    admissionElement.textContent=newAdmissions;
  }

  if(revenueElement){

    revenueElement.textContent=
      '₹'+monthlyRevenue.toLocaleString('en-IN');
  }
}


/* =========================================
   MAIN INITIALIZATION
========================================= */

function init(){

  $('todayLabel').textContent=
    new Date().toLocaleDateString('en-IN',{
      weekday:'short',
      day:'2-digit',
      month:'short',
      year:'numeric'
    });

  $('yearLabel').textContent=new Date().getFullYear();


  // FEE ALERTS

  $('feeAlertsBtn').addEventListener(
    'click',
    showNotifications
  );


  // QUICK FILLED SEATS

  $('showFilledQuickBtn').addEventListener('click',()=>{

    showPage('page-seat-management');

    setFilter('filled');

  });


  // QUICK EMPTY SEATS

  $('showEmptyQuickBtn').addEventListener('click',()=>{

    showPage('page-seat-management');

    setFilter('empty');

  });


  // MARK OVERDUES

  $('markOverduesBtn').addEventListener(
    'click',
    updateOverdueRemarks
  );


  // BACKUP

  $('backupBtn').addEventListener(
    'click',
    backupData
  );


  // RESTORE

  $('restoreBtn').addEventListener('click',()=>{

    if(
      typeof AndroidBridge!=='undefined' &&
      AndroidBridge.requestRestore
    ){

      AndroidBridge.requestRestore();

    }else{

      $('restoreFileInput').click();
    }

  });


  // PDF BUTTONS

  $('downloadPdfBtn').addEventListener(
    'click',
    downloadPDF
  );

  $('overduePdfBtn').addEventListener(
    'click',
    downloadOverduePDF
  );

  $('studentPhotoListPdfBtn').addEventListener(
    'click',
    downloadStudentPhotoListPDF
  );

  $('downloadPhotoPdfBtn').addEventListener(
    'click',
    downloadStudentPhotosPDF
  );


  // SEARCH

  $('searchBtn').addEventListener(
    'click',
    searchSeats
  );

  $('searchInput').addEventListener('keydown',e=>{

    if(e.key==='Enter')searchSeats();

  });


  $('searchType').addEventListener('change',()=>{

    $('searchInput').placeholder=
      $('searchType').value==='seatNo'
        ?'Enter seat number'
        :'Enter student name';

    $('searchInput').value='';

  });


  // CLEAR SEARCH

  $('clearSearchBtn').addEventListener('click',()=>{

    $('searchResult').innerHTML='';

    $('searchInput').value='';

    $('clearSearchBtn').style.display='none';

  });


  // FILTER BUTTONS

  $('showAllBtn').dataset.filter='all';

  $('showFilledBtn').dataset.filter='filled';

  $('showEmptyBtn').dataset.filter='empty';

  document.querySelectorAll('.view-btn').forEach(b=>{

    b.addEventListener('click',()=>{

      setFilter(b.dataset.filter);

    });

  });


  // ALERT CONTROLS

  $('closeBoxBtn').addEventListener('click',()=>{

    $('alertsCard').style.display='none';

  });

  $('closeAllBtn').addEventListener('click',()=>{

    $('alertsList').innerHTML=
      '<div class="empty-alert">Alerts cleared from this view.</div>';

  });

  $('scrollBtn').addEventListener('click',()=>{

    $('alertsList').scrollTo({
      top:$('alertsList').scrollHeight,
      behavior:'smooth'
    });

  });


  // DUE DATE

  $('editMonths').addEventListener(
    'change',
    updateDueDate
  );

  $('editAdmissionDate').addEventListener(
    'change',
    updateDueDate
  );


  // MOBILE NUMBER

  $('editMobile').addEventListener(
    'input',
    updateContactLinks
  );


  // PHOTO UPLOAD

  $('editPhoto').addEventListener('change',e=>{

    const file=e.target.files?.[0];

    if(!file)return;

    const reader=new FileReader();

    reader.onload=ev=>{

      $('photoPreview').src=ev.target.result;

      $('photoPlaceholder').style.display='none';

    };

    reader.readAsDataURL(file);

  });


  // REMOVE PHOTO

  $('removePhotoBtn').addEventListener('click',()=>{

    $('photoPreview').src='';

    $('photoPlaceholder').style.display='block';

    $('editPhoto').value='';

  });


  // DUE DATE REMARK

  $('editDueDate').addEventListener('change',()=>{

    const diff=dayDifference($('editDueDate').value);

    if(diff!==null&&diff<0){

      $('editRemark').value='Overdue';

    }else if(
      ($('editRemark').value||'').toLowerCase()==='overdue'
    ){

      $('editRemark').value='';
    }

  });


  // MOBILE MENU

  $('menuToggle').addEventListener('click',()=>{

    $('sidebar').classList.toggle('open');

  });


  // NAVIGATION

  document.querySelectorAll('.nav-link[data-page]').forEach(a=>{

    a.addEventListener('click',e=>{

      e.preventDefault();

      showPage(a.dataset.page);

    });

  });


  // RESTORE FILE INPUT

  const restoreInput=document.createElement('input');

  restoreInput.type='file';

  restoreInput.accept='application/json,.json';

  restoreInput.id='restoreFileInput';

  restoreInput.hidden=true;

  restoreInput.addEventListener(
    'change',
    restoreData
  );

  document.body.appendChild(restoreInput);


  // INITIAL RENDER

  renderSeats();

  renderAlerts();

  updateMonthlyDashboardStats();

  showPage('page-dashboard');
}


/* =========================================
   SPLASH SCREEN
========================================= */

function startApp(){

  const splash=$('splashScreen');

  const app=$('mainApp');

  const finish=()=>{

    splash.classList.add('hide');

    setTimeout(()=>{

      splash.style.display='none';

      app.style.display='block';

      init();

    },650);

  };


  const sound=$('splashSound');

  if(sound){

    sound.volume=.25;

    const play=sound.play();

    if(play&&play.catch){
      play.catch(()=>{});
    }
  }

  setTimeout(finish,2200);
}


/* =========================================
   EVENT LISTENERS
========================================= */

document.addEventListener(
  'DOMContentLoaded',
  startApp
);


// Update monthly statistics when storage changes

window.addEventListener('storage',event=>{

  if(event.key==='seats'||event.key==='payments'){

    updateMonthlyDashboardStats();
  }

});


// Update when returning to the app

window.addEventListener('focus',()=>{

  updateMonthlyDashboardStats();

});

document.addEventListener('visibilitychange',()=>{

  if(!document.hidden){

    updateMonthlyDashboardStats();
  }

});


/* =========================================
   GLOBAL FUNCTIONS
========================================= */

window.editSeat=editSeat;

window.closeModal=closeModal;

window.saveSeat=saveSeat;

window.deleteSeat=deleteSeat;

window.openSMS=openSMS;

window.openWhatsApp=openWhatsApp;

window.restoreDataFromAndroid=restoreDataFromAndroid;

window.downloadPDF=downloadPDF;

window.downloadOverduePDF=downloadOverduePDF;

window.downloadStudentPhotoListPDF=downloadStudentPhotoListPDF;

window.downloadStudentPhotosPDF=downloadStudentPhotosPDF;

window.showNotifications=showNotifications;

window.updateOverdueRemarks=updateOverdueRemarks;

window.showPage=showPage;

window.updateMonthlyDashboardStats=updateMonthlyDashboardStats;
