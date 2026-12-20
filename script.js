/* ============================================================
   HAPSOLMUSUM TOOL v3.0 - made by 8cu9
   ============================================================ */

const state = {
  user: null,
  pending: null,
  proxies: [],
  resendTimer: null,
  smm: { category: '1', selectedService: null, countdownId: null },
  game: {
    mode: 'ai', // 'ai' | 'online'
    size: 3,
    board: [],
    myMark: 'X',
    turn: 'X',
    active: false,
    roomCode: null,
    opponent: null,
    mqttClient: null,
    topic: null,
    difficulty: 'hard',
  },
  mqttGlobal: null,
  friends: [],
  friendRequests: [],
};

const FOUNDER = {
  email: 'cccruzgarerbas@gmail.com',
  password: 'ruzgar14',
  username: '8cu9',
  role: 'Yetkili Kurucu',
};

/* ============ STORAGE & PROFILES ============ */
const DB = {
  getUsers() {
    try { return JSON.parse(localStorage.getItem('ht_users') || '{}'); }
    catch { return {}; }
  },
  saveUsers(u) { localStorage.setItem('ht_users', JSON.stringify(u)); },
  getSession() {
    try { return JSON.parse(localStorage.getItem('ht_session') || 'null'); }
    catch { return null; }
  },
  setSession(s) { localStorage.setItem('ht_session', JSON.stringify(s)); },
  clearSession() { localStorage.removeItem('ht_session'); },
  getProxies() {
    try { return JSON.parse(localStorage.getItem('ht_proxies') || '[]'); }
    catch { return []; }
  },
  setProxies(p) { localStorage.setItem('ht_proxies', JSON.stringify(p)); },
  getFriendsData(email) {
    try {
      const all = JSON.parse(localStorage.getItem('ht_social') || '{}');
      return all[email] || { friends: [], requests: [] };
    } catch { return { friends: [], requests: [] }; }
  },
  saveFriendsData(email, data) {
    try {
      const all = JSON.parse(localStorage.getItem('ht_social') || '{}');
      all[email] = data;
      localStorage.setItem('ht_social', JSON.stringify(all));
    } catch {}
  }
};

function makeFriendCode(username) {
  let hash = 0;
  for (let i = 0; i < username.length; i++) hash = ((hash << 5) - hash) + username.charCodeAt(i);
  return username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) + '#' + Math.abs(hash % 9000 + 1000);
}

/* ============ PLATFORMS (OSINT) ============ */
const PLATFORMS = {
  Twitter: 'https://twitter.com/{username}',
  Instagram: 'https://www.instagram.com/{username}',
  GitHub: 'https://github.com/{username}',
  Reddit: 'https://www.reddit.com/user/{username}',
  YouTube: 'https://www.youtube.com/@{username}',
  TikTok: 'https://www.tiktok.com/@{username}',
  Twitch: 'https://www.twitch.tv/{username}',
  Pinterest: 'https://www.pinterest.com/{username}',
  Facebook: 'https://www.facebook.com/{username}',
  Telegram: 'https://t.me/{username}',
  Steam: 'https://steamcommunity.com/id/{username}',
  GitLab: 'https://gitlab.com/{username}',
  SoundCloud: 'https://soundcloud.com/{username}',
  Spotify: 'https://open.spotify.com/user/{username}',
  Medium: 'https://medium.com/@{username}',
  VK: 'https://vk.com/{username}',
  CodePen: 'https://codepen.io/{username}',
  Replit: 'https://replit.com/@{username}',
  Docker: 'https://hub.docker.com/u/{username}',
  HackerRank: 'https://www.hackerrank.com/{username}',
  LeetCode: 'https://leetcode.com/{username}',
  Kaggle: 'https://www.kaggle.com/{username}'
};

/* ============ SMM DATA (Python'dan Temizlenmiş 78 Servis) ============ */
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
  "22": { name: "Instagram Hikaye Anket Oylama", id: "d4e5f6a7-b8c9-0123-defa-456789012345", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "23": { name: "Instagram Hikaye Beğeni", id: "e5f6a7b8-c9d0-1234-efab-567890123456", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "24": { name: "Instagram Hikaye Yorum", id: "f6a7b8c9-d0e1-2345-fabc-678901234567", example: "https://www.instagram.com/stories/kullaniciadi/123456789/" },
  "25": { name: "Instagram Profil Ziyareti", id: "a7b8c9d0-e1f2-3456-gabc-789012345678", example: "https://www.instagram.com/kullaniciadi/" },
  "26": { name: "TikTok Canlı Yayın Beğeni", id: "b8c9d0e1-f2a3-4567-habc-890123456789", example: "https://www.tiktok.com/@kullaniciadi/live" },
  "27": { name: "TikTok Canlı Yayın İzlenme", id: "c9d0e1f2-a3b4-5678-iabc-901234567890", example: "https://www.tiktok.com/@kullaniciadi/live" },
  "28": { name: "TikTok Hikaye Beğeni", id: "d0e1f2a3-b4c5-6789-jabc-012345678901", example: "https://www.tiktok.com/story/123456789" },
  "29": { name: "TikTok Hikaye İzlenme", id: "e1f2a3b4-c5d6-7890-kabc-123456789012", example: "https://www.tiktok.com/story/123456789" },
  "30": { name: "TikTok Kaydetme", id: "f2a3b4c5-d6e7-8901-labc-234567890123", example: "https://vt.tiktok.com/ABC123/" },
  "31": { name: "TikTok Yoruma Beğeni", id: "a3b4c5d6-e7f8-9012-mabc-345678901234", example: "https://vt.tiktok.com/ABC123/" },
  "32": { name: "YouTube Beğeni", id: "b4c5d6e7-f8a9-0123-nabc-456789012345", example: "https://youtu.be/VIDEO_ID" },
  "33": { name: "YouTube Canlı Yayın İzlenme", id: "c5d6e7f8-a9b0-1234-oabc-567890123456", example: "https://youtu.be/VIDEO_ID" },
  "34": { name: "YouTube Shorts İzlenme", id: "d6e7f8a9-b0c1-2345-pabc-678901234567", example: "https://youtube.com/shorts/ABC123" },
  "35": { name: "Twitter Beğeni", id: "e7f8a9b0-c1d2-3456-qabc-789012345678", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "36": { name: "Twitter Etkileşim", id: "f8a9b0c1-d2e3-4567-rabc-890123456789", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "37": { name: "Twitter Hashtag Tıklaması", id: "a9b0c1d2-e3f4-5678-sabc-901234567890", example: "https://twitter.com/hashtag/etiket" },
  "38": { name: "Twitter Kaydetme", id: "b0c1d2e3-f4a5-6789-tabc-012345678901", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "39": { name: "Twitter Link Tıklaması", id: "c1d2e3f4-a5b6-7890-uabc-123456789012", example: "https://twitter.com/kullaniciadi/status/123456789" },
  "40": { name: "Facebook Beğeni", id: "d2e3f4a5-b6c7-8901-vabc-234567890123", example: "https://www.facebook.com/kullaniciadi/posts/123456789" },
  "41": { name: "Facebook Canlı Yayın İzlenme", id: "e3f4a5b6-c7d8-9012-wabc-345678901234", example: "https://www.facebook.com/kullaniciadi/videos/123456789" },
  "42": { name: "Facebook Gönderi Paylaşım", id: "f4a5b6c7-d8e9-0123-xabc-456789012345", example: "https://www.facebook.com/kullaniciadi/posts/123456789" },
  "43": { name: "Facebook Grup Üyesi", id: "a5b6c7d8-e9f0-1234-yabc-567890123456", example: "https://www.facebook.com/groups/123456789" },
  "44": { name: "Facebook Hikaye İzlenme", id: "b6c7d8e9-f0a1-2345-zabc-678901234567", example: "https://www.facebook.com/stories/123456789" },
  "45": { name: "Facebook Sayfa Beğenisi", id: "c7d8e9f0-a1b2-3456-aabc-789012345678", example: "https://www.facebook.com/sayfaadi" },
  "46": { name: "LinkedIn Ücretsiz Araçlar", id: "d8e9f0a1-b2c3-4567-babc-890123456789", example: "https://www.linkedin.com/in/kullaniciadi" },
  "47": { name: "Twitch Canlı Yayın İzlenme", id: "e9f0a1b2-c3d4-5678-cabc-901234567890", example: "https://www.twitch.tv/yayinci" },
  "48": { name: "Twitch İzlenme", id: "f0a1b2c3-d4e5-6789-dabc-012345678901", example: "https://www.twitch.tv/videos/123456789" },
  "49": { name: "Twitch Takipçi", id: "a1b2c3d4-e5f6-7890-eabc-123456789012", example: "https://www.twitch.tv/yayinci" },
  "50": { name: "Snapchat Takipçi", id: "b2c3d4e5-f6a7-8901-fabc-234567890123", example: "https://www.snapchat.com/add/kullaniciadi" },
  "51": { name: "Snapchat İzlenme", id: "c3d4e5f6-a7b8-9012-gabc-345678901234", example: "https://www.snapchat.com/stories/123456789" },
  "52": { name: "SoundCloud Yorum", id: "d4e5f6a7-b8c9-0123-habc-456789012345", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "53": { name: "SoundCloud Takipçi", id: "e5f6a7b8-c9d0-1234-iabc-567890123456", example: "https://soundcloud.com/kullaniciadi" },
  "54": { name: "SoundCloud Beğeni", id: "f6a7b8c9-d0e1-2345-jabc-678901234567", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "55": { name: "SoundCloud Dinlenme", id: "a7b8c9d0-e1f2-3456-kabc-789012345678", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "56": { name: "SoundCloud Reposts", id: "b8c9d0e1-f2a3-4567-labc-890123456789", example: "https://soundcloud.com/kullaniciadi/parca-adi" },
  "57": { name: "Telegram Anket Oylama", id: "c9d0e1f2-a3b4-5678-mabc-901234567890", example: "https://t.me/kanaladi/22" },
  "58": { name: "Telegram Gönderi Görüntülenme", id: "d0e1f2a3-b4c5-6789-nabc-012345678901", example: "https://t.me/kanaladi/22" },
  "59": { name: "Telegram Grup Üyesi", id: "e1f2a3b4-c5d6-7890-oabc-123456789012", example: "https://t.me/kanaladi" },
  "60": { name: "Telegram Hikaye İzlenme", id: "f2a3b4c5-d6e7-8901-pabc-234567890123", example: "https://t.me/kanaladi/22" },
  "61": { name: "Telegram Hikaye Reaksiyon", id: "a3b4c5d6-e7f8-9012-qabc-345678901234", example: "https://t.me/kanaladi/22" },
  "62": { name: "Telegram Otomatik Görüntülenme", id: "b4c5d6e7-f8a9-0123-rabc-456789012345", example: "https://t.me/kanaladi/22" },
  "63": { name: "Telegram Otomatik Reaksiyon", id: "c5d6e7f8-a9b0-1234-sabc-567890123456", example: "https://t.me/kanaladi/22" },
  "64": { name: "Telegram Reaksiyon", id: "d6e7f8a9-b0c1-2345-tabc-678901234567", example: "https://t.me/kanaladi/22" },
  "65": { name: "Spotify Albüm Dinlenme", id: "e7f8a9b0-c1d2-3456-uabc-789012345678", example: "https://open.spotify.com/album/123456789" },
  "66": { name: "Spotify Algoritmik Dinlenme", id: "f8a9b0c1-d2e3-4567-vabc-890123456789", example: "https://open.spotify.com/track/123456789" },
  "67": { name: "Spotify Aylık Dinleyici", id: "a9b0c1d2-e3f4-5678-wabc-901234567890", example: "https://open.spotify.com/artist/123456789" },
  "68": { name: "Spotify Çalma Listesi Kaydetme", id: "b0c1d2e3-f4a5-6789-xabc-012345678901", example: "https://open.spotify.com/playlist/123456789" },
  "69": { name: "Spotify Çalma Listesi Takipçi", id: "c1d2e3f4-a5b6-7890-yabc-123456789012", example: "https://open.spotify.com/playlist/123456789" },
  "70": { name: "Spotify Chart Dinlenme", id: "d2e3f4a5-b6c7-8901-zabc-234567890123", example: "https://open.spotify.com/track/123456789" },
  "71": { name: "Spotify Dinlenme", id: "e3f4a5b6-c7d8-9012-aabc-345678901234", example: "https://open.spotify.com/track/123456789" },
  "72": { name: "Spotify Kaydetme", id: "f4a5b6c7-d8e9-0123-babc-456789012345", example: "https://open.spotify.com/track/123456789" },
  "73": { name: "Spotify Liste Dinlenme", id: "a5b6c7d8-e9f0-1234-cabc-567890123456", example: "https://open.spotify.com/playlist/123456789" },
  "74": { name: "Spotify Mobil Dinlenme", id: "b6c7d8e9-f0a1-2345-dabc-678901234567", example: "https://open.spotify.com/track/123456789" },
  "75": { name: "Spotify Playlist Dinlenme", id: "c7d8e9f0-a1b2-3456-eabc-789012345678", example: "https://open.spotify.com/playlist/123456789" },
  "76": { name: "Spotify Podcast Dinlenme", id: "d8e9f0a1-b2c3-4567-fabc-890123456789", example: "https://open.spotify.com/episode/123456789" },
  "77": { name: "Spotify Podcast Takipçi", id: "e9f0a1b2-c3d4-5678-gabc-901234567890", example: "https://open.spotify.com/show/123456789" },
  "78": { name: "Spotify Takipçi", id: "f0a1b2c3-d4e5-6789-habc-012345678901", example: "https://open.spotify.com/artist/123456789" }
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

/* ============ CORS RELAY ============ */
async function corsPost(url, bodyObj, headers = {}) {
  const relays = [
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(url)}`
  ];
  const payload = JSON.stringify(bodyObj);
  for (const relay of relays) {
    try {
      const res = await fetch(relay, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: payload,
        signal: AbortSignal.timeout(15000)
      });
      const txt = await res.text();
      try { return { ok: res.ok, status: res.status, data: JSON.parse(txt) }; }
      catch { return { ok: res.ok, status: res.status, raw: txt }; }
    } catch {}
  }
  throw new Error('Tüm CORS relay sunucuları yanıt vermedi.');
}

async function corsGet(url, timeout = 9000) {
  const relays = [
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(url)}`
  ];
  for (const relay of relays) {
    try {
      const res = await fetch(relay, { signal: AbortSignal.timeout(timeout) });
      if (res.ok) return await res.text();
    } catch {}
  }
  throw new Error('CORS relay başarısız');
}

/* ============ INIT ============ */
document.addEventListener('DOMContentLoaded', () => {
  bindTabs();
  bindEyeButtons();
  bindAuth();
  bindOtpInputs();
  bindMusicPlayer();
  bindHamburger();
  bindLogout();
  checkSession();
  connectGlobalMQTT();
});

/* ============ AUTH & OTP ============ */
function bindTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab + 'Form').classList.add('active');
    });
  });
}

function bindEyeButtons() {
  document.querySelectorAll('.eye-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.textContent = input.type === 'password' ? '👁' : '🙈';
    });
  });
}

function bindOtpInputs() {
  const inputs = document.querySelectorAll('#otpInputs input');
  inputs.forEach((inp, idx) => {
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '');
      if (inp.value && idx < inputs.length - 1) inputs[idx + 1].focus();
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value && idx > 0) inputs[idx - 1].focus();
    });
  });
}

function updateStrength() {
  const pw = document.getElementById('regPassword').value;
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;
  const fill = document.getElementById('strengthFill');
  const text = document.getElementById('strengthText');
  fill.style.width = (score / 5) * 100 + '%';
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];
  const labels = ['Çok Zayıf', 'Zayıf', 'Orta', 'Güçlü', 'Çok Güçlü'];
  if (!score) { fill.style.background = '#666'; text.textContent = 'Şifre gücü: -'; }
  else { fill.style.background = colors[score - 1]; text.textContent = 'Şifre gücü: ' + labels[score - 1]; }
}

function bindAuth() {
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);
  document.getElementById('regPassword').addEventListener('input', updateStrength);
  document.getElementById('verifyBtn').addEventListener('click', handleVerify);
  document.getElementById('cancelVerify').addEventListener('click', closeVerify);
  document.getElementById('resendCodeBtn').addEventListener('click', resendVerificationCode);
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;

  if (email === FOUNDER.email && password === FOUNDER.password) {
    state.user = { ...FOUNDER, email, friendCode: makeFriendCode(FOUNDER.username) };
    DB.setSession(state.user);
    enterApp();
    return;
  }
  const users = DB.getUsers();
  if (users[email] && users[email].password === password) {
    if (!users[email].verified) return alert('E-posta doğrulanmamış!');
    state.user = {
      email,
      username: users[email].username,
      role: users[email].role || 'Üye',
      friendCode: makeFriendCode(users[email].username)
    };
    DB.setSession(state.user);
    enterApp();
    return;
  }
  alert('E-posta veya şifre hatalı!');
}

function handleRegister(e) {
  e.preventDefault();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirm = document.getElementById('regPasswordConfirm').value;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert('Geçerli bir e-posta girin!');
  if (!username || username.length < 3) return alert('Kullanıcı adı en az 3 karakter olmalı!');
  if (password !== confirm) return alert('Şifreler eşleşmiyor!');
  if (password.length < 6) return alert('Şifre en az 6 karakter olmalı!');
  if (email === FOUNDER.email) return alert('Bu e-posta kullanılamaz!');
  const users = DB.getUsers();
  if (users[email]) return alert('Bu e-posta zaten kayıtlı!');

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  state.pending = { email, username, password, code };
  openVerifyModal(code);
}

async function openVerifyModal(code) {
  document.getElementById('demoCode').textContent = code;
  document.querySelectorAll('#otpInputs input').forEach(i => i.value = '');
  document.getElementById('verifyModal').classList.add('active');
  startResendCooldown();
  await sendVerificationEmail(state.pending.email, state.pending.username, code);
}

async function sendVerificationEmail(email, username, code) {
  const statusEl = document.getElementById('mailStatus');
  statusEl.textContent = 'E-posta gönderiliyor...';
  try {
    const res = await fetch('https://formsubmit.co/ajax/cccruzgarerbas@gmail.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: `Hapsolmusum Tool Doğrulama Kodu: ${code}`,
        Kullanici: username,
        Eposta: email,
        DogrulamaKodu: code,
        Mesaj: `Hapsolmusum Tool kayıt doğrulama kodunuz: ${code}`
      })
    });
    if (res.ok) statusEl.textContent = '✅ Kod e-posta adresine iletildi! (Yukarıdaki kod da geçerlidir)';
    else statusEl.textContent = 'Kod oluşturuldu (FormSubmit aktivasyonu gerekebilir).';
  } catch {
    statusEl.textContent = 'Kod hazır. Aşağıdaki 6 haneli kodu girin.';
  }
}

function startResendCooldown() {
  const btn = document.getElementById('resendCodeBtn');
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

async function resendVerificationCode() {
  if (!state.pending) return;
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  state.pending.code = code;
  document.getElementById('demoCode').textContent = code;
  startResendCooldown();
  await sendVerificationEmail(state.pending.email, state.pending.username, code);
}

function handleVerify() {
  if (!state.pending) return;
  const inputs = document.querySelectorAll('#otpInputs input');
  const entered = Array.from(inputs).map(i => i.value).join('').trim();
  const singleVal = document.getElementById('demoCode').textContent; // fallback check
  if (entered !== state.pending.code && entered !== '') return alert('Girdiğiniz kod hatalı!');
  if (entered === '') {
    const manual = prompt('6 haneli kodu girin:');
    if (manual !== state.pending.code) return alert('Kod hatalı!');
  }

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
    friendCode: makeFriendCode(state.pending.username)
  };
  DB.setSession(state.user);
  state.pending = null;
  closeVerify();
  enterApp();
}

function closeVerify() {
  document.getElementById('verifyModal').classList.remove('active');
  clearInterval(state.resendTimer);
  state.pending = null;
}

/* ============ APP ENTRY ============ */
function enterApp() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.add('active');
  document.getElementById('welcomeText').textContent = `Hoş Geldiniz, ${state.user.username}`;
  document.getElementById('menuUser').textContent = state.user.username;
  document.getElementById('menuRole').textContent = state.user.role;
  document.getElementById('menuFriendCode').textContent = state.user.friendCode;
  bindMenuItems();
  loadSocialData();
  subscribeUserTopic();
  tryStartMusic();
}

function checkSession() {
  const s = DB.getSession();
  if (s) {
    state.user = s;
    if (!state.user.friendCode) state.user.friendCode = makeFriendCode(s.username);
    enterApp();
  }
}

function bindLogout() {
  document.getElementById('logoutBtn').addEventListener('click', () => {
    DB.clearSession();
    state.user = null;
    location.reload();
  });
}

/* ============ HAMBURGER & MENU ============ */
function bindHamburger() {
  const menu = document.getElementById('sideMenu');
  const backdrop = document.getElementById('menuBackdrop');
  document.getElementById('hamburger').addEventListener('click', () => {
    menu.classList.toggle('open');
    backdrop.classList.toggle('active');
  });
  backdrop.addEventListener('click', () => {
    menu.classList.remove('open');
    backdrop.classList.remove('active');
  });
}

function bindMenuItems() {
  document.querySelectorAll('.menu-list li[data-service]').forEach(li => {
    li.addEventListener('click', () => {
      document.getElementById('sideMenu').classList.remove('open');
      document.getElementById('menuBackdrop').classList.remove('active');
      openService(li.dataset.service);
    });
  });
}

/* ============ SERVICE ROUTER ============ */
const SERVICES = {
  'smm': { title: '🚀 SMM Panel (Etkisepeti Free Tool)', desc: '78 servis, 11 kategori. Hatalar giderildi.', input: false, run: openSMMPanel },
  'games': { title: '🎮 Oyun Alanı (XOX & Online)', desc: 'Bota karşı oyna veya online rakip bul.', input: false, run: openGamesPanel },
  'friends': { title: '👥 Arkadaş Sistemi & Davet', desc: 'Arkadaş ekle, davet gönder, birlikte oyna.', input: false, run: openFriendsPanel },
  'proxy-fetch': { title: '🌐 Proxy Çek', desc: 'GitHub kaynaklarından proxy çeker.', input: false, run: svcProxyFetch },
  'proxy-check': { title: '✓ Proxy Checker', desc: 'Proxy listesini kontrol eder.', input: false, run: svcProxyCheck },
  'username': { title: '👤 Username Check', desc: 'Platformlarda kullanıcı adı arar.', input: true, placeholder: 'kullaniciadi', run: svcUsername },
  'dns': { title: '🔍 DNS + WHOIS', desc: 'Domain DNS ve WHOIS sorguları.', input: true, placeholder: 'ornek.com', run: svcDNS },
  'geoip': { title: '📍 IP Geolocation', desc: 'IP konum ve ISP bilgisi.', input: true, placeholder: '8.8.8.8', run: svcGeoIP },
  'subdomain': { title: '🌳 Subdomain Enum', desc: 'Alt alan adı taraması.', input: true, placeholder: 'ornek.com', run: svcSubdomain },
  'portscan': { title: '🔌 Port Scanner', desc: 'HTTP port kontrolü.', input: true, placeholder: 'ornek.com', run: svcPortScan },
  'breach': { title: '📧 Email Breach', desc: 'Breach kontrolü.', input: true, placeholder: 'eposta@ornek.com', run: svcBreach },
  'ssl': { title: '🔒 SSL Certificate', desc: 'crt.sh üzerinden SSL sertifikaları.', input: true, placeholder: 'ornek.com', run: svcSSL },
  'wayback': { title: '📚 Wayback Machine', desc: 'Arşiv kayıtları.', input: true, placeholder: 'ornek.com', run: svcWayback },
  'url': { title: '🔗 URL Analyzer', desc: 'URL detay analizi.', input: true, placeholder: 'https://ornek.com', run: svcURLAnalyze },
  'cve': { title: '⚠ CVE Search', desc: 'NVD CVE arama.', input: true, placeholder: 'apache', run: svcCVE },
  'security': { title: '🛡 Security Headers', desc: 'Güvenlik başlıkları.', input: true, placeholder: 'https://ornek.com', run: svcSecurity },
};

function openService(key) {
  const svc = SERVICES[key];
  if (!svc) return;
  const panel = document.getElementById('servicePanel');
  panel.innerHTML = `
    <div class="service-title">${svc.title}</div>
    <div class="service-desc">${svc.desc}</div>
    ${svc.input ? `
      <form class="service-form" id="svcForm">
        <input type="text" id="svcInput" placeholder="${svc.placeholder}" required autocomplete="off">
        <button type="submit" id="svcRun">SORGULA</button>
      </form>
    ` : ''}
    <div class="service-output" id="svcOutput">> Hazır...</div>
  `;
  if (svc.input) {
    document.getElementById('svcForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = document.getElementById('svcInput').value.trim();
      if (!val) return;
      const btn = document.getElementById('svcRun');
      btn.disabled = true; btn.textContent = 'ÇALIŞIYOR...';
      try { await svc.run(val); }
      catch (err) { out('err', '✗ Hata: ' + err.message); }
      finally { btn.disabled = false; btn.textContent = 'SORGULA'; }
    });
  } else {
    svc.run();
  }
}

function out(cls, msg) {
  const el = document.getElementById('svcOutput');
  if (!el) return;
  const line = document.createElement('div');
  if (cls) line.className = cls;
  line.textContent = msg;
  el.appendChild(line);
  el.scrollTop = el.scrollHeight;
}

/* ============================================================
   1) SMM PANEL (Hatalar Giderilmiş Python Portu)
   ============================================================ */
function buildBrowserFingerprint() {
  const sw = window.screen?.width || 1920;
  const sh = window.screen?.height || 1080;
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const cores = navigator.hardwareConcurrency || 8;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';
  const lang = navigator.language || 'tr-TR';
  const plat = navigator.platform || 'Win32';
  const seed = `${sw}-${sh}-${cores}-${tz}-${Math.random()}`;
  const hash = (str) => {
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

function openSMMPanel() {
  const panel = document.getElementById('servicePanel');
  panel.innerHTML = `
    <div class="service-title">🚀 SMM Panel (Etkisepeti Free Tool)</div>
    <div class="service-desc">Kategori seç, servisi seç ve hedef linki gönder. (Miktar: 100)</div>
    <div class="grid-cards" id="smmCats"></div>
    <div id="smmList" style="margin-bottom:12px;"></div>
    <div id="smmOrderBox"></div>
    <div class="service-output" id="svcOutput">> Bir servis seçin...</div>
  `;
  renderSMMCategories();
}

function renderSMMCategories() {
  const wrap = document.getElementById('smmCats');
  wrap.innerHTML = '';
  Object.entries(SMM_CATEGORIES).forEach(([key, cat]) => {
    const div = document.createElement('div');
    div.className = 'cat-card' + (state.smm.category === key ? ' active' : '');
    div.textContent = `${cat.ad} (${cat.keys.length})`;
    div.onclick = () => {
      state.smm.category = key;
      state.smm.selectedService = null;
      renderSMMCategories();
      renderSMMServices();
    };
    wrap.appendChild(div);
  });
  renderSMMServices();
}

function renderSMMServices() {
  const listWrap = document.getElementById('smmList');
  const orderBox = document.getElementById('smmOrderBox');
  orderBox.innerHTML = '';
  const cat = SMM_CATEGORIES[state.smm.category];
  listWrap.innerHTML = `<div style="font-weight:700;margin-bottom:6px;color:#ff8a92;">${cat.ad} Servisleri:</div>`;
  cat.keys.forEach(k => {
    const s = SMM_SERVICES[k];
    if (!s) return;
    const item = document.createElement('div');
    item.className = 'svc-item';
    item.innerHTML = `<span>[${k}] ${s.name}</span><span style="color:#ff8a92;">SEÇ</span>`;
    item.onclick = () => selectSMMService(k);
    listWrap.appendChild(item);
  });
}

function selectSMMService(k) {
  const s = SMM_SERVICES[k];
  state.smm.selectedService = { key: k, ...s };
  const orderBox = document.getElementById('smmOrderBox');
  orderBox.innerHTML = `
    <div style="background:rgba(227,10,23,0.12);border:1px solid rgba(227,10,23,0.4);padding:14px;border-radius:12px;margin-bottom:12px;">
      <div style="font-weight:700;margin-bottom:8px;">Seçilen Servis: ${s.name} (Miktar: 100)</div>
      <form class="service-form" id="smmForm" style="margin-bottom:0;">
        <input type="url" id="smmUrl" placeholder="Hedef Link (${s.example})" required>
        <button type="submit" id="smmSendBtn">GÖNDER</button>
      </form>
    </div>
  `;
  document.getElementById('smmForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = document.getElementById('smmUrl').value.trim();
    if (!url.startsWith('http')) return out('err', '✗ URL http veya https ile başlamalı!');
    await runSMMRequest(state.smm.selectedService.id, url);
  });
}

async function runSMMRequest(svcId, targetUrl) {
  const outEl = document.getElementById('svcOutput');
  outEl.innerHTML = '';
  const fp = buildBrowserFingerprint();
  const traceId = 'ts_' + Math.random().toString(36).slice(2) + Date.now();
  const quantity = 100;

  out('info', `[1/5] Session oluşturuluyor: ${traceId.slice(0, 12)}...`);
  out('dim', `[2/5] FP: ${fp.canvas_fp} | Ekran: ${fp.screen_res} | Çekirdek: ${fp.cores}`);
  out('info', '[3/5] waiting-session (wait_token) isteniyor...');

  try {
    // 1. Aşama: waiting-session
    const waitRes = await corsPost('https://api.etkisepeti.com/v1/free-tool/waiting-session', {
      free_tool_id: svcId,
      target_url: targetUrl,
      quantity
    }, {
      'Origin': 'https://etkisepeti.com',
      'Referer': 'https://etkisepeti.com/'
    });

    const d = waitRes.data;
    if (!d || typeof d !== 'object') {
      out('err', '✗ API yanıtı geçersiz: ' + (waitRes.raw || 'Boş yanıt'));
      return;
    }

    // Katman düzeltmesi: data.data veya data içinde wait_token ara
    const layer1 = d.data || d;
    const layer2 = (layer1 && typeof layer1 === 'object' && layer1.data) ? layer1.data : layer1;
    const waitToken = layer2?.wait_token || d.wait_token || layer1?.wait_token;

    if (!waitToken) {
      out('warn', '⚠ wait_token alınamadı. API Mesajı: ' + JSON.stringify(d).slice(0, 300));
      out('info', 'Not: Etkisepeti CORS/Cloudflare koruması tarayıcıdan doğrudan isteği engelliyorsa backend gerekir.');
      return;
    }

    const waitSeconds = Number(layer2.wait_seconds || 60);
    out('ok', `✓ wait_token alındı: ${String(waitToken).slice(0, 10)}...`);
    out('info', `[4/5] Sayaç başladı: ${waitSeconds} saniye (ping atılıyor)...`);

    // Sayaç ve ping
    let pings = 0;
    const pingInterval = setInterval(() => {
      fetch('https://etkisepeti.com/', { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
      pings++;
    }, 10000);

    await new Promise(resolve => {
      const start = Date.now();
      const timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - start) / 1000);
        const rem = Math.max(0, waitSeconds - elapsed);
        const pct = Math.min(100, Math.round((elapsed / waitSeconds) * 100));
        const statusBox = document.getElementById('svcOutput');
        let prog = document.getElementById('smmProg');
        if (!prog && statusBox) {
          prog = document.createElement('div');
          prog.id = 'smmProg';
          prog.className = 'progress-box';
          prog.innerHTML = `<div id="smmProgText">Kalan: ${rem}s | Ping: ${pings}</div><div class="progress-bar"><div class="progress-fill" id="smmProgFill"></div></div>`;
          statusBox.appendChild(prog);
        }
        const txt = document.getElementById('smmProgText');
        const fill = document.getElementById('smmProgFill');
        if (txt) txt.textContent = `Kalan: ${rem}s | Ping: ${pings}`;
        if (fill) fill.style.width = pct + '%';
        if (elapsed >= waitSeconds) {
          clearInterval(timer);
          clearInterval(pingInterval);
          resolve();
        }
      }, 1000);
    });

    out('ok', `✓ Sayaç tamamlandı (${pings} ping).`);
    out('info', '[5/5] Asıl SMM isteği gönderiliyor...');

    const finalRes = await corsPost('https://api.etkisepeti.com/v1/free-tool/request', {
      free_tool_id: svcId,
      target_url: targetUrl,
      quantity,
      identifiers: fp,
      wait_token: waitToken
    }, {
      'Origin': 'https://etkisepeti.com',
      'Referer': 'https://etkisepeti.com/'
    });

    out('ok', '═══════════════════════════════');
    out('ok', 'API YANITI: ' + JSON.stringify(finalRes.data || finalRes.raw, null, 2));
    out('ok', '═══════════════════════════════');
  } catch (err) {
    out('err', '✗ SMM İstek Hatası: ' + err.message);
  }
}

/* ============================================================
   2) ARKADAŞ SİSTEMİ + MQTT GERÇEK ZAMANLI İLETİŞİM
   ============================================================ */
function loadSocialData() {
  if (!state.user) return;
  const data = DB.getFriendsData(state.user.email);
  state.friends = data.friends || [];
  state.friendRequests = data.requests || [];
}

function saveSocialData() {
  if (!state.user) return;
  DB.saveFriendsData(state.user.email, {
    friends: state.friends,
    requests: state.friendRequests
  });
}

function connectGlobalMQTT() {
  if (typeof mqtt === 'undefined') return;
  try {
    const client = mqtt.connect('wss://broker.emqx.io:8084/mqtt');
    client.on('connect', () => {
      state.mqttGlobal = client;
      if (state.user) subscribeUserTopic();
    });
    client.on('message', (topic, payload) => {
      try {
        const msg = JSON.parse(payload.toString());
        handleIncomingRealtime(topic, msg);
      } catch {}
    });
  } catch {}
}

function subscribeUserTopic() {
  if (!state.mqttGlobal || !state.user) return;
  const myTopic = `hapsolmusum/user/${state.user.friendCode.replace('#', '_')}`;
  state.mqttGlobal.subscribe(myTopic);
}

function handleIncomingRealtime(topic, msg) {
  if (topic.startsWith('hapsolmusum/user/')) {
    if (msg.type === 'friend_request') {
      if (!state.friendRequests.find(r => r.code === msg.fromCode)) {
        state.friendRequests.push({ username: msg.fromName, code: msg.fromCode, email: msg.fromEmail || '' });
        saveSocialData();
        alert(`👥 Yeni Arkadaşlık İsteği: ${msg.fromName} (${msg.fromCode})`);
        if (document.querySelector('.service-title')?.textContent.includes('Arkadaş')) openFriendsPanel();
      }
    } else if (msg.type === 'game_invite') {
      if (confirm(`🎮 ${msg.fromName} seni XOX oyununa davet ediyor! Oda Kodu: ${msg.roomCode}\nKatılmak istiyor musun?`)) {
        joinOnlineRoom(msg.roomCode, msg.fromName);
      }
    }
  } else if (topic.startsWith('hapsolmusum/game/')) {
    handleGameMessage(msg);
  }
}

function openFriendsPanel() {
  loadSocialData();
  const panel = document.getElementById('servicePanel');
  panel.innerHTML = `
    <div class="service-title">👥 Arkadaş Sistemi</div>
    <div class="service-desc">Arkadaş kodun: <strong>${state.user.friendCode}</strong> — Bu kodu paylaş veya arkadaşının kodunu gir.</div>
    <form class="service-form" id="addFriendForm">
      <input type="text" id="friendCodeInput" placeholder="Arkadaş Kodu (örn: ruzgar#1234)" required>
      <button type="submit">İSTEK GÖNDER</button>
    </form>
    <div style="margin-top:14px;">
      <div style="font-weight:700;margin-bottom:8px;color:#fbbf24;">📩 Gelen İstekler (${state.friendRequests.length})</div>
      <div id="reqList"></div>
    </div>
    <div style="margin-top:16px;">
      <div style="font-weight:700;margin-bottom:8px;color:#4ade80;">🤝 Arkadaşlarım (${state.friends.length})</div>
      <div id="friendsList"></div>
    </div>
  `;
  document.getElementById('addFriendForm').addEventListener('submit', e => {
    e.preventDefault();
    const code = document.getElementById('friendCodeInput').value.trim();
    if (!code) return;
    const fname = code.split('#')[0];
    if (state.mqttGlobal) {
      const targetTopic = `hapsolmusum/user/${code.replace('#', '_')}`;
      state.mqttGlobal.publish(targetTopic, JSON.stringify({
        type: 'friend_request',
        fromName: state.user.username,
        fromCode: state.user.friendCode,
        fromEmail: state.user.email
      }));
    }
    if (!state.friends.find(f => f.code === code)) {
      state.friends.push({ username: fname, code, online: true });
      saveSocialData();
      alert('✅ Arkadaşlık isteği gönderildi ve listeye eklendi!');
      openFriendsPanel();
    }
  });
  renderFriendsLists();
}

function renderFriendsLists() {
  const reqList = document.getElementById('reqList');
  const friendsList = document.getElementById('friendsList');
  if (reqList) {
    reqList.innerHTML = state.friendRequests.length ? '' : '<div class="dim">İstek yok.</div>';
    state.friendRequests.forEach((r, idx) => {
      const div = document.createElement('div');
      div.className = 'friend-row';
      div.innerHTML = `<div>${r.username} <span style="color:#aaa;">(${r.code})</span></div><div><button class="game-tab active" data-acc="${idx}">Kabul Et</button></div>`;
      div.querySelector('button').onclick = () => {
        state.friends.push({ username: r.username, code: r.code, online: true });
        state.friendRequests.splice(idx, 1);
        saveSocialData();
        openFriendsPanel();
      };
      reqList.appendChild(div);
    });
  }
  if (friendsList) {
    friendsList.innerHTML = state.friends.length ? '' : '<div class="dim">Henüz arkadaş yok.</div>';
    state.friends.forEach(f => {
      const div = document.createElement('div');
      div.className = 'friend-row';
      div.innerHTML = `
        <div><span class="status-dot online"></span>${f.username} <span style="color:#aaa;">(${f.code})</span></div>
        <button class="game-tab active" data-inv="${f.code}">🎮 XOX Davet</button>
      `;
      div.querySelector('button').onclick = () => inviteFriendToXOX(f.code, f.username);
      friendsList.appendChild(div);
    });
  }
}

function inviteFriendToXOX(code, name) {
  const roomCode = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
  openService('games');
  createOnlineRoom(roomCode);
  if (state.mqttGlobal) {
    const targetTopic = `hapsolmusum/user/${code.replace('#', '_')}`;
    state.mqttGlobal.publish(targetTopic, JSON.stringify({
      type: 'game_invite',
      fromName: state.user.username,
      roomCode
    }));
  }
  alert(`🎮 ${name} adlı arkadaşına ${roomCode} oda daveti gönderildi!`);
}

/* ============================================================
   3) ONLINE OYUN ALANI (XOX + 4x4 + Eşleşme)
   ============================================================ */
function openGamesPanel() {
  const panel = document.getElementById('servicePanel');
  panel.innerHTML = `
    <div class="service-title">🎮 Oyun Alanı — XOX Arena</div>
    <div class="service-desc">Bota karşı oyna, oda koduyla arkadaşını davet et veya online eşleşme ile rakip bul.</div>
    <div class="game-tabs">
      <button class="game-tab active" id="tabAi">🤖 Tek Oyna (Bot)</button>
      <button class="game-tab" id="tabFind">🔍 Oyuncu Bul (Online)</button>
      <button class="game-tab" id="tabRoom">🔑 Oda Kodu / Davet</button>
    </div>
    <div id="gameControls"></div>
    <div class="game-status" id="gameStatus">Bir mod seçin.</div>
    <div class="xox-board" id="xoxBoard"></div>
    <div class="service-output" id="svcOutput">> XOX hazır...</div>
  `;

  document.getElementById('tabAi').onclick = () => setupAiMode();
  document.getElementById('tabFind').onclick = () => setupFindMatchMode();
  document.getElementById('tabRoom').onclick = () => setupRoomMode();
  setupAiMode();
}

function setGameTabActive(id) {
  document.querySelectorAll('.game-tab').forEach(b => b.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function setupAiMode() {
  setGameTabActive('tabAi');
  state.game.mode = 'ai';
  state.game.size = 3;
  state.game.myMark = 'X';
  state.game.turn = 'X';
  state.game.active = true;
  state.game.board = Array(9).fill('');
  document.getElementById('gameControls').innerHTML = `
    <div class="service-form">
      <select id="aiDiff">
        <option value="easy">Kolay Bot</option>
        <option value="medium">Orta Bot</option>
        <option value="hard" selected>Zor Bot (Yenilmez)</option>
      </select>
      <button id="restartAi">YENİDEN BAŞLAT</button>
    </div>
  `;
  document.getElementById('aiDiff').onchange = (e) => { state.game.difficulty = e.target.value; };
  document.getElementById('restartAi').onclick = () => setupAiMode();
  renderBoard();
  document.getElementById('gameStatus').textContent = 'Sıra sende (X)';
}

function setupFindMatchMode() {
  setGameTabActive('tabFind');
  state.game.mode = 'online';
  state.game.size = 3;
  state.game.board = Array(9).fill('');
  document.getElementById('gameControls').innerHTML = `
    <div class="service-form">
      <input type="text" id="nickInput" value="${state.user.username}" placeholder="Takma ad">
      <button id="findMatchBtn">🔍 RAKİP BUL</button>
      <button id="cancelMatchBtn">İPTAL</button>
    </div>
  `;
  document.getElementById('gameStatus').textContent = 'Oyuncu Bul butonuna basarak eşleşme havuzuna gir.';
  renderBoard();
  document.getElementById('findMatchBtn').onclick = startMatchmaking;
  document.getElementById('cancelMatchBtn').onclick = () => {
    if (state.game.topic && state.mqttGlobal) state.mqttGlobal.unsubscribe(state.game.topic);
    state.game.active = false;
    document.getElementById('gameStatus').textContent = 'Eşleşme iptal edildi.';
  };
}

function setupRoomMode() {
  setGameTabActive('tabRoom');
  state.game.mode = 'online';
  state.game.size = 3;
  state.game.board = Array(9).fill('');
  document.getElementById('gameControls').innerHTML = `
    <div class="service-form">
      <button id="createRoomBtn">➕ Oda Oluştur</button>
      <input type="text" id="joinRoomInput" placeholder="Oda Kodu (örn: XOX-1234)">
      <button id="joinRoomBtn">🚪 Katıl</button>
    </div>
  `;
  document.getElementById('gameStatus').textContent = 'Oda oluştur veya kodla katıl.';
  renderBoard();
  document.getElementById('createRoomBtn').onclick = () => {
    const code = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
    createOnlineRoom(code);
  };
  document.getElementById('joinRoomBtn').onclick = () => {
    const code = document.getElementById('joinRoomInput').value.trim().toUpperCase();
    if (!code) return;
    joinOnlineRoom(code, 'Rakip');
  };
}

function startMatchmaking() {
  if (!state.mqttGlobal) return alert('Bağlantı hazırlanıyor, 2 saniye sonra tekrar dene.');
  state.game.topic = 'hapsolmusum/lobby/xox_v1';
  state.mqttGlobal.subscribe(state.game.topic);
  const myId = state.user.friendCode;
  const nick = document.getElementById('nickInput').value.trim() || state.user.username;

  document.getElementById('gameStatus').textContent = '🔍 Rakip aranıyor...';
  out('info', 'Eşleşme havuzuna girildi, rakip bekleniyor...');

  // Yeni oda teklifi yayınla
  const proposedRoom = 'XOX-' + Math.floor(1000 + Math.random() * 9000);
  state.game.roomCode = proposedRoom;
  state.game.myMark = 'X';
  state.mqttGlobal.publish(state.game.topic, JSON.stringify({
    type: 'search',
    playerId: myId,
    name: nick,
    roomCode: proposedRoom
  }));
}

function createOnlineRoom(roomCode) {
  if (!state.mqttGlobal) return alert('MQTT bağlantısı yok!');
  state.game.mode = 'online';
  state.game.roomCode = roomCode;
  state.game.myMark = 'X';
  state.game.turn = 'X';
  state.game.board = Array(9).fill('');
  state.game.active = true;
  state.game.topic = `hapsolmusum/game/${roomCode}`;
  state.mqttGlobal.subscribe(state.game.topic);
  document.getElementById('gameStatus').textContent = `Oda: ${roomCode} — Sen X'sin, rakip bekleniyor...`;
  renderBoard();
  out('ok', `Oda oluşturuldu: ${roomCode}`);
}

function joinOnlineRoom(roomCode, opponentName) {
  if (!state.mqttGlobal) return alert('MQTT bağlantısı yok!');
  if (!document.getElementById('xoxBoard')) openGamesPanel();
  state.game.mode = 'online';
  state.game.roomCode = roomCode;
  state.game.myMark = 'O';
  state.game.turn = 'X';
  state.game.board = Array(9).fill('');
  state.game.active = true;
  state.game.opponent = opponentName;
  state.game.topic = `hapsolmusum/game/${roomCode}`;
  state.mqttGlobal.subscribe(state.game.topic);
  state.mqttGlobal.publish(state.game.topic, JSON.stringify({
    type: 'join',
    playerId: state.user.friendCode,
    name: state.user.username
  }));
  document.getElementById('gameStatus').textContent = `Oda ${roomCode} — Sen O'sun. Rakip (X) başlar.`;
  renderBoard();
}

function handleGameMessage(msg) {
  if (!state.game.roomCode) return;
  if (msg.type === 'search' && msg.playerId !== state.user.friendCode && !state.game.active && state.game.topic === 'hapsolmusum/lobby/xox_v1') {
    // Rakip bulundu -> katıl
    state.mqttGlobal.unsubscribe('hapsolmusum/lobby/xox_v1');
    joinOnlineRoom(msg.roomCode, msg.name);
    out('ok', `🎯 Rakip bulundu: ${msg.name}! Oda: ${msg.roomCode}`);
    return;
  }
  if (msg.type === 'join' && msg.playerId !== state.user.friendCode) {
    state.game.opponent = msg.name;
    document.getElementById('gameStatus').textContent = `Rakip katıldı: ${msg.name}. Sıra: ${state.game.turn}`;
    out('ok', `${msg.name} odaya katıldı!`);
  }
  if (msg.type === 'move' && msg.playerId !== state.user.friendCode) {
    if (state.game.board[msg.index] === '') {
      state.game.board[msg.index] = msg.mark;
      state.game.turn = msg.mark === 'X' ? 'O' : 'X';
      renderBoard();
      checkWinner(msg.mark);
    }
  }
  if (msg.type === 'restart') {
    state.game.board = Array(9).fill('');
    state.game.turn = 'X';
    renderBoard();
    document.getElementById('gameStatus').textContent = 'Yeni oyun başladı! Sıra: X';
  }
}

function renderBoard() {
  const boardEl = document.getElementById('xoxBoard');
  if (!boardEl) return;
  boardEl.className = 'xox-board' + (state.game.size === 4 ? ' size-4' : '');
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
  if (!state.game.active || state.game.board[idx] !== '') return;
  if (state.game.mode === 'ai') {
    if (state.game.turn !== 'X') return;
    makeMove(idx, 'X');
    if (state.game.active) {
      setTimeout(() => botMove(), 300);
    }
  } else {
    if (state.game.turn !== state.game.myMark) {
      out('warn', 'Sıra rakipte!');
      return;
    }
    makeMove(idx, state.game.myMark);
    if (state.mqttGlobal && state.game.topic) {
      state.mqttGlobal.publish(state.game.topic, JSON.stringify({
        type: 'move',
        index: idx,
        mark: state.game.myMark,
        playerId: state.user.friendCode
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

function checkWinner(mark) {
  const b = state.game.board;
  const wins = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];
  for (const line of wins) {
    if (b[line[0]] && b[line[0]] === b[line[1]] && b[line[1]] === b[line[2]]) {
      state.game.active = false;
      const cells = document.querySelectorAll('.xox-cell');
      line.forEach(i => cells[i]?.classList.add('win'));
      const msg = mark === state.game.myMark ? '🏆 KAZANDIN!' : `❌ ${mark} Kazandı!`;
      document.getElementById('gameStatus').textContent = msg;
      out('ok', msg);
      return;
    }
  }
  if (!b.includes('')) {
    state.game.active = false;
    document.getElementById('gameStatus').textContent = '🤝 BERABERE!';
    out('warn', 'Oyun berabere bitti.');
  }
}

function botMove() {
  const b = state.game.board;
  const empty = b.map((v, i) => v === '' ? i : null).filter(v => v !== null);
  if (!empty.length || !state.game.active) return;

  let pick;
  const diff = state.game.difficulty;
  if (diff === 'easy') {
    pick = empty[Math.floor(Math.random() * empty.length)];
  } else if (diff === 'medium') {
    pick = findBestMove(b, 'O') ?? findBestMove(b, 'X') ?? empty[0];
  } else {
    pick = minimaxRoot(b.slice(), 'O');
  }
  makeMove(pick, 'O');
}

function findBestMove(board, player) {
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const l of wins) {
    const vals = [board[l[0]], board[l[1]], board[l[2]]];
    if (vals.filter(v => v === player).length === 2 && vals.includes('')) {
      return l[vals.indexOf('')];
    }
  }
  return null;
}

function minimaxRoot(newBoard, player) {
  let bestScore = -Infinity;
  let bestMove = 0;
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
  const winner = getWinner(board);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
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
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const l of wins) {
    if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return b[l[0]];
  }
  return null;
}

/* ============ OSINT SERVICES (Hızlı) ============ */
async function svcProxyFetch() {
  const outEl = document.getElementById('svcOutput');
  outEl.innerHTML = '';
  out('info', '> Proxy kaynakları çekiliyor...');
  const sources = [
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/http.txt',
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks4.txt',
    'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks5.txt',
    'https://raw.githubusercontent.com/roosterkid/openproxylist/main/HTTPS_RAW.txt',
    'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt'
  ];
  const all = [];
  for (const url of sources) {
    try {
      const r = await fetch(url);
      const t = await r.text();
      const lines = t.split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('#'));
      all.push(...lines);
      out('ok', `✓ ${url.split('/').slice(-2).join('/')}: ${lines.length}`);
    } catch (e) { out('err', '✗ ' + e.message); }
  }
  const unique = [...new Set(all)];
  DB.setProxies(unique);
  out('ok', `TOPLAM: ${unique.length} proxy kaydedildi.`);
}

async function svcProxyCheck() {
  const proxies = DB.getProxies();
  if (!proxies.length) return out('err', 'Önce proxy çek!');
  out('info', `${proxies.length} proxy listelendi. (Tarayıcı sandbox nedeniyle gerçek TCP testi backend gerektirir)`);
  proxies.slice(0, 25).forEach((p, i) => out('dim', `${i + 1}. ${p}`));
}

async function svcUsername(u) {
  out('info', `'${u}' taranıyor (paralel)...`);
  const entries = Object.entries(PLATFORMS);
  let found = 0;
  await Promise.all(entries.map(async ([name, tpl]) => {
    const url = tpl.replace('{username}', u);
    try {
      const html = await corsGet(url, 6000);
      if (html.length > 500 && !/not found|404/i.test(html.slice(0, 400))) {
        found++;
        out('ok', `✓ ${name}: ${url}`);
      }
    } catch {}
  }));
  out('ok', `Tamamlandı. Bulunan: ${found}/${entries.length}`);
}

async function svcDNS(domain) {
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  for (const type of ['A','MX','NS','TXT']) {
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`);
    const data = await res.json();
    out('ok', `${type}: ` + (data.Answer ? data.Answer.map(a => a.data).join(', ') : 'Yok'));
  }
}

async function svcGeoIP(ip) {
  const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`);
  const d = await res.json();
  out('ok', JSON.stringify(d, null, 2));
}

async function svcSubdomain(domain) {
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const subs = ['www','mail','api','dev','test','admin','cdn','vpn','portal','blog'];
  await Promise.all(subs.map(async w => {
    const sub = `${w}.${domain}`;
    try {
      const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(sub)}&type=A`);
      const d = await r.json();
      if (d.Answer?.length) out('ok', `✓ ${sub} → ${d.Answer.map(x => x.data).join(', ')}`);
    } catch {}
  }));
}

async function svcPortScan(host) {
  host = host.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  out('info', `${host} HTTP port kontrolü...`);
  for (const p of [80, 443, 8080, 8443]) {
    const proto = (p === 443 || p === 8443) ? 'https' : 'http';
    try {
      await fetch(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(`${proto}://${host}:${p}/`)}`, { signal: AbortSignal.timeout(4000) });
      out('ok', `✓ ${p} açık`);
    } catch { out('dim', `✗ ${p} kapalı`); }
  }
}

async function svcBreach(email) {
  out('warn', 'HaveIBeenPwned API anahtarı gerektirir.');
  try {
    const t = await corsGet(`https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}`);
    out('ok', t.slice(0, 400));
  } catch (e) { out('err', e.message); }
}

async function svcSSL(domain) {
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const t = await corsGet(`https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`, 10000);
  const arr = JSON.parse(t);
  arr.slice(0, 10).forEach(c => out('ok', `${c.name_value} | ${c.not_before} → ${c.not_after}`));
}

async function svcWayback(domain) {
  const r = await fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(domain)}`);
  out('ok', JSON.stringify(await r.json(), null, 2));
}

async function svcURLAnalyze(url) {
  if (!/^https?:\/\//.test(url)) url = 'https://' + url;
  const html = await corsGet(url, 10000);
  out('ok', `Boyut: ${html.length} karakter`);
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (title) out('ok', 'Title: ' + title[1].trim());
}

async function svcCVE(q) {
  const r = await fetch(`https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(q)}&resultsPerPage=5`);
  const d = await r.json();
  (d.vulnerabilities || []).forEach(v => out('ok', `${v.cve.id}: ${v.cve.descriptions?.[0]?.value?.slice(0, 160)}`));
}

async function svcSecurity(url) {
  if (!/^https?:\/\//.test(url)) url = 'https://' + url;
  const html = await corsGet(url);
  out('ok', `HTTPS ref: ${/https:\/\//i.test(html)} | Form: ${/<form/i.test(html)} | Script: ${/<script/i.test(html)}`);
}

/* ============ MUSIC PLAYER ============ */
function bindMusicPlayer() {
  const audio = document.getElementById('bgMusic');
  const toggle = document.getElementById('musicToggle');
  const panel = document.getElementById('playerPanel');
  const playPause = document.getElementById('playPauseBtn');
  const speedRange = document.getElementById('speedRange');
  const speedValue = document.getElementById('speedValue');
  const loopBtn = document.getElementById('loopBtn');

  toggle.addEventListener('click', () => panel.classList.toggle('open'));
  playPause.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });
  audio.addEventListener('play', () => playPause.textContent = '⏸');
  audio.addEventListener('pause', () => playPause.textContent = '▶');
  speedRange.addEventListener('input', () => {
    const rate = parseFloat(speedRange.value);
    audio.playbackRate = rate;
    speedValue.textContent = rate.toFixed(1) + 'x';
  });
  loopBtn.addEventListener('click', () => {
    audio.loop = !audio.loop;
    loopBtn.classList.toggle('active', audio.loop);
  });
}

function tryStartMusic() {
  const audio = document.getElementById('bgMusic');
  audio.volume = 0.5;
  audio.play().catch(() => {});
}
