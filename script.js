/* ============================================================
   HAPSOLMUSUM TOOL v5.1 - made by 8cu9
   ============================================================ */

const $ = id => document.getElementById(id);
const state = {
  user: null,
  pending: null,
  resendTimer: null,
  proxies: [],
  game: {
    mode: 'ai',
    board: Array(9).fill(''),
    turn: 'X',
    myMark: 'X',
    active: false,
    room: null,
    topic: null,
    opponent: null,
    difficulty: 'hard',
    searching: false,
    searchTimer: null,
    isHost: false
  },
  mqtt: null,
  friends: [],
  requests: [],
  currentService: null
};

const FOUNDER = {
  email: 'cccruzgarerbas@gmail.com',
  password: 'ruzgar14',
  username: '8cu9',
  role: 'Yetkili Kurucu'
};

/* ---------- Helpers ---------- */
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fetchTimeout(url, options = {}, timeout = 10000){
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  return fetch(url, { ...options, signal: ctrl.signal }).finally(() => clearTimeout(t));
}
function makeCode(username){
  const clean = (username || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'user';
  let h = 5381;
  const s = username || 'user';
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) + s.charCodeAt(i);
  return clean + '#' + (Math.abs(h) % 9000 + 1000);
}
function safeTopicCode(code){
  return String(code || '').replace(/[^a-zA-Z0-9_]/g, '_');
}
function toast(msg){
  let el = document.createElement('div');
  el.textContent = msg;
  el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1a1a1a;color:#fff;border:1px solid #E30A17;padding:10px 16px;border-radius:10px;z-index:9999;font-weight:600;font-size:13px;max-width:90%;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.6)';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* ---------- Storage ---------- */
const DB = {
  getUsers(){ try { return JSON.parse(localStorage.getItem('hst_users') || '{}'); } catch { return {}; } },
  saveUsers(u){ localStorage.setItem('hst_users', JSON.stringify(u)); },
  getSession(){ try { return JSON.parse(localStorage.getItem('hst_session') || 'null'); } catch { return null; } },
  setSession(s){ localStorage.setItem('hst_session', JSON.stringify(s)); },
  clearSession(){ localStorage.removeItem('hst_session'); },
  getProxies(){ try { return JSON.parse(localStorage.getItem('hst_proxies') || '[]'); } catch { return []; } },
  setProxies(p){ localStorage.setItem('hst_proxies', JSON.stringify(p)); },
  getSocial(email){ try { return JSON.parse(localStorage.getItem('hst_social') || '{}')[email] || { friends: [], requests: [] }; } catch { return { friends: [], requests: [] }; } },
  saveSocial(email, data){ try { const all = JSON.parse(localStorage.getItem('hst_social') || '{}'); all[email] = data; localStorage.setItem('hst_social', JSON.stringify(all)); } catch {} }
};

/* ---------- IndexedDB Music ---------- */
const MusicDB = {
  open(){
    return new Promise((res, rej) => {
      const req = indexedDB.open('hst_music_db', 1);
      req.onupgradeneeded = e => { e.target.result.createObjectStore('files'); };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  },
  async save(blob, name){
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put({ blob, name }, 'track');
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  },
  async load(){
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').get('track');
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  }
};

/* ---------- Init ---------- */
document.addEventListener('DOMContentLoaded', () => {
  bindTabs();
  bindEyes();
  bindAuth();
  bindOtp();
  bindMenu();
  bindLogout();
  bindMusic();
  checkSession();
  initMQTT();
});

/* ---------- Auth ---------- */
function bindTabs(){
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.tab + 'Form').classList.add('active');
    });
  });
}
function bindEyes(){
  document.querySelectorAll('.eye-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $(btn.dataset.target);
      inp.type = inp.type === 'password' ? 'text' : 'password';
      btn.textContent = inp.type === 'password' ? '👁' : '🙈';
    });
  });
}
function updateStrength(){
  const pw = $('regPassword').value;
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^a-zA-Z0-9]/.test(pw)) s++;
  const fill = $('strengthFill'), text = $('strengthText');
  fill.style.width = (s / 5) * 100 + '%';
  const colors = ['#ef4444','#f97316','#eab308','#22c55e','#10b981'];
  const labels = ['Çok Zayıf','Zayıf','Orta','Güçlü','Çok Güçlü'];
  fill.style.background = s ? colors[s - 1] : '#666';
  text.textContent = 'Şifre gücü: ' + (s ? labels[s - 1] : '-');
}
function bindAuth(){
  $('loginForm').addEventListener('submit', handleLogin);
  $('registerForm').addEventListener('submit', handleRegister);
  $('regPassword').addEventListener('input', updateStrength);
  $('verifyBtn').addEventListener('click', handleVerify);
  $('cancelVerify').addEventListener('click', closeVerify);
  $('resendCodeBtn').addEventListener('click', resendCode);
  $('copyCodeBtn').addEventListener('click', () => {
    const code = $('demoCode').textContent;
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => toast('Kod kopyalandı: ' + code));
  });
  $('fillCodeBtn').addEventListener('click', () => {
    const code = $('demoCode').textContent.trim();
    if (code.length !== 6) return;
    const inputs = document.querySelectorAll('#otpInputs input');
    inputs.forEach((inp, i) => { inp.value = code[i] || ''; });
  });
}
function handleLogin(e){
  e.preventDefault();
  const email = $('loginEmail').value.trim().toLowerCase();
  const pass = $('loginPassword').value;
  if (email === FOUNDER.email && pass === FOUNDER.password){
    state.user = { ...FOUNDER, email, friendCode: makeCode(FOUNDER.username) };
    DB.setSession(state.user);
    enterApp();
    return;
  }
  const users = DB.getUsers();
  if (users[email] && users[email].password === pass && users[email].verified){
    state.user = {
      email,
      username: users[email].username,
      role: users[email].role || 'Üye',
      friendCode: makeCode(users[email].username)
    };
    DB.setSession(state.user);
    enterApp();
    return;
  }
  alert('E-posta veya şifre hatalı!');
}
function handleRegister(e){
  e.preventDefault();
  const email = $('regEmail').value.trim().toLowerCase();
  const username = $('regUsername').value.trim();
  const pass = $('regPassword').value;
  const confirm = $('regPasswordConfirm').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert('Geçerli bir e-posta gir!');
  if (username.length < 3) return alert('Kullanıcı adı en az 3 karakter olmalı!');
  if (pass !== confirm) return alert('Şifreler eşleşmiyor!');
  if (pass.length < 6) return alert('Şifre en az 6 karakter olmalı!');
  if (email === FOUNDER.email) return alert('Bu e-posta kullanılamaz!');
  const users = DB.getUsers();
  if (users[email]) return alert('Bu e-posta zaten kayıtlı!');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.pending = { email, username, password: pass, code };
  $('demoCode').textContent = code;
  document.querySelectorAll('#otpInputs input').forEach(i => i.value = '');
  $('verifyModal').classList.add('active');
  startResendCooldown();
  sendEmailCode(email, username, code);
}
async function sendEmailCode(email, username, code){
  const st = $('mailStatus');
  st.textContent = 'E-posta gönderimi deneniyor...';
  try {
    const res = await fetchTimeout('https://formsubmit.co/ajax/cccruzgarerbas@gmail.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: 'Hapsolmusum Tool Doğrulama Kodu: ' + code,
        Eposta: email,
        Kullanici: username,
        Kod: code,
        Mesaj: 'Doğrulama kodun: ' + code
      })
    }, 8000);
    if (res.ok) st.textContent = '✅ E-posta gönderildi. Aşağıdaki kod da geçerli.';
    else st.textContent = 'Kod hazır. Aşağıdaki kodu kullan.';
  } catch {
    st.textContent = 'Kod hazır. Aşağıdaki kodu kullan.';
  }
}
function startResendCooldown(){
  const btn = $('resendCodeBtn');
  let sec = 60;
  btn.disabled = true;
  btn.textContent = `Tekrar Gönder (${sec}s)`;
  clearInterval(state.resendTimer);
  state.resendTimer = setInterval(() => {
    sec--;
    btn.textContent = `Tekrar Gönder (${sec}s)`;
    if (sec <= 0){
      clearInterval(state.resendTimer);
      btn.disabled = false;
      btn.textContent = 'Kodu Tekrar Gönder';
    }
  }, 1000);
}
async function resendCode(){
  if (!state.pending) return;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.pending.code = code;
  $('demoCode').textContent = code;
  startResendCooldown();
  await sendEmailCode(state.pending.email, state.pending.username, code);
}
function bindOtp(){
  const inputs = document.querySelectorAll('#otpInputs input');
  inputs.forEach((inp, idx) => {
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '');
      if (inp.value && idx < inputs.length - 1) inputs[idx + 1].focus();
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !inp.value && idx > 0) inputs[idx - 1].focus();
    });
  });
}
function handleVerify(){
  if (!state.pending) return;
  const entered = Array.from(document.querySelectorAll('#otpInputs input')).map(i => i.value).join('');
  if (entered !== state.pending.code) return alert('Kod hatalı!');
  const users = DB.getUsers();
  users[state.pending.email] = {
    username: state.pending.username,
    password: state.pending.password,
    role: 'Üye',
    verified: true,
    createdAt: Date.now()
  };
  DB.saveUsers(users);
  state.user = {
    email: state.pending.email,
    username: state.pending.username,
    role: 'Üye',
    friendCode: makeCode(state.pending.username)
  };
  DB.setSession(state.user);
  state.pending = null;
  closeVerify();
  enterApp();
}
function closeVerify(){
  $('verifyModal').classList.remove('active');
  clearInterval(state.resendTimer);
  state.pending = null;
}

/* ---------- Enter App ---------- */
function enterApp(){
  $('authScreen').classList.add('hidden');
  $('appScreen').classList.add('active');
  $('welcomeText').textContent = `Hoş Geldiniz, ${state.user.username}`;
  $('menuUser').textContent = state.user.username;
  $('menuRole').textContent = state.user.role;
  $('menuFriendCode').textContent = state.user.friendCode;
  const social = DB.getSocial(state.user.email);
  state.friends = social.friends || [];
  state.requests = social.requests || [];
  subscribePersonalTopic();
  loadSavedMusic();
}
function checkSession(){
  const s = DB.getSession();
  if (s){
    state.user = s;
    if (!s.friendCode) s.friendCode = makeCode(s.username);
    enterApp();
  }
}
function bindLogout(){
  $('logoutBtn').addEventListener('click', () => {
    DB.clearSession();
    location.reload();
  });
}

/* ---------- Menu ---------- */
function bindMenu(){
  const menu = $('sideMenu'), backdrop = $('menuBackdrop');
  $('hamburger').addEventListener('click', () => {
    menu.classList.toggle('open');
    backdrop.classList.toggle('active');
  });
  backdrop.addEventListener('click', () => {
    menu.classList.remove('open');
    backdrop.classList.remove('active');
  });
  document.querySelectorAll('.menu-list li[data-service]').forEach(li => {
    li.addEventListener('click', () => {
      menu.classList.remove('open');
      backdrop.classList.remove('active');
      openService(li.dataset.service);
    });
  });
  $('copyFriendCode').addEventListener('click', () => {
    if (navigator.clipboard) navigator.clipboard.writeText(state.user.friendCode).then(() => toast('Arkadaş kodun kopyalandı!'));
  });
}

const SERVICES = {
  'games': { title: '🎮 Oyun Alanı (XOX Online)', desc: 'Bota karşı oyna, rakip bul veya oda koduyla arkadaşını davet et.', run: openGames },
  'friends': { title: '👥 Arkadaşlar & Davet', desc: 'Arkadaş kodu ile ekle, XOX oyununa davet gönder.', run: openFriends },
  'proxy-fetch': { title: '🌐 Proxy Çek', desc: 'GitHub kaynaklarından HTTP/SOCKS proxy çeker.', run: svcProxyFetch },
  'proxy-check': { title: '✓ Proxy Listesi / Kontrol', desc: 'Kaydedilen proxy listesini görüntüle, filtrele ve indir.', run: svcProxyList },
  'username': { title: '👤 Username Check', desc: '60+ platformda kullanıcı adı arar.', input: true, placeholder: 'kullaniciadi', run: svcUsername },
  'dns': { title: '🔍 DNS + WHOIS', desc: 'Domain DNS kayıtları ve WHOIS/RDAP bilgisi.', input: true, placeholder: 'ornek.com', run: svcDNS },
  'geoip': { title: '📍 IP Geolocation', desc: 'IP lokasyon, ISP, ASN ve harita linki.', input: true, placeholder: '8.8.8.8', run: svcGeoIP },
  'subdomain': { title: '🌳 Subdomain Enum', desc: 'Alt alan adlarını tarar (DoH).', input: true, placeholder: 'ornek.com', run: svcSubdomain },
  'portscan': { title: '🔌 Port Scanner', desc: 'HTTP/HTTPS port erişilebilirlik kontrolü.', input: true, placeholder: 'ornek.com', run: svcPortScan },
  'breach': { title: '📧 Email Breach', desc: 'HaveIBeenPwned breach kontrolü (opsiyonel API key).', input: true, placeholder: 'eposta@ornek.com', run: svcBreach },
  'ssl': { title: '🔒 SSL Certificate', desc: 'crt.sh üzerinden SSL sertifikaları.', input: true, placeholder: 'ornek.com', run: svcSSL },
  'wayback': { title: '📚 Wayback Machine', desc: 'Arşiv kayıtları.', input: true, placeholder: 'ornek.com', run: svcWayback },
  'url': { title: '🔗 URL Analyzer', desc: 'Sayfa başlığı, meta ve içerik analizi.', input: true, placeholder: 'https://ornek.com', run: svcURLAnalyze },
  'cve': { title: '⚠ CVE Search', desc: 'NVD CVE araması.', input: true, placeholder: 'apache', run: svcCVE },
  'security': { title: '🛡 Security Headers', desc: 'Güvenlik başlıkları ve HTML analizi.', input: true, placeholder: 'https://ornek.com', run: svcSecurity }
};

function openService(key){
  const svc = SERVICES[key];
  if (!svc){ toast('Servis bulunamadı: ' + key); return; }
  state.currentService = key;
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">${svc.title}</div>
    <div class="service-desc">${svc.desc}</div>
    ${svc.input ? `
      <form class="service-form" id="svcForm">
        <input type="text" id="svcInput" placeholder="${esc(svc.placeholder)}" required autocomplete="off">
        <button type="submit" id="svcRun">SORGULA</button>
      </form>` : ''}
    <div class="service-output" id="svcOutput">> Hazır...</div>
  `;
  if (svc.input){
    $('svcForm').addEventListener('submit', async e => {
      e.preventDefault();
      const val = $('svcInput').value.trim();
      if (!val) return;
      const btn = $('svcRun');
      btn.disabled = true; btn.textContent = 'ÇALIŞIYOR...';
      $('svcOutput').innerHTML = '';
      try { await svc.run(val); }
      catch (err){ log('err', '✗ Hata: ' + err.message); }
      finally { btn.disabled = false; btn.textContent = 'SORGULA'; }
    });
  } else {
    $('svcOutput').innerHTML = '';
    svc.run();
  }
}

function log(cls, msg){
  const el = $('svcOutput');
  if (!el) return;
  const line = document.createElement('div');
  if (cls) line.className = cls;
  line.textContent = msg;
  el.appendChild(line);
  el.scrollTop = el.scrollHeight;
}

/* ============================================================
   FRIENDS + MQTT
   ============================================================ */
function initMQTT(){
  if (typeof mqtt === 'undefined') return;
  try {
    const client = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
      clientId: 'hst_' + Math.random().toString(16).slice(2, 10),
      reconnectPeriod: 3000,
      connectTimeout: 10000
    });
    state.mqtt = client;
    client.on('connect', () => {
      subscribePersonalTopic();
      if (state.game.topic) client.subscribe(state.game.topic);
    });
    client.on('message', (topic, payload) => {
      let msg;
      try { msg = JSON.parse(payload.toString()); } catch { return; }
      handleMQTTMessage(topic, msg);
    });
  } catch {}
}

function personalTopic(code){
  return 'hst_v5/user/' + safeTopicCode(code);
}

function subscribePersonalTopic(){
  if (!state.mqtt || !state.user) return;
  state.mqtt.subscribe(personalTopic(state.user.friendCode));
}

function saveSocial(){
  if (!state.user) return;
  DB.saveSocial(state.user.email, { friends: state.friends, requests: state.requests });
}

function handleMQTTMessage(topic, msg){
  if (topic === personalTopic(state.user.friendCode)){
    if (msg.type === 'friend_request'){
      if (!state.requests.find(r => r.code === msg.from.code)){
        state.requests.push(msg.from);
        saveSocial();
        toast(`👥 Arkadaşlık isteği: ${msg.from.username}`);
        if (state.currentService === 'friends') openFriends();
      }
    } else if (msg.type === 'friend_accept'){
      if (!state.friends.find(f => f.code === msg.from.code)){
        state.friends.push({ ...msg.from, online: true });
        saveSocial();
        toast(`✅ ${msg.from.username} arkadaşlık isteğini kabul etti`);
        if (state.currentService === 'friends') openFriends();
      }
    } else if (msg.type === 'game_invite'){
      if (confirm(`🎮 ${msg.from.username} seni XOX oyununa davet ediyor!\nOda: ${msg.room}\nKatılmak istiyor musun?`)){
        openService('games');
        setTimeout(() => joinOnlineRoom(msg.room, msg.from.username), 150);
      }
    }
  } else if (topic.startsWith('hst_v5/xox/room/')){
    handleRoomMessage(topic, msg);
  } else if (topic === 'hst_v5/xox/lobby'){
    if (msg.type === 'search' && msg.code !== state.user.friendCode){
      if (state.game.searching && !state.game.room){
        if (state.user.friendCode > msg.code){
          state.mqtt.unsubscribe('hst_v5/xox/lobby');
          clearTimeout(state.game.searchTimer);
          state.game.searching = false;
          joinOnlineRoom(msg.room, msg.username);
        }
      }
    }
  }
}

function openFriends(){
  state.currentService = 'friends';
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">👥 Arkadaşlar & Davet</div>
    <div class="service-desc">Arkadaş kodun: <strong>${esc(state.user.friendCode)}</strong> — bu kodu paylaş veya arkadaşının kodunu gir.</div>
    <form class="service-form" id="addFriendForm">
      <input type="text" id="friendCodeInput" placeholder="Arkadaş Kodu (örn: ruzgar#1234)" required>
      <button type="submit">İSTEK GÖNDER</button>
    </form>
    <div style="margin-top:14px;">
      <div style="font-weight:700;margin-bottom:8px;color:#fbbf24;">📩 Gelen İstekler (${state.requests.length})</div>
      <div id="reqList"></div>
    </div>
    <div style="margin-top:16px;">
      <div style="font-weight:700;margin-bottom:8px;color:#4ade80;">🤝 Arkadaşlarım (${state.friends.length})</div>
      <div id="friendsList"></div>
    </div>
    <div class="service-output" id="svcOutput" style="margin-top:12px;">> MQTT durumu: ${state.mqtt?.connected ? 'Bağlı' : 'Bağlanıyor...'}</div>
  `;
  $('addFriendForm').addEventListener('submit', e => {
    e.preventDefault();
    const code = $('friendCodeInput').value.trim();
    if (!code || !code.includes('#')) return alert('Kod örn: kullanici#1234 şeklinde olmalı');
    if (code === state.user.friendCode) return alert('Kendi kodunu ekleyemezsin');
    const username = code.split('#')[0];
    if (state.mqtt){
      state.mqtt.publish(personalTopic(code), JSON.stringify({
        type: 'friend_request',
        from: { username: state.user.username, code: state.user.friendCode }
      }));
      toast('Arkadaşlık isteği gönderildi');
    }
    if (!state.friends.find(f => f.code === code)){
      state.friends.push({ username, code, online: true, pending: true });
      saveSocial();
      openFriends();
    }
  });
  renderFriendLists();
}

function renderFriendLists(){
  const reqList = $('reqList'), fl = $('friendsList');
  if (reqList){
    reqList.innerHTML = state.requests.length ? '' : '<div style="color:#aaa;font-size:13px;">İstek yok.</div>';
    state.requests.forEach((r, idx) => {
      const div = document.createElement('div');
      div.className = 'friend-row';
      div.innerHTML = `<div>${esc(r.username)} <span style="color:#aaa;">(${esc(r.code)})</span></div>
        <div>
          <button class="game-tab active" data-acc="${idx}">Kabul Et</button>
          <button class="game-tab" data-rej="${idx}">Reddet</button>
        </div>`;
      div.querySelector('[data-acc]').onclick = () => {
        if (!state.friends.find(f => f.code === r.code)) state.friends.push({ ...r, online: true });
        state.requests.splice(idx, 1);
        saveSocial();
        if (state.mqtt){
          state.mqtt.publish(personalTopic(r.code), JSON.stringify({
            type: 'friend_accept',
            from: { username: state.user.username, code: state.user.friendCode }
          }));
        }
        openFriends();
      };
      div.querySelector('[data-rej]').onclick = () => {
        state.requests.splice(idx, 1);
        saveSocial();
        openFriends();
      };
      reqList.appendChild(div);
    });
  }
  if (fl){
    fl.innerHTML = state.friends.length ? '' : '<div style="color:#aaa;font-size:13px;">Henüz arkadaş yok.</div>';
    state.friends.forEach(f => {
      const div = document.createElement('div');
      div.className = 'friend-row';
      div.innerHTML = `<div><span class="status-dot"></span>${esc(f.username)} <span style="color:#aaa;">(${esc(f.code)})</span></div>
        <button class="game-tab active" data-inv="${esc(f.code)}">🎮 XOX Davet</button>`;
      div.querySelector('button').onclick = () => inviteFriendToXOX(f.code, f.username);
      fl.appendChild(div);
    });
  }
}

function inviteFriendToXOX(code, name){
  const room = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
  openService('games');
  setTimeout(() => {
    createOnlineRoom(room, true);
    if (state.mqtt){
      state.mqtt.publish(personalTopic(code), JSON.stringify({
        type: 'game_invite',
        from: { username: state.user.username, code: state.user.friendCode },
        room
      }));
    }
    toast(`${name} adlı arkadaşına ${room} daveti gönderildi`);
  }, 100);
}

/* ============================================================
   XOX GAME
   ============================================================ */
function openGames(){
  state.currentService = 'games';
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">🎮 Oyun Alanı — XOX Arena</div>
    <div class="service-desc">Bota karşı oyna, rakip bul veya oda koduyla arkadaşını davet et.</div>
    <div class="game-tabs">
      <button class="game-tab active" id="tabAi">🤖 Tek Oyna (Bot)</button>
      <button class="game-tab" id="tabFind">🔍 Rakip Bul (Online)</button>
      <button class="game-tab" id="tabRoom">🔑 Oda Kur / Katıl</button>
    </div>
    <div id="gameControls"></div>
    <div class="game-status" id="gameStatus">Bir mod seç.</div>
    <div class="xox-board" id="xoxBoard"></div>
    <div class="service-output" id="svcOutput">> XOX hazır...</div>
  `;
  $('tabAi').onclick = () => setupAi();
  $('tabFind').onclick = () => setupFind();
  $('tabRoom').onclick = () => setupRoom();
  setupAi();
}

function setActiveTab(id){
  document.querySelectorAll('.game-tab').forEach(b => b.classList.remove('active'));
  const el = $(id); if (el) el.classList.add('active');
}

function resetBoard(mode){
  state.game.mode = mode;
  state.game.board = Array(9).fill('');
  state.game.turn = 'X';
  state.game.active = mode === 'ai';
  state.game.myMark = 'X';
  state.game.room = null;
  state.game.opponent = null;
  state.game.searching = false;
  clearTimeout(state.game.searchTimer);
  if (state.mqtt && state.game.topic){
    state.mqtt.unsubscribe(state.game.topic);
    state.game.topic = null;
  }
}

function setupAi(){
  setActiveTab('tabAi');
  resetBoard('ai');
  $('gameControls').innerHTML = `
    <div class="service-form">
      <select id="aiDiff">
        <option value="easy">Kolay Bot</option>
        <option value="medium">Orta Bot</option>
        <option value="hard" selected>Zor Bot (Yenilmez)</option>
      </select>
      <button id="restartAi" type="button">YENİDEN BAŞLAT</button>
    </div>`;
  $('aiDiff').value = state.game.difficulty;
  $('aiDiff').onchange = e => { state.game.difficulty = e.target.value; };
  $('restartAi').onclick = setupAi;
  renderBoard();
  $('gameStatus').textContent = 'Sıra sende (X)';
}

function setupFind(){
  setActiveTab('tabFind');
  resetBoard('online');
  $('gameControls').innerHTML = `
    <div class="service-form">
      <input type="text" id="nickInput" value="${esc(state.user.username)}" placeholder="Takma ad">
      <button id="findMatchBtn" type="button">🔍 RAKİP BUL</button>
      <button id="cancelMatchBtn" type="button">İPTAL</button>
    </div>`;
  $('gameStatus').textContent = 'Rakip Bul butonuna bas.';
  renderBoard();
  $('findMatchBtn').onclick = startMatchmaking;
  $('cancelMatchBtn').onclick = () => {
    if (state.mqtt) state.mqtt.unsubscribe('hst_v5/xox/lobby');
    clearTimeout(state.game.searchTimer);
    state.game.searching = false;
    $('gameStatus').textContent = 'Eşleşme iptal edildi.';
  };
}

function setupRoom(){
  setActiveTab('tabRoom');
  resetBoard('online');
  $('gameControls').innerHTML = `
    <div class="service-form">
      <button id="createRoomBtn" type="button">➕ Oda Oluştur</button>
      <input type="text" id="joinRoomInput" placeholder="Oda Kodu (örn: XOX-1234)">
      <button id="joinRoomBtn" type="button">🚪 Katıl</button>
    </div>`;
  $('gameStatus').textContent = 'Oda oluştur veya kodla katıl.';
  renderBoard();
  $('createRoomBtn').onclick = () => {
    const room = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
    createOnlineRoom(room, true);
  };
  $('joinRoomBtn').onclick = () => {
    const room = $('joinRoomInput').value.trim().toUpperCase();
    if (!room) return;
    joinOnlineRoom(room, 'Rakip');
  };
}

function startMatchmaking(){
  if (!state.mqtt || !state.mqtt.connected) return alert('MQTT bağlanıyor, biraz bekle.');
  state.game.searching = true;
  state.mqtt.subscribe('hst_v5/xox/lobby');
  const proposedRoom = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
  state.game.room = proposedRoom;
  state.game.myMark = 'X';
  state.mqtt.publish('hst_v5/xox/lobby', JSON.stringify({
    type: 'search',
    room: proposedRoom,
    username: $('nickInput').value.trim() || state.user.username,
    code: state.user.friendCode
  }));
  $('gameStatus').textContent = '🔍 Rakip aranıyor... (20s)';
  state.game.searchTimer = setTimeout(() => {
    if (state.game.searching){
      state.game.searching = false;
      state.mqtt.unsubscribe('hst_v5/xox/lobby');
      $('gameStatus').textContent = 'Rakip bulunamadı. Tekrar dene veya oda kur.';
    }
  }, 20000);
}

function createOnlineRoom(room, isHost){
  if (!state.mqtt) return alert('MQTT yok!');
  state.game.mode = 'online';
  state.game.room = room;
  state.game.myMark = 'X';
  state.game.turn = 'X';
  state.game.board = Array(9).fill('');
  state.game.active = false;
  state.game.isHost = !!isHost;
  state.game.topic = 'hst_v5/xox/room/' + safeTopicCode(room);
  state.mqtt.subscribe(state.game.topic);
  $('gameStatus').innerHTML = `<div class="room-box">Oda: ${esc(room)} — Sen X'sin. Rakip bekleniyor...</div>`;
  renderBoard();
  log('ok', 'Oda oluşturuldu: ' + room);
}

function joinOnlineRoom(room, opponentName){
  if (!state.mqtt) return alert('MQTT yok!');
  state.game.mode = 'online';
  state.game.room = room;
  state.game.myMark = 'O';
  state.game.turn = 'X';
  state.game.board = Array(9).fill('');
  state.game.active = true;
  state.game.opponent = opponentName;
  state.game.isHost = false;
  state.game.topic = 'hst_v5/xox/room/' + safeTopicCode(room);
  state.mqtt.subscribe(state.game.topic);
  state.mqtt.publish(state.game.topic, JSON.stringify({
    type: 'join',
    code: state.user.friendCode,
    username: state.user.username
  }));
  $('gameStatus').innerHTML = `<div class="room-box">Oda: ${esc(room)} — Sen O'sun. Rakip (X) başlar.</div>`;
  renderBoard();
  log('ok', `${room} odasına katıldın (O)`);
}

function handleRoomMessage(topic, msg){
  if (!state.game.room) return;
  const expected = 'hst_v5/xox/room/' + safeTopicCode(state.game.room);
  if (topic !== expected) return;
  if (msg.code === state.user.friendCode && msg.type !== 'restart_req') return;

  if (msg.type === 'join' && state.game.isHost){
    state.game.opponent = msg.username || 'Rakip';
    state.game.active = true;
    state.game.turn = 'X';
    $('gameStatus').innerHTML = `<div class="room-box">Oda: ${esc(state.game.room)} — Rakip: ${esc(state.game.opponent)}. Sıra: X</div>`;
    log('ok', `${state.game.opponent} katıldı!`);
    state.mqtt.publish(expected, JSON.stringify({
      type: 'sync',
      board: state.game.board,
      turn: state.game.turn,
      code: state.user.friendCode,
      xName: state.user.username,
      oName: msg.username
    }));
  } else if (msg.type === 'sync' && !state.game.isHost){
    state.game.board = msg.board || Array(9).fill('');
    state.game.turn = msg.turn || 'X';
    state.game.active = true;
    state.game.opponent = msg.xName || state.game.opponent;
    renderBoard();
    $('gameStatus').innerHTML = `<div class="room-box">Oda: ${esc(state.game.room)} — Rakip: ${esc(state.game.opponent)}. Sıra: ${state.game.turn}</div>`;
  } else if (msg.type === 'move'){
    if (state.game.board[msg.idx] === ''){
      state.game.board[msg.idx] = msg.mark;
      state.game.turn = msg.mark === 'X' ? 'O' : 'X';
      renderBoard();
      checkWinner(msg.mark);
    }
  } else if (msg.type === 'restart'){
    state.game.board = Array(9).fill('');
    state.game.turn = 'X';
    state.game.active = true;
    renderBoard();
    $('gameStatus').textContent = 'Yeni oyun başladı! Sıra: X';
  } else if (msg.type === 'restart_req' && state.game.isHost){
    state.mqtt.publish(expected, JSON.stringify({ type: 'restart', code: state.user.friendCode }));
  }
}

function renderBoard(){
  const boardEl = $('xoxBoard');
  if (!boardEl) return;
  boardEl.innerHTML = '';
  state.game.board.forEach((val, idx) => {
    const cell = document.createElement('div');
    cell.className = 'xox-cell' + (val === 'X' ? ' x' : val === 'O' ? ' o' : '');
    cell.textContent = val;
    cell.onclick = () => onCellClick(idx);
    boardEl.appendChild(cell);
  });
}

function onCellClick(idx){
  if (!state.game.active) return;
  if (state.game.board[idx] !== '') return;

  if (state.game.mode === 'ai'){
    if (state.game.turn !== 'X') return;
    makeMove(idx, 'X');
    if (state.game.active) setTimeout(botMove, 280);
  } else {
    if (!state.game.room) return toast('Önce oda oluştur veya rakiple eşleş!');
    if (state.game.turn !== state.game.myMark) return toast('Sıra rakipte!');
    makeMove(idx, state.game.myMark);
    if (state.mqtt && state.game.topic){
      state.mqtt.publish(state.game.topic, JSON.stringify({
        type: 'move',
        idx,
        mark: state.game.myMark,
        code: state.user.friendCode
      }));
    }
  }
}

function makeMove(idx, mark){
  state.game.board[idx] = mark;
  state.game.turn = mark === 'X' ? 'O' : 'X';
  renderBoard();
  checkWinner(mark);
}

const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function checkWinner(mark){
  const b = state.game.board;
  for (const line of WIN_LINES){
    if (b[line[0]] && b[line[0]] === b[line[1]] && b[line[1]] === b[line[2]]){
      state.game.active = false;
      const cells = document.querySelectorAll('.xox-cell');
      line.forEach(i => cells[i]?.classList.add('win'));
      const myWin = mark === state.game.myMark;
      const msg = myWin ? '🏆 KAZANDIN!' : `❌ ${mark} Kazandı!`;
      $('gameStatus').textContent = msg;
      log('ok', msg);
      return;
    }
  }
  if (!b.includes('')){
    state.game.active = false;
    $('gameStatus').textContent = '🤝 BERABERE!';
    log('warn', 'Oyun berabere bitti.');
  }
}

function botMove(){
  const b = state.game.board;
  const empty = b.map((v, i) => v === '' ? i : null).filter(v => v !== null);
  if (!empty.length || !state.game.active) return;
  let pick;
  if (state.game.difficulty === 'easy'){
    pick = empty[Math.floor(Math.random() * empty.length)];
  } else if (state.game.difficulty === 'medium'){
    pick = findBest(b, 'O') ?? findBest(b, 'X') ?? empty[0];
  } else {
    pick = minimaxRoot(b.slice(), 'O');
  }
  makeMove(pick, 'O');
}

function findBest(board, player){
  for (const l of WIN_LINES){
    const vals = [board[l[0]], board[l[1]], board[l[2]]];
    if (vals.filter(v => v === player).length === 2 && vals.includes('')){
      return l[vals.indexOf('')];
    }
  }
  return null;
}

function minimaxRoot(newBoard, player){
  let bestScore = -Infinity, bestMove = 0;
  for (let i = 0; i < 9; i++){
    if (newBoard[i] === ''){
      newBoard[i] = player;
      const score = minimax(newBoard, 0, false);
      newBoard[i] = '';
      if (score > bestScore){ bestScore = score; bestMove = i; }
    }
  }
  return bestMove;
}

function minimax(board, depth, isMax){
  const w = getWinner(board);
  if (w === 'O') return 10 - depth;
  if (w === 'X') return depth - 10;
  if (!board.includes('')) return 0;
  if (isMax){
    let best = -Infinity;
    for (let i = 0; i < 9; i++){
      if (board[i] === ''){
        board[i] = 'O';
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = '';
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++){
      if (board[i] === ''){
        board[i] = 'X';
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = '';
      }
    }
    return best;
  }
}

function getWinner(b){
  for (const l of WIN_LINES){
    if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return b[l[0]];
  }
  return null;
}

/* ============================================================
   OSINT
   ============================================================ */
async function svcProxyFetch(){
  log('info', '> GitHub kaynaklarından proxy çekiliyor...');
  const sources = [
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/http.txt',
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks4.txt',
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks5.txt',
    'https://raw.githubusercontent.com/roosterkid/openproxylist/main/HTTPS_RAW.txt',
    'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt'
  ];
  const all = [];
  const results = await Promise.allSettled(sources.map(async (u, i) => {
    const res = await fetchTimeout(u, {}, 12000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    const lines = text.split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('#') && /^[^:\s]+:\d{2,5}$/.test(x));
    return { i, lines };
  }));
  results.forEach(r => {
    if (r.status === 'fulfilled'){
      all.push(...r.value.lines);
      log('ok', `✓ Kaynak ${r.value.i + 1}: ${r.value.lines.length} proxy`);
    } else {
      log('err', `✗ Kaynak: ${r.reason.message}`);
    }
  });
  const unique = [...new Set(all)];
  DB.setProxies(unique);
  log('ok', '════════════════════');
  log('ok', `TOPLAM: ${unique.length} proxy kaydedildi`);
  unique.slice(0, 20).forEach((p, i) => log('dim', `${i + 1}. ${p}`));
  const blob = new Blob([unique.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'proxies.txt'; a.textContent = '[proxies.txt İndir]';
  a.style.cssText = 'color:#4ade80;text-decoration:underline;cursor:pointer;display:inline-block;margin-top:6px';
  $('svcOutput').appendChild(a);
}

async function svcProxyList(){
  const proxies = DB.getProxies();
  log('info', `Kayıtlı proxy: ${proxies.length}`);
  if (!proxies.length) return log('warn', 'Önce Proxy Çek çalıştır.');
  proxies.slice(0, 100).forEach((p, i) => log('dim', `${i + 1}. ${p}`));
  if (proxies.length > 100) log('dim', `... ve ${proxies.length - 100} tane daha`);
  const blob = new Blob([proxies.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'proxies.txt'; a.textContent = '[proxies.txt İndir]';
  a.style.cssText = 'color:#4ade80;text-decoration:underline;cursor:pointer;display:inline-block;margin-top:6px';
  $('svcOutput').appendChild(a);
}

const USER_PLATFORMS = {
  Twitter: 'https://twitter.com/{u}', Instagram: 'https://www.instagram.com/{u}',
  GitHub: 'https://github.com/{u}', Reddit: 'https://www.reddit.com/user/{u}',
  YouTube: 'https://www.youtube.com/@{u}', TikTok: 'https://www.tiktok.com/@{u}',
  Twitch: 'https://www.twitch.tv/{u}', Pinterest: 'https://www.pinterest.com/{u}',
  Facebook: 'https://www.facebook.com/{u}', LinkedIn: 'https://www.linkedin.com/in/{u}',
  Spotify: 'https://open.spotify.com/user/{u}', Telegram: 'https://t.me/{u}',
  Medium: 'https://medium.com/@{u}', DeviantArt: 'https://www.deviantart.com/{u}',
  Snapchat: 'https://www.snapchat.com/add/{u}', VK: 'https://vk.com/{u}',
  Pastebin: 'https://pastebin.com/u/{u}', HackerNews: 'https://news.ycombinator.com/user?id={u}',
  Keybase: 'https://keybase.io/{u}', Replit: 'https://replit.com/@{u}',
  CodePen: 'https://codepen.io/{u}', npm: 'https://www.npmjs.com/~{u}',
  PyPI: 'https://pypi.org/user/{u}', Docker: 'https://hub.docker.com/u/{u}',
  GitLab: 'https://gitlab.com/{u}', Bitbucket: 'https://bitbucket.org/{u}',
  SoundCloud: 'https://soundcloud.com/{u}', Mixcloud: 'https://www.mixcloud.com/{u}',
  LastFM: 'https://www.last.fm/user/{u}', Patreon: 'https://www.patreon.com/{u}',
  Fiverr: 'https://www.fiverr.com/{u}', Quora: 'https://www.quora.com/profile/{u}',
  'Dev.to': 'https://dev.to/{u}', Hashnode: 'https://hashnode.com/@{u}',
  WordPress: 'https://{u}.wordpress.com', Blogger: 'https://{u}.blogspot.com',
  Vimeo: 'https://vimeo.com/{u}', Dribbble: 'https://dribbble.com/{u}',
  Behance: 'https://www.behance.net/{u}', ProductHunt: 'https://www.producthunt.com/@{u}',
  HackTheBox: 'https://www.hackthebox.com/profile/{u}', TryHackMe: 'https://tryhackme.com/p/{u}',
  Steam: 'https://steamcommunity.com/id/{u}', Mastodon: 'https://mastodon.social/@{u}',
  HackerRank: 'https://www.hackerrank.com/{u}', LeetCode: 'https://leetcode.com/{u}',
  Kaggle: 'https://www.kaggle.com/{u}', Codeforces: 'https://codeforces.com/profile/{u}',
  HuggingFace: 'https://huggingface.co/{u}', Gravatar: 'https://gravatar.com/{u}',
  Flickr: 'https://www.flickr.com/people/{u}', SlideShare: 'https://www.slideshare.net/{u}',
  Goodreads: 'https://www.goodreads.com/{u}', Letterboxd: 'https://letterboxd.com/{u}',
  MyAnimeList: 'https://myanimelist.net/profile/{u}', AniList: 'https://anilist.co/user/{u}',
  Archive: 'https://archive.org/details/@{u}'
};

async function relayGet(url, timeout = 6000){
  const relays = [
    'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url),
    'https://api.allorigins.win/raw?url=' + encodeURIComponent(url)
  ];
  for (const r of relays){
    try {
      const res = await fetchTimeout(r, {}, timeout);
      if (res.ok) return await res.text();
    } catch {}
  }
  throw new Error('CORS relay başarısız');
}

async function svcUsername(username){
  const entries = Object.entries(USER_PLATFORMS);
  log('info', `'${username}' ${entries.length} platformda taranıyor...`);
  const links = [];
  let found = 0, done = 0;
  const queue = [...entries];
  const notFoundWords = ['not found','sayfa bulunamadı','404','does not exist','no user','account not found','hesap bulunamadı','page not found'];

  async function worker(){
    while (queue.length){
      const [name, tpl] = queue.shift();
      const url = tpl.replace('{u}', username);
      links.push({ name, url });
      try {
        const html = await relayGet(url, 5000);
        const low = html.toLowerCase();
        const is404 = notFoundWords.some(w => low.includes(w));
        if (!is404 && html.length > 400){
          found++;
          log('ok', `✓ ${name}: ${url}`);
        }
      } catch {}
      done++;
      if (done % 10 === 0) log('dim', `... ${done}/${entries.length}`);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  log('ok', `Bulunan: ${found}/${entries.length}`);
  links.sort((a,b) => a.name.localeCompare(b.name)).forEach(l => {
    const div = document.createElement('div');
    div.innerHTML = `${esc(l.name)}: <a href="${esc(l.url)}" target="_blank" rel="noopener" style="color:#60a5fa;">${esc(l.url)}</a>`;
    $('svcOutput').appendChild(div);
  });
}

async function svcDNS(domain){
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  for (const type of ['A','AAAA','MX','NS','TXT','SOA','CNAME']){
    try {
      const res = await fetchTimeout(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`, {}, 8000);
      const data = await res.json();
      const ans = data.Answer || [];
      log('ok', `═══ ${type} ═══`);
      if (!ans.length) log('dim', '  (kayıt yok)');
      else ans.forEach(a => log('', `  ${a.data} (TTL ${a.TTL})`));
    } catch (e){ log('err', `${type}: ${e.message}`); }
  }
  try {
    const res = await fetchTimeout(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {}, 10000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    log('info', '═══ WHOIS (RDAP) ═══');
    if (d.ldhName) log('ok', 'Domain: ' + d.ldhName);
    if (d.status) log('ok', 'Durum: ' + d.status.join(', '));
    (d.events || []).forEach(ev => log('', `${ev.eventAction}: ${ev.eventDate}`));
  } catch (e){ log('warn', 'RDAP alınamadı: ' + e.message); }
}

async function svcGeoIP(ip){
  try {
    const res = await fetchTimeout(`https://ipwho.is/${encodeURIComponent(ip)}`, {}, 8000);
    const d = await res.json();
    if (!d.success) throw new Error(d.message || 'Geçersiz IP');
    log('ok', `IP: ${d.ip}`);
    log('', `Ülke: ${d.country} (${d.country_code})`);
    log('', `Bölge/Şehir: ${d.region} / ${d.city}`);
    log('', `Koordinat: ${d.latitude}, ${d.longitude}`);
    log('', `Zaman Dilimi: ${d.timezone?.id || '-'}`);
    log('', `ISP: ${d.connection?.isp || '-'}`);
    log('', `ASN: ${d.connection?.asn || '-'}`);
    if (d.latitude && d.longitude){
      const a = document.createElement('a');
      a.href = `https://www.google.com/maps?q=${d.latitude},${d.longitude}`;
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = '[Google Maps\'te Aç]';
      a.style.cssText = 'color:#60a5fa;text-decoration:underline;display:inline-block;margin-top:6px';
      $('svcOutput').appendChild(a);
    }
  } catch (e){ log('err', 'Hata: ' + e.message); }
}

async function svcSubdomain(domain){
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const words = ['www','mail','ftp','admin','dev','test','stage','blog','forum','news','vpn','api','cdn','stats','portal','store','help','server','cloud','files','video','sso','login','auth','backup','db','sql','redis','elastic','kibana','grafana','prometheus','jenkins','gitlab','webmail','ns1','ns2','m','mobile','shop','app','dashboard','panel','cpanel','autodiscover','autoconfig'];
  log('info', `> ${domain} için ${words.length} subdomain taranıyor...`);
  let found = 0;
  const queue = [...words];
  async function worker(){
    while (queue.length){
      const w = queue.shift();
      const sub = `${w}.${domain}`;
      try {
        const res = await fetchTimeout(`https://dns.google/resolve?name=${encodeURIComponent(sub)}&type=A`, {}, 5000);
        const d = await res.json();
        const ips = (d.Answer || []).filter(a => a.type === 1).map(a => a.data);
        if (ips.length){ found++; log('ok', `✓ ${sub} → ${ips.join(', ')}`); }
      } catch {}
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  log('ok', `Bulunan subdomain: ${found}`);
}

async function svcPortScan(host){
  host = host.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  log('info', `> ${host} HTTP/HTTPS port kontrolü...`);
  const ports = [80,443,8080,8443,3000,5000,8000];
  for (const p of ports){
    const proto = (p === 443 || p === 8443) ? 'https' : 'http';
    const target = `${proto}://${host}:${p}/`;
    try {
      const res = await fetchTimeout('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(target), {}, 4000);
      if (res.ok) log('ok', `✓ ${p}/${proto.toUpperCase()} erişilebilir`);
      else log('dim', `✗ ${p} yanıt yok`);
    } catch { log('dim', `✗ ${p} zaman aşımı`); }
  }
}

async function svcBreach(email){
  let key = prompt('HaveIBeenPwned API Key (varsa gir, yoksa boş bırak):', localStorage.getItem('hst_hibp_key') || '');
  if (key === null) return;
  key = key.trim();
  if (key) localStorage.setItem('hst_hibp_key', key);
  if (!key){
    log('warn', 'API key olmadan HIBP v3 sorgulanamaz.');
    return;
  }
  try {
    const res = await fetchTimeout(`https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=false`, {
      headers: { 'hibp-api-key': key, 'user-agent': 'HapsolmusumTool' }
    }, 10000);
    if (res.status === 404) return log('ok', '✓ Hiçbir breach\'te görünmüyor.');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const arr = await res.json();
    arr.forEach(b => log('warn', `⚠ ${b.Name} (${b.BreachDate}) — ${b.Domain}`));
  } catch (e){ log('err', 'HIBP Hatası: ' + e.message); }
}

async function svcSSL(domain){
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  try {
    const text = await relayGet(`https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`, 12000);
    const arr = JSON.parse(text);
    const unique = [...new Map(arr.map(c => [c.serial_number, c])).values()];
    log('ok', `Toplam ${unique.length} sertifika`);
    unique.slice(0, 15).forEach((c, i) => {
      log('', `${i + 1}. ${c.name_value}`);
      log('dim', `   Issuer: ${c.issuer_name}`);
      log('dim', `   Geçerlilik: ${c.not_before} → ${c.not_after}`);
    });
  } catch (e){ log('err', 'Hata: ' + e.message); }
}

async function svcWayback(domain){
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  try {
    const res = await fetchTimeout(`https://archive.org/wayback/available?url=${encodeURIComponent(domain)}`, {}, 8000);
    const d = await res.json();
    const snap = d.archived_snapshots?.closest;
    if (snap){
      log('ok', 'Bulundu!');
      log('', `URL: ${snap.url}`);
      log('', `Tarih: ${snap.timestamp}`);
    } else log('warn', 'Arşiv kaydı bulunamadı.');
    log('info', `Tümü: https://web.archive.org/web/*/${domain}`);
  } catch (e){ log('err', 'Hata: ' + e.message); }
}

async function svcURLAnalyze(url){
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try {
    const html = await relayGet(url, 12000);
    log('ok', `Boyut: ${html.length} karakter`);
    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (t) log('', 'Title: ' + t[1].trim());
    const desc = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (desc) log('', 'Description: ' + desc[1].trim());
    log('', 'Linkler: ' + (html.match(/<a\s[^>]*href=/gi) || []).length);
    log('', 'Resimler: ' + (html.match(/<img\s/gi) || []).length);
    log('', 'Scriptler: ' + (html.match(/<script\s/gi) || []).length);
  } catch (e){ log('err', 'Hata: ' + e.message); }
}

async function svcCVE(q){
  try {
    const res = await fetchTimeout(`https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(q)}&resultsPerPage=8`, {}, 12000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const vulns = d.vulnerabilities || [];
    if (!vulns.length) return log('warn', 'Sonuç bulunamadı.');
    log('ok', `Toplam ${d.totalResults}, ilk ${vulns.length}:`);
    vulns.forEach(v => {
      const c = v.cve;
      const desc = c.descriptions?.find(x => x.lang === 'en')?.value || '';
      log('ok', c.id);
      log('', '   ' + desc.slice(0, 220));
    });
  } catch (e){ log('err', 'Hata: ' + e.message); }
}

async function svcSecurity(url){
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try {
    const html = await relayGet(url, 10000);
    log('', 'HTTPS referansı: ' + /https:\/\//i.test(html));
    log('', 'Form var: ' + /<form/i.test(html));
    log('', 'Script var: ' + /<script/i.test(html));
    log('', 'iframe var: ' + /<iframe/i.test(html));
  } catch (e){ log('err', 'Hata: ' + e.message); }
}

/* ============================================================
   MUSIC PLAYER
   ============================================================ */
let musicObjectUrl = null;

function bindMusic(){
  const audio = $('bgMusic');
  const toggle = $('musicToggle');
  const panel = $('playerPanel');
  const playPause = $('playPauseBtn');
  const speedRange = $('speedRange');
  const speedValue = $('speedValue');
  const loopBtn = $('loopBtn');
  const volumeRange = $('volumeRange');
  const fileInput = $('musicFileInput');
  const progress = $('musicProgressFill');

  toggle.addEventListener('click', () => panel.classList.toggle('open'));
  playPause.addEventListener('click', () => {
    if (!audio.src){
      fileInput.click();
      return;
    }
    if (audio.paused) audio.play().catch(() => toast('Müzik başlatılamadı. 📂 ile MP3 seç.'));
    else audio.pause();
  });
  audio.addEventListener('play', () => playPause.textContent = '⏸');
  audio.addEventListener('pause', () => playPause.textContent = '▶');
  speedRange.addEventListener('input', () => {
    audio.playbackRate = parseFloat(speedRange.value);
    speedValue.textContent = audio.playbackRate.toFixed(1) + 'x';
  });
  loopBtn.addEventListener('click', () => {
    audio.loop = !audio.loop;
    loopBtn.classList.toggle('active', audio.loop);
  });
  volumeRange.addEventListener('input', () => {
    audio.volume = parseFloat(volumeRange.value);
  });
  audio.addEventListener('timeupdate', () => {
    if (audio.duration && isFinite(audio.duration)){
      progress.style.width = (audio.currentTime / audio.duration * 100) + '%';
    }
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    await useMusicBlob(file, file.name);
    try { await MusicDB.save(file, file.name); } catch {}
    audio.play().catch(() => {});
  });

  audio.src = 'ceza.mp3';
  $('musicName').textContent = '🎵 ceza.mp3';
  audio.addEventListener('error', () => {
    if (audio.src.endsWith('ceza.mp3')){
      audio.src = 'muzik.mp3';
      $('musicName').textContent = '🎵 muzik.mp3';
      audio.load();
    } else {
      $('musicName').textContent = '🎵 MP3 Seç (📂)';
    }
  });
}

async function useMusicBlob(blob, name){
  const audio = $('bgMusic');
  if (musicObjectUrl) URL.revokeObjectURL(musicObjectUrl);
  musicObjectUrl = URL.createObjectURL(blob);
  audio.src = musicObjectUrl;
  audio.load();
  $('musicName').textContent = '🎵 ' + (name || 'Müzik');
}

async function loadSavedMusic(){
  try {
    const rec = await MusicDB.load();
    if (rec && rec.blob) await useMusicBlob(rec.blob, rec.name);
  } catch {}
}
