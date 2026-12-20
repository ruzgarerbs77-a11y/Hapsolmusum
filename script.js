/* ============================================
   MULTI TOOL v2.1 - Web Edition
   made by 8cu9
   ============================================ */

const state = {
  user: null,
  pending: null,
  proxies: [],
};

/* ============ STORAGE ============ */
const DB = {
  getUsers() {
    try { return JSON.parse(localStorage.getItem('mt_users') || '{}'); }
    catch { return {}; }
  },
  saveUsers(u) { localStorage.setItem('mt_users', JSON.stringify(u)); },
  getSession() {
    try { return JSON.parse(localStorage.getItem('mt_session') || 'null'); }
    catch { return null; }
  },
  setSession(s) { localStorage.setItem('mt_session', JSON.stringify(s)); },
  clearSession() { localStorage.removeItem('mt_session'); },
  getProxies() {
    try { return JSON.parse(localStorage.getItem('mt_proxies') || '[]'); }
    catch { return []; }
  },
  setProxies(p) { localStorage.setItem('mt_proxies', JSON.stringify(p)); },
};

const FOUNDER = {
  email: 'cccruzgarerbas@gmail.com',
  password: 'ruzgar14',
  username: '8cu9',
  role: 'Yetkili Kurucu',
};

/* ============ PROXY SOURCES ============ */
const PROXY_SOURCES = {
  'HTTP':   'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/http.txt',
  'HTTPS':  'https://raw.githubusercontent.com/Thordata/awesome-free-proxy-list/main/proxies/https.txt',
  'SOCKS4': 'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks4.txt',
  'SOCKS5': 'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies/socks5.txt',
  'ALL1':   'https://raw.githubusercontent.com/komutan234/Proxy-List-Free/main/proxies.txt',
  'ALL2':   'https://raw.githubusercontent.com/ThuongHuu/Proxy-list/main/proxy.txt',
  'ALL3':   'https://raw.githubusercontent.com/roosterkid/openproxylist/main/HTTPS_RAW.txt',
  'ALL4':   'https://raw.githubusercontent.com/mertguvencli/http-proxy-list/main/proxy-list/data.txt',
  'ALL5':   'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt',
};

/* ============ PLATFORMS (60+) ============ */
const PLATFORMS = {
  Twitter: 'https://twitter.com/{username}',
  Instagram: 'https://www.instagram.com/{username}',
  GitHub: 'https://github.com/{username}',
  Reddit: 'https://www.reddit.com/user/{username}',
  YouTube: 'https://www.youtube.com/@{username}',
  TikTok: 'https://www.tiktok.com/@{username}',
  Twitch: 'https://www.twitch.tv/{username}',
  Pinterest: 'https://www.pinterest.com/{username}',
  Tumblr: 'https://{username}.tumblr.com',
  Facebook: 'https://www.facebook.com/{username}',
  LinkedIn: 'https://www.linkedin.com/in/{username}',
  Spotify: 'https://open.spotify.com/user/{username}',
  Telegram: 'https://t.me/{username}',
  Medium: 'https://medium.com/@{username}',
  DeviantArt: 'https://www.deviantart.com/{username}',
  Snapchat: 'https://www.snapchat.com/add/{username}',
  VK: 'https://vk.com/{username}',
  Pastebin: 'https://pastebin.com/u/{username}',
  HackerNews: 'https://news.ycombinator.com/user?id={username}',
  Keybase: 'https://keybase.io/{username}',
  Replit: 'https://replit.com/@{username}',
  CodePen: 'https://codepen.io/{username}',
  npm: 'https://www.npmjs.com/~{username}',
  PyPI: 'https://pypi.org/user/{username}',
  Docker: 'https://hub.docker.com/u/{username}',
  GitLab: 'https://gitlab.com/{username}',
  Bitbucket: 'https://bitbucket.org/{username}',
  SoundCloud: 'https://soundcloud.com/{username}',
  Mixcloud: 'https://www.mixcloud.com/{username}',
  LastFM: 'https://www.last.fm/user/{username}',
  Patreon: 'https://www.patreon.com/{username}',
  Fiverr: 'https://www.fiverr.com/{username}',
  Quora: 'https://www.quora.com/profile/{username}',
  'Dev.to': 'https://dev.to/{username}',
  Hashnode: 'https://hashnode.com/@{username}',
  WordPress: 'https://{username}.wordpress.com',
  Blogger: 'https://{username}.blogspot.com',
  Vimeo: 'https://vimeo.com/{username}',
  Dribbble: 'https://dribbble.com/{username}',
  Behance: 'https://www.behance.net/{username}',
  ProductHunt: 'https://www.producthunt.com/@{username}',
  HackTheBox: 'https://www.hackthebox.com/profile/{username}',
  TryHackMe: 'https://tryhackme.com/p/{username}',
  Steam: 'https://steamcommunity.com/id/{username}',
  Mastodon: 'https://mastodon.social/@{username}',
  HackerRank: 'https://www.hackerrank.com/{username}',
  LeetCode: 'https://leetcode.com/{username}',
  Kaggle: 'https://www.kaggle.com/{username}',
  Codeforces: 'https://codeforces.com/profile/{username}',
  HuggingFace: 'https://huggingface.co/{username}',
  Bitly: 'https://bitly.com/u/{username}',
  Gravatar: 'https://gravatar.com/{username}',
  Flickr: 'https://www.flickr.com/people/{username}',
  SlideShare: 'https://www.slideshare.net/{username}',
  Issuu: 'https://issuu.com/{username}',
  SlideServe: 'https://www.slideserve.com/{username}',
  AngelList: 'https://angel.co/u/{username}',
  ProductHunt2: 'https://www.producthunt.com/@/{username}',
  Kickstarter: 'https://www.kickstarter.com/profile/{username}',
  Indiegogo: 'https://www.indiegogo.com/individuals/{username}',
  Goodreads: 'https://www.goodreads.com/{username}',
  Letterboxd: 'https://letterboxd.com/{username}',
  MyAnimeList: 'https://myanimelist.net/profile/{username}',
  AniList: 'https://anilist.co/user/{username}',
  Archive: 'https://archive.org/details/@{username}',
};

/* ============ CORS PROXY RELAY ============ */
async function corsFetch(url, timeout = 9000) {
  const relays = [
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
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
  bindMusicPlayer();
  bindHamburger();
  bindLogout();
  checkSession();
});

/* ============ TABS ============ */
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

/* ============ EYE TOGGLE ============ */
function bindEyeButtons() {
  document.querySelectorAll('.eye-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.textContent = input.type === 'password' ? '👁' : '🙈';
    });
  });
}

/* ============ AUTH ============ */
function bindAuth() {
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);
  document.getElementById('regPassword').addEventListener('input', updateStrength);
  document.getElementById('verifyBtn').addEventListener('click', handleVerify);
  document.getElementById('cancelVerify').addEventListener('click', closeVerify);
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
  const pct = (score / 5) * 100;
  fill.style.width = pct + '%';

  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];
  const labels = ['Çok Zayıf', 'Zayıf', 'Orta', 'Güçlü', 'Çok Güçlü'];

  if (score === 0) {
    fill.style.background = '#666';
    text.textContent = 'Şifre gücü: -';
  } else {
    fill.style.background = colors[score - 1];
    text.textContent = 'Şifre gücü: ' + labels[score - 1];
  }
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;

  if (email === FOUNDER.email && password === FOUNDER.password) {
    state.user = { ...FOUNDER, email };
    DB.setSession(state.user);
    enterApp();
    return;
  }

  const users = DB.getUsers();
  if (users[email]) {
    if (users[email].password === password) {
      if (!users[email].verified) return alert('E-posta doğrulanmamış!');
      state.user = { email, ...users[email] };
      DB.setSession(state.user);
      enterApp();
      return;
    }
  }
  alert('E-posta veya şifre hatalı!');
}

function handleRegister(e) {
  e.preventDefault();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirm = document.getElementById('regPasswordConfirm').value;

  if (!email || !username || !password) return alert('Tüm alanları doldurun!');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert('Geçerli bir e-posta girin!');
  if (password !== confirm) return alert('Şifreler eşleşmiyor!');
  if (password.length < 6) return alert('Şifre en az 6 karakter olmalı!');
  if (email === FOUNDER.email) return alert('Bu e-posta kullanılamaz!');

  const users = DB.getUsers();
  if (users[email]) return alert('Bu e-posta zaten kayıtlı!');

  const code = Math.floor(100000 + Math.random() * 900000).toString();
  state.pending = { email, username, password, code };

  document.getElementById('demoCode').textContent = code;
  document.getElementById('verifyCode').value = '';
  document.getElementById('verifyModal').classList.add('active');
}

function handleVerify() {
  if (!state.pending) return;
  const input = document.getElementById('verifyCode').value.trim();
  if (input !== state.pending.code) return alert('Kod hatalı!');

  const users = DB.getUsers();
  users[state.pending.email] = {
    username: state.pending.username,
    password: state.pending.password,
    role: 'Üye',
    verified: true,
    createdAt: Date.now(),
  };
  DB.saveUsers(users);

  state.user = { email: state.pending.email, ...users[state.pending.email] };
  DB.setSession(state.user);
  state.pending = null;
  closeVerify();
  enterApp();
}

function closeVerify() {
  document.getElementById('verifyModal').classList.remove('active');
  state.pending = null;
}

/* ============ APP ENTRY ============ */
function enterApp() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.add('active');
  document.getElementById('welcomeText').textContent = `Hoş Geldiniz, ${state.user.username}`;
  document.getElementById('menuUser').textContent = state.user.username;
  document.getElementById('menuRole').textContent = state.user.role;
  bindMenuItems();
  tryStartMusic();
}

function checkSession() {
  const s = DB.getSession();
  if (s) {
    state.user = s;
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

/* ============ HAMBURGER ============ */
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
  document.querySelectorAll('.menu-list li').forEach(li => {
    li.addEventListener('click', () => {
      document.getElementById('sideMenu').classList.remove('open');
      document.getElementById('menuBackdrop').classList.remove('active');
      openService(li.dataset.service);
    });
  });
}

/* ============ SERVICES ============ */
const SERVICES = {
  'proxy-fetch': {
    title: '🌐 Proxy Çek',
    desc: 'GitHub\'dan 5+ kaynaktan proxy çeker (HTTP/HTTPS/SOCKS4/SOCKS5).',
    input: false,
    run: svcProxyFetch,
  },
  'proxy-check': {
    title: '✓ Proxy Checker',
    desc: 'Proxy\'leri test eder. (Tarayıcıdan gerçek test yapılamaz - backend gerekir)',
    input: false,
    run: svcProxyCheck,
  },
  'username': {
    title: '👤 Username Check',
    desc: '60+ platformda kullanıcı adı arar.',
    input: true,
    placeholder: 'Kullanıcı adı',
    run: svcUsername,
  },
  'dns': {
    title: '🔍 DNS + WHOIS',
    desc: 'Domain DNS kayıtları ve WHOIS bilgileri.',
    input: true,
    placeholder: 'ornek.com',
    run: svcDNS,
  },
  'geoip': {
    title: '📍 IP Geolocation',
    desc: 'IP adresi lokasyon, ISP ve ASN bilgileri.',
    input: true,
    placeholder: '8.8.8.8',
    run: svcGeoIP,
  },
  'subdomain': {
    title: '🌳 Subdomain Enum',
    desc: 'Alt alan adlarını bulur.',
    input: true,
    placeholder: 'ornek.com',
    run: svcSubdomain,
  },
  'portscan': {
    title: '🔌 Port Scanner',
    desc: 'HTTP tabanlı port taraması (sınırlı, CORS relay ile).',
    input: true,
    placeholder: 'ornek.com',
    run: svcPortScan,
  },
  'breach': {
    title: '📧 Email Breach',
    desc: 'HaveIBeenPwned breach kontrolü (API key gerekli).',
    input: true,
    placeholder: 'eposta@ornek.com',
    run: svcBreach,
  },
  'ssl': {
    title: '🔒 SSL Certificate',
    desc: 'SSL sertifika bilgileri (crt.sh üzerinden).',
    input: true,
    placeholder: 'ornek.com',
    run: svcSSL,
  },
  'wayback': {
    title: '📚 Wayback Machine',
    desc: 'Domain arşiv kayıtları.',
    input: true,
    placeholder: 'ornek.com',
    run: svcWayback,
  },
  'url': {
    title: '🔗 URL Analyzer',
    desc: 'URL detaylı analizi.',
    input: true,
    placeholder: 'https://ornek.com',
    run: svcURLAnalyze,
  },
  'cve': {
    title: '⚠ CVE Search',
    desc: 'Güvenlik açığı arama (NVD).',
    input: true,
    placeholder: 'apache',
    run: svcCVE,
  },
  'security': {
    title: '🛡 Security Headers',
    desc: 'Güvenlik başlıklarını kontrol eder.',
    input: true,
    placeholder: 'https://ornek.com',
    run: svcSecurity,
  },
};

function openService(key) {
  const svc = SERVICES[key];
  if (!svc) return;

  const panel = document.getElementById('servicePanel');
  panel.innerHTML = `
    <div class="service-title">${svc.title}</div>
    <div class="service-desc">${svc.desc}</div>
    <form class="service-form" id="svcForm">
      ${svc.input ? `<input type="text" id="svcInput" placeholder="${svc.placeholder}" required autocomplete="off">` : ''}
      <button type="submit" id="svcRun">${svc.input ? 'SORGULA' : 'ÇALIŞTIR'}</button>
    </form>
    <div class="service-output" id="svcOutput">> Hazır...</div>
  `;

  document.getElementById('svcForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = svc.input ? document.getElementById('svcInput').value.trim() : null;
    if (svc.input && !input) return;

    const btn = document.getElementById('svcRun');
    btn.disabled = true;
    btn.textContent = 'ÇALIŞIYOR...';
    try {
      await svc.run(input);
    } catch (err) {
      out('err', '✗ Hata: ' + (err.message || err));
    } finally {
      btn.disabled = false;
      btn.textContent = svc.input ? 'SORGULA' : 'ÇALIŞTIR';
    }
  });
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
function clearOut() {
  const el = document.getElementById('svcOutput');
  if (el) el.innerHTML = '';
}

/* ============ SERVICE IMPLEMENTATIONS ============ */

// 1. PROXY FETCH
async function svcProxyFetch() {
  clearOut();
  out('info', '> GitHub kaynaklarından proxy çekiliyor...');
  const all = [];
  const entries = Object.entries(PROXY_SOURCES);

  for (const [name, url] of entries) {
    out('dim', `> [${name}] çekiliyor...`);
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      const lines = text.split('\n')
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('#'));
      all.push(...lines);
      out('ok', `✓ ${name}: ${lines.length} proxy`);
    } catch (e) {
      out('err', `✗ ${name}: ${e.message}`);
    }
  }

  const unique = [...new Set(all)];
  DB.setProxies(unique);
  state.proxies = unique;

  out('ok', `\n═══════════════════════════════`);
  out('ok', `TOPLAM: ${unique.length} proxy`);
  out('ok', `═══════════════════════════════`);
  out('info', `\nİlk 15 proxy:`);
  unique.slice(0, 15).forEach((p, i) => out('dim', `  ${i + 1}. ${p}`));

  // Download link
  const blob = new Blob([unique.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  out('info', `\n💾 İndirmek için tıkla → `);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'proxies.txt';
  a.className = 'ok';
  a.textContent = '[proxies.txt]';
  a.style.textDecoration = 'underline';
  a.style.cursor = 'pointer';
  document.getElementById('svcOutput').appendChild(a);
  const br = document.createElement('br');
  document.getElementById('svcOutput').appendChild(br);
}

// 2. PROXY CHECK
async function svcProxyCheck() {
  clearOut();
  const proxies = DB.getProxies();
  if (!proxies.length) {
    out('err', '✗ Önce proxy çekin (Proxy Çek hizmeti).');
    return;
  }

  out('warn', '⚠ Tarayıcı sandbox nedeniyle gerçek proxy testi yapılamaz.');
  out('warn', '   Bu özellik için Node.js/Python backend gerekir.');
  out('info', `\nListede ${proxies.length} proxy var. İlk 30:`);
  proxies.slice(0, 30).forEach((p, i) => out('dim', `  ${i + 1}. ${p}`));

  if (proxies.length > 30) out('dim', `  ... ve ${proxies.length - 30} tane daha`);
}

// 3. USERNAME CHECK
async function svcUsername(username) {
  clearOut();
  const entries = Object.entries(PLATFORMS);
  out('info', `> '${username}' ${entries.length} platformda aranıyor...`);
  out('dim', '(CORS relay ile, biraz sürebilir...)');

  const found = [];
  let done = 0;
  const total = entries.length;
  const queue = [...entries];
  const CONCURRENCY = 4;

  const notFound = [
    'not found', 'sayfa bulunamadı', 'page not found',
    'does not exist', 'no user', 'account not found',
    'kullanıcı bulunamadı', '404', 'doesn\'t exist',
    'sorry, this page', 'hesap bulunamadı'
  ];

  async function worker() {
    while (queue.length) {
      const [name, tpl] = queue.shift();
      const url = tpl.replace('{username}', username);
      try {
        const html = await corsFetch(url, 8000);
        const lower = html.toLowerCase();
        const is404 = notFound.some(ind => lower.includes(ind));
        if (!is404 && html.length > 500) {
          found.push({ name, url });
          out('ok', `✓ ${name}: ${url}`);
        }
      } catch {}
      done++;
      if (done % 15 === 0) out('dim', `  ... ${done}/${total}`);
    }
  }

  const workers = [];
  for (let i = 0; i < CONCURRENCY; i++) workers.push(worker());
  await Promise.all(workers);

  out('ok', `\n═══════════════════════════════`);
  out('ok', `Bulunan: ${found.length}/${total}`);
  out('ok', `═══════════════════════════════`);

  if (found.length === 0) out('warn', 'Hiçbir platformda bulunamadı.');
}

// 4. DNS + WHOIS
async function svcDNS(domain) {
  clearOut();
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  out('info', `> ${domain} sorgulanıyor...`);

  // DNS records via Google DoH
  const types = ['A', 'AAAA', 'MX', 'NS', 'TXT', 'SOA'];
  for (const type of types) {
    try {
      const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`);
      const data = await res.json();
      const answers = data.Answer || [];
      out('ok', `\n═══ ${type} Kayıtları ═══`);
      if (answers.length === 0) out('dim', '  (kayıt yok)');
      else answers.forEach(a => out('', `  ${a.data} (TTL:${a.TTL})`));
    } catch (e) {
      out('err', `${type}: ${e.message}`);
    }
  }

  // WHOIS via RDAP
  out('info', `\n═══ WHOIS (RDAP) ═══`);
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    if (data.ldhName) out('ok', `Domain: ${data.ldhName}`);
    if (data.status) out('ok', `Durum: ${data.status.join(', ')}`);
    if (data.events) {
      data.events.forEach(ev => out('', `  ${ev.eventAction}: ${ev.eventDate}`));
    }
    if (data.entities) {
      out('', `\nKayıt Kuruluşları:`);
      data.entities.forEach(ent => {
        const roles = ent.roles ? ent.roles.join(',') : '-';
        const vcard = ent.vcardArray?.[1] || [];
        const fn = vcard.find(x => x[0] === 'fn');
        if (fn) out('dim', `  [${roles}] ${fn[3]}`);
      });
    }
  } catch (e) {
    out('err', `WHOIS alınamadı: ${e.message}`);
  }
}

// 5. IP GEOLOCATION
async function svcGeoIP(ip) {
  clearOut();
  out('info', `> ${ip} konumu alınıyor...`);
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Geçersiz IP');

    out('ok', `\n═══ IP Bilgileri ═══`);
    out('', `IP: ${data.ip}`);
    out('', `Ülke: ${data.country} (${data.country_code})`);
    out('', `Bölge: ${data.region}`);
    out('', `Şehir: ${data.city}`);
    out('', `Enlem/Boylam: ${data.latitude}, ${data.longitude}`);
    out('', `Zaman Dilimi: ${data.timezone?.id || '-'}`);
    out('', `\n═══ Ağ Bilgileri ═══`);
    out('', `ISP: ${data.connection?.isp || '-'}`);
    out('', `Org: ${data.connection?.org || '-'}`);
    out('', `ASN: ${data.connection?.asn || '-'}`);
    out('', `Domain: ${data.connection?.domain || '-'}`);
  } catch (e) {
    out('err', `Hata: ${e.message}`);
  }
}

// 6. SUBDOMAIN ENUM
async function svcSubdomain(domain) {
  clearOut();
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const words = [
    'www', 'mail', 'ftp', 'admin', 'dev', 'test', 'stage', 'blog', 'forum',
    'news', 'vpn', 'api', 'cdn', 'stats', 'portal', 'store', 'help', 'server',
    'cloud', 'files', 'video', 'sso', 'login', 'auth', 'backup', 'db', 'sql',
    'redis', 'elastic', 'kibana', 'grafana', 'prometheus', 'jenkins', 'gitlab',
    'webmail', 'ns1', 'ns2', 'm', 'mobile', 'shop', 'cart', 'checkout', 'app',
    'dashboard', 'panel', 'cpanel', 'whm', 'autodiscover', 'autoconfig'
  ];
  out('info', `> ${domain} için ${words.length} subdomain deneniyor...`);

  const found = [];
  const queue = [...words];
  const CONCURRENCY = 6;
  let done = 0;

  async function worker() {
    while (queue.length) {
      const w = queue.shift();
      const sub = `${w}.${domain}`;
      try {
        const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(sub)}&type=A`);
        const data = await res.json();
        if (data.Answer && data.Answer.length > 0) {
          const ips = data.Answer.filter(a => a.type === 1).map(a => a.data);
          if (ips.length) {
            found.push({ sub, ips });
            out('ok', `✓ ${sub} → ${ips.join(', ')}`);
          }
        }
      } catch {}
      done++;
      if (done % 10 === 0) out('dim', `  ... ${done}/${words.length}`);
    }
  }

  const workers = [];
  for (let i = 0; i < CONCURRENCY; i++) workers.push(worker());
  await Promise.all(workers);

  out('ok', `\n═══════════════════════════════`);
  out('ok', `Bulunan subdomain: ${found.length}`);
  out('ok', `═══════════════════════════════`);
}

// 7. PORT SCAN
async function svcPortScan(host) {
  clearOut();
  host = host.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  out('info', `> ${host} portları taranıyor...`);
  out('warn', '⚠ Tarayıcı TCP soketi açamaz. HTTP portları CORS relay ile denenir.');
  out('dim', 'Bu yöntem yavaş ve sınırlıdır.');

  const ports = [80, 443, 8080, 8443, 3000, 5000, 8000, 8888];
  const open = [];

  for (const port of ports) {
    const proto = (port === 443 || port === 8443) ? 'https' : 'http';
    try {
      const res = await fetch(
        `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(`${proto}://${host}:${port}/`)}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (res.ok) {
        out('ok', `✓ ${port}/${proto.toUpperCase()} AÇIK`);
        open.push({ port, proto });
      } else {
        out('dim', `✗ ${port} kapalı`);
      }
    } catch {
      out('dim', `✗ ${port} kapalı (timeout)`);
    }
  }

  out('ok', `\nAçık port sayısı: ${open.length}`);
}

// 8. EMAIL BREACH
async function svcBreach(email) {
  clearOut();
  out('info', `> ${email} breach kontrol ediliyor...`);
  out('warn', '⚠ HaveIBeenPwned API key gerektirir.');
  out('dim', 'Ücretsiz public API key ile deniyorum...');

  try {
    const html = await corsFetch(
      `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=true`,
      10000
    );
    if (html.trim() === '' || html.includes('"statusCode":404')) {
      out('ok', `✓ ${email} hiçbir breach'te görünmüyor.`);
    } else {
      out('warn', `⚠ Breach bulundu!`);
      out('', html.substring(0, 500));
    }
  } catch (e) {
    out('err', `✗ API erişilemedi: ${e.message}`);
    out('warn', 'HIBP ücretsiz key olmadan çalışmıyor.');
  }
}

// 9. SSL CERT
async function svcSSL(domain) {
  clearOut();
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  out('info', `> ${domain} SSL sertifikaları aranıyor (crt.sh)...`);

  try {
    const html = await corsFetch(`https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`, 12000);
    const certs = JSON.parse(html);
    const unique = [...new Map(certs.map(c => [c.serial_number, c])).values()];

    out('ok', `\nToplam ${unique.length} sertifika bulundu.\n`);
    unique.slice(0, 15).forEach((c, i) => {
      out('', `${i + 1}. ${c.name_value}`);
      out('dim', `   Issuer: ${c.issuer_name}`);
      out('dim', `   Geçerlilik: ${c.not_before} → ${c.not_after}`);
      out('dim', `   Serial: ${c.serial_number}`);
      out('', '');
    });
  } catch (e) {
    out('err', `Hata: ${e.message}`);
  }
}

// 10. WAYBACK
async function svcWayback(domain) {
  clearOut();
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  out('info', `> ${domain} arşiv kayıtları aranıyor...`);

  try {
    const res = await fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(domain)}`);
    const data = await res.json();
    const snap = data.archived_snapshots?.closest;
    if (snap) {
      out('ok', `\nBulundu!`);
      out('', `URL: ${snap.url}`);
      out('', `Tarih: ${snap.timestamp}`);
      out('', `Durum: ${snap.status}`);
      out('', `\nDiğer snapshot'lar için: https://web.archive.org/web/*/${domain}`);
    } else {
      out('warn', 'Arşiv kaydı bulunamadı.');
    }
  } catch (e) {
    out('err', `Hata: ${e.message}`);
  }
}

// 11. URL ANALYZE
async function svcURLAnalyze(url) {
  clearOut();
  if (!/^https?:\/\//.test(url)) url = 'https://' + url;
  out('info', `> ${url} analiz ediliyor...`);
  out('dim', 'CORS relay ile sayfa çekiliyor...');

  try {
    const html = await corsFetch(url, 12000);
    out('ok', `\n═══ Sayfa Bilgileri ═══`);
    out('', `Boyut: ${html.length} karakter`);

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) out('', `Title: ${titleMatch[1].trim()}`);

    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (descMatch) out('', `Description: ${descMatch[1].trim()}`);

    const generatorMatch = html.match(/<meta[^>]*name=["']generator["'][^>]*content=["']([^"']+)["']/i);
    if (generatorMatch) out('', `Generator: ${generatorMatch[1].trim()}`);

    const links = (html.match(/<a\s[^>]*href=["'][^"']+["']/gi) || []).length;
    const images = (html.match(/<img\s/gi) || []).length;
    const scripts = (html.match(/<script\s/gi) || []).length;
    out('', `\nLinkler: ${links}`);
    out('', `Resimler: ${images}`);
    out('', `Scriptler: ${scripts}`);
  } catch (e) {
    out('err', `Hata: ${e.message}`);
  }
}

// 12. CVE SEARCH
async function svcCVE(query) {
  clearOut();
  out('info', `> '${query}' CVE'leri aranıyor...`);

  try {
    const res = await fetch(
      `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(query)}&resultsPerPage=10`
    );
    const data = await res.json();
    const vulns = data.vulnerabilities || [];

    if (vulns.length === 0) {
      out('warn', 'Sonuç bulunamadı.');
      return;
    }

    out('ok', `\nToplam ${data.totalResults} sonuç, ilk ${vulns.length} gösteriliyor.\n`);
    vulns.forEach((v, i) => {
      const c = v.cve;
      const desc = c.descriptions?.find(d => d.lang === 'en')?.value || '';
      out('ok', `${i + 1}. ${c.id}`);
      out('', `   ${desc.substring(0, 220)}${desc.length > 220 ? '...' : ''}`);
      if (c.metrics?.cvssMetricV31?.[0]) {
        const s = c.metrics.cvssMetricV31[0].cvssData;
        out('dim', `   CVSS: ${s.baseScore} (${s.baseSeverity})`);
      }
      out('', '');
    });
  } catch (e) {
    out('err', `Hata: ${e.message}`);
  }
}

// 13. SECURITY HEADERS
async function svcSecurity(url) {
  clearOut();
  if (!/^https?:\/\//.test(url)) url = 'https://' + url;
  out('info', `> ${url} güvenlik başlıkları kontrol ediliyor...`);

  // Fetch via CORS relay; headers may be limited
  try {
    const html = await corsFetch(url, 10000);
    // We can't read headers directly, show analysis from HTML
    out('warn', '⚠ CORS relay nedeniyle response header\'ları okunamıyor.');
    out('info', '\nAlternatif analiz (HTML içeriğinden):');

    const hasHTTPS = /https:\/\//i.test(html);
    const hasForm = /<form/i.test(html);
    const hasScript = /<script/i.test(html);

    out('', `${hasHTTPS ? '✓' : '✗'} HTTPS referansı: ${hasHTTPS}`);
    out('', `${hasForm ? '⚠' : '✓'} Form içeriyor: ${hasForm}`);
    out('', `${hasScript ? '⚠' : '✓'} Script içeriyor: ${hasScript}`);

    out('info', '\nGerçek header analizi için backend gerekir:');
    out('dim', `curl -I ${url}`);
  } catch (e) {
    out('err', `Hata: ${e.message}`);
  }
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

  toggle.addEventListener('click', () => {
    panel.classList.toggle('open');
  });

  playPause.addEventListener('click', () => {
    if (audio.paused) {
      audio.play().catch(e => {
        console.warn('Müzik çalınamadı:', e.message);
      });
    } else {
      audio.pause();
    }
  });

  audio.addEventListener('play', () => { playPause.textContent = '⏸'; });
  audio.addEventListener('pause', () => { playPause.textContent = '▶'; });

  speedRange.addEventListener('input', () => {
    const rate = parseFloat(speedRange.value);
    audio.playbackRate = rate;
    speedValue.textContent = rate.toFixed(1) + 'x';
  });

  loopBtn.addEventListener('click', () => {
    audio.loop = !audio.loop;
    loopBtn.classList.toggle('active', audio.loop);
  });

  audio.addEventListener('error', () => {
    console.warn('ceza.mp3 yüklenemedi. Dosyayı eklediniz mi?');
  });
}

function tryStartMusic() {
  const audio = document.getElementById('bgMusic');
  audio.volume = 0.5;
  audio.play().catch(() => {
    // Autoplay blocked - user can click notch
    console.log('Otomatik oynatma engellendi. Sağdaki ♪ butonuna basın.');
  });
}
