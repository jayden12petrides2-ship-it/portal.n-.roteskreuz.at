const firebaseConfig = {
  apiKey: "AIzaSyBFfcTy-3HNR8dFqrj1uVoKH7iTZsUtlGA",
  authDomain: "rk-portalneu.firebaseapp.com",
  projectId: "rk-portalneu",
  storageBucket: "rk-portalneu.firebasestorage.app",
  messagingSenderId: "773803648808",
  appId: "1:773803648808:web:686f4029c9be73ecee121d"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

let users=[], requests=[], schedule=[], learnings=[], absences=[], educations=[], announcements=[], meetings=[];
let currentUser = null;

function setupRealtimeListener(collectionName, callback) {
    db.collection(collectionName).onSnapshot((snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        callback(data);
        renderAll();
    });
}

setupRealtimeListener("users", (d) => { users = d; });
setupRealtimeListener("requests", (d) => { requests = d; });
setupRealtimeListener("schedule", (d) => { schedule = d; });
setupRealtimeListener("learnings", (d) => { learnings = d; });
setupRealtimeListener("absences", (d) => { absences = d; });
setupRealtimeListener("educations", (d) => { educations = d; });
setupRealtimeListener("announcements", (d) => { announcements = d; });
setupRealtimeListener("meetings", (d) => { meetings = d; });

function login() {
    const n = document.getElementById('user-name').value, p = document.getElementById('user-pass').value;
    const u = users.find(x => x.name === n && x.pass === p);
    if (u) {
        currentUser = u;
        document.getElementById('auth-wrapper').style.display = 'none';
        document.getElementById('main-content').style.display = 'block';
        document.getElementById('side-user-name').innerText = u.name;
        if(u.role === 'admin') {
            document.getElementById('admin-link').style.display = 'block';
            document.getElementById('admin-learn-controls').style.display = 'block';
            document.getElementById('admin-edu-controls').style.display = 'block';
            document.getElementById('admin-ann-controls').style.display = 'block';
            document.getElementById('admin-meet-controls').style.display = 'block';
        }
        renderAll();
    } else alert("Login fehlgeschlagen!");
}

function renderAll() {
    if(!currentUser) return;
    const sortedUsers = [...users].sort((a,b) => (a.sort || 0) - (b.sort || 0));

    // Mitarbeiter & Schedule
    document.getElementById('member-display-list').innerHTML = sortedUsers.map(u => `<tr><td>${u.dnr}</td><td>${u.name}</td><td>${u.role}</td></tr>`).join('');
    document.getElementById('full-schedule').innerHTML = schedule.map(s => `<tr><td>${s.date}</td><td>${s.dnr}</td><td>${s.name}</td><td>${s.time}</td><td><button onclick="deleteDoc('schedule','${s.id}')">X</button></td></tr>`).join('');

    // E-Learning & Simple Cards
    document.getElementById('elearning-list').innerHTML = learnings.map((l) => `<div class="card"><strong>${l.title}</strong><br><a href="${l.link}" target="_blank">Kurs öffnen</a>${currentUser.role === 'admin' ? `<br><button onclick="deleteDoc('learnings','${l.id}')">Löschen</button>` : ''}</div>`).join('');
    const rS = (list, elementId, coll) => {
        document.getElementById(elementId).innerHTML = list.map(item => `<div class="card"><strong>${item.title}</strong><br><small>${item.date}</small>${currentUser.role === 'admin' ? `<br><button onclick="deleteDoc('${coll}','${item.id}')">Löschen</button>` : ''}</div>`).join('');
    };
    rS(educations, 'edu-list', 'educations');
    rS(announcements, 'announcement-list', 'announcements');
    rS(meetings, 'meeting-list', 'meetings');

    // ABMELDUNG (EXAKT WIE IM ORIGINAL)
    let visAbs = (currentUser.role === 'admin') ? absences : absences.filter(a => a.name === currentUser.name);
    document.getElementById('my-absences').innerHTML = visAbs.map((a) => `
        <div class="absence-card">
            <strong>Name:</strong> ${a.name}<br><strong>Datum:</strong> ${a.period}<br><strong>Grund:</strong> ${a.reason}<br>
            <span class="status-badge status-${a.status}">${a.status}</span><br>
            ${currentUser.role === 'admin' ? `
                <button class="btn-small-red" style="background:green" onclick="updateDoc('absences','${a.id}',{status:'approved'})">Annehmen</button>
                <button class="btn-small-red" onclick="updateDoc('absences','${a.id}',{status:'rejected'})">Ablehnen</button>
            ` : ''}
            <button class="btn-small-red" style="background:#555" onclick="deleteDoc('absences','${a.id}')">Löschen</button>
        </div>`).join('');

    // Admin-Konsole
    if(currentUser.role === 'admin') {
        document.getElementById('admin-requests-list').innerHTML = requests.map(r => `<tr><td>${r.name}</td><td>${r.pass}</td><td><button onclick="approveReq('${r.id}','${r.name}','${r.pass}')">✓</button><button onclick="deleteDoc('requests','${r.id}')">X</button></td></tr>`).join('');
        const manageList = document.getElementById('admin-manage-list');
        manageList.innerHTML = sortedUsers.map(u => `<tr data-id="${u.id}"><td style="cursor:grab">☰</td><td><input style="width:120px" value="${u.dnr}" onchange="updateDoc('users','${u.id}',{dnr:this.value})"></td><td><input style="width:280px" value="${u.name}" onchange="updateDoc('users','${u.id}',{name:this.value})"></td><td><button onclick="deleteDoc('users','${u.id}')">❌</button></td></tr>`).join('');
        new Sortable(manageList, { animation: 150, handle: 'td', onEnd: function() {
            manageList.querySelectorAll('tr').forEach((row, index) => { db.collection("users").doc(row.getAttribute('data-id')).update({ sort: index }); });
        }});
    }
}

// Funktionen 1:1 übernommen
function addAbsence() {
    const p = document.getElementById('abs-period').value, r = document.getElementById('abs-reason').value;
    if(p && r) { db.collection("absences").add({ name: currentUser.name, period: p, reason: r, status: 'waiting' }); document.getElementById('abs-period').value=""; document.getElementById('abs-reason').value=""; }
}
function addSchedule() {
    const d=document.getElementById('sched-date').value, t=document.getElementById('sched-time').value;
    if(d && t) db.collection("schedule").add({ dnr: currentUser.dnr, name: currentUser.name, date: d, time: t });
}
function addLearn() {
    const t=document.getElementById('learn-title').value, l=document.getElementById('learn-link').value;
    if(t && l) db.collection("learnings").add({ title: t, link: l });
}
function requestAccess() {
    const n = document.getElementById('reg-name').value, p = document.getElementById('reg-pass').value;
    if(n && p) { db.collection("requests").add({ name: n, pass: p }); alert("Antrag gesendet!"); showLogin(); }
}
function approveReq(id, name, pass) {
    const dnr = (users.length + 1).toString().padStart(4, '0');
    db.collection("users").add({ name, pass, role: 'mitarbeiter', dnr, sort: users.length });
    db.collection("requests").doc(id).delete();
}
function addSimpleEntry(c, tI, dI) {
    const t=document.getElementById(tI).value, d=document.getElementById(dI).value;
    if(t && d) { db.collection(c).add({ title: t, date: d }); document.getElementById(tI).value=""; document.getElementById(dI).value=""; }
}
function deleteDoc(coll, id) { db.collection(coll).doc(id).delete(); }
function updateDoc(coll, id, data) { db.collection(coll).doc(id).update(data); }
function showRegister() { document.getElementById('login-box').style.display='none'; document.getElementById('register-box').style.display='block'; }
function showLogin() { document.getElementById('login-box').style.display='block'; document.getElementById('register-box').style.display='none'; }
function showPanel(id) { document.querySelectorAll('.panel').forEach(p => p.style.display='none'); document.getElementById(id).style.display='block'; }
function logout() { location.reload(); }