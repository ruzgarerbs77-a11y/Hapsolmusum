* { margin: 0; padding: 0; box-sizing: border-box; }

:root {
  --tr-red: #E30A17;
  --tr-white: #ffffff;
  --tr-dark: #0a0a0a;
  --glass: rgba(255,255,255,0.08);
  --glass-border: rgba(255,255,255,0.18);
  --text: #ffffff;
  --text-muted: rgba(255,255,255,0.72);
}

html, body { width: 100%; min-height: 100vh; overflow-x: hidden; }

body {
  font-family: 'Rajdhani', sans-serif;
  background: #000;
  color: var(--text);
  position: relative;
}

body::before {
  content: '';
  position: fixed;
  inset: 0;
  background: linear-gradient(rgba(0,0,0,0.78), rgba(15,0,0,0.92)),
              url('atam.jpg') center/cover no-repeat;
  z-index: -2;
}

body::after {
  content: '';
  position: fixed;
  inset: 0;
  background:
    radial-gradient(circle at 15% 15%, rgba(227,10,23,0.18), transparent 55%),
    radial-gradient(circle at 85% 85%, rgba(227,10,23,0.14), transparent 55%);
  z-index: -1;
  pointer-events: none;
}

/* ============ AUTH ============ */
.auth-screen {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: fadeIn 0.6s ease;
  position: relative;
  overflow: hidden;
}

.auth-screen::before,
.auth-screen::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  filter: blur(4px);
  pointer-events: none;
}
.auth-screen::before {
  width: 420px; height: 420px;
  background: radial-gradient(circle, rgba(227,10,23,0.22), transparent 70%);
  top: -100px; left: -100px;
  animation: float 9s ease-in-out infinite;
}
.auth-screen::after {
  width: 320px; height: 320px;
  background: radial-gradient(circle, rgba(227,10,23,0.18), transparent 70%);
  bottom: -80px; right: -80px;
  animation: float 11s ease-in-out infinite reverse;
}

@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes float {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-40px) scale(1.08); }
}

.auth-screen.hidden { display: none; }

.auth-container {
  width: 100%;
  max-width: 430px;
  background: rgba(15,15,15,0.88);
  border: 1px solid var(--glass-border);
  border-radius: 22px;
  padding: 32px;
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: 0 24px 70px rgba(0,0,0,0.85), 0 0 60px rgba(227,10,23,0.18);
  animation: slideUp 0.75s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  position: relative;
  z-index: 1;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(50px) scale(0.94); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.auth-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 26px;
  background: rgba(0,0,0,0.45);
  padding: 6px;
  border-radius: 14px;
}

.tab-btn {
  flex: 1;
  padding: 11px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-family: inherit;
  font-weight: 700;
  font-size: 13px;
  letter-spacing: 0.8px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.3s;
}

.tab-btn.active {
  background: linear-gradient(135deg, var(--tr-red), #ff4d5c);
  color: #fff;
  box-shadow: 0 4px 18px rgba(227,10,23,0.45);
}

.auth-form { display: none; }
.auth-form.active { display: block; animation: fadeIn 0.4s; }

.logo { text-align: center; margin-bottom: 26px; }

.logo-icon {
  width: 64px; height: 64px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--tr-red), #ff4d5c);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Orbitron', sans-serif;
  font-weight: 900;
  font-size: 34px;
  margin: 0 auto 14px;
  color: #fff;
  animation: pulseGlow 2.5s ease-in-out infinite;
}

@keyframes pulseGlow {
  0%, 100% { box-shadow: 0 8px 30px rgba(227,10,23,0.5); }
  50% { box-shadow: 0 8px 55px rgba(227,10,23,0.9), 0 0 80px rgba(227,10,23,0.4); }
}

.logo h1 {
  font-family: 'Orbitron', sans-serif;
  font-size: 22px;
  letter-spacing: 3px;
  margin-bottom: 4px;
}

.subtitle {
  font-size: 12px;
  color: var(--text-muted);
  letter-spacing: 2px;
}

.input-group { position: relative; margin-bottom: 14px; }

.input-group input {
  width: 100%;
  padding: 14px 46px 14px 16px;
  background: rgba(0,0,0,0.55);
  border: 1px solid var(--glass-border);
  border-radius: 12px;
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  transition: all 0.3s;
}

.input-group input:focus {
  outline: none;
  border-color: var(--tr-red);
  box-shadow: 0 0 0 3px rgba(227,10,23,0.22);
  background: rgba(0,0,0,0.7);
}

.input-group input::placeholder { color: rgba(255,255,255,0.42); }

.eye-btn {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 17px;
  padding: 6px 8px;
  border-radius: 6px;
  transition: background 0.2s;
}
.eye-btn:hover { background: rgba(255,255,255,0.08); }

.btn-primary {
  width: 100%;
  padding: 15px;
  background: linear-gradient(135deg, var(--tr-red), #ff4d5c);
  border: none;
  border-radius: 12px;
  color: #fff;
  font-family: 'Orbitron', sans-serif;
  font-weight: 700;
  font-size: 13px;
  letter-spacing: 1.5px;
  cursor: pointer;
  transition: all 0.3s;
  margin-top: 10px;
  box-shadow: 0 6px 22px rgba(227,10,23,0.42);
}
.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(227,10,23,0.65);
}
.btn-primary:active { transform: translateY(0); }

.btn-secondary {
  width: 100%;
  padding: 15px;
  background: transparent;
  border: 1px solid var(--glass-border);
  border-radius: 12px;
  color: #fff;
  font-family: inherit;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  margin-top: 10px;
  transition: all 0.3s;
}
.btn-secondary:hover { background: rgba(255,255,255,0.06); }

.strength-meter { margin-bottom: 14px; }

.strength-bar {
  height: 5px;
  background: rgba(255,255,255,0.1);
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 6px;
}

.strength-fill {
  height: 100%; width: 0%;
  transition: all 0.3s;
  border-radius: 3px;
}

.strength-text { font-size: 12px; color: var(--text-muted); }

.demo-info {
  margin-top: 18px;
  padding: 12px;
  background: rgba(227,10,23,0.12);
  border: 1px solid rgba(227,10,23,0.35);
  border-radius: 10px;
  font-size: 12px;
  text-align: center;
  color: var(--text-muted);
  line-height: 1.7;
}
.demo-info strong { color: var(--tr-red); }

.ataturk-quote {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'Rajdhani', sans-serif;
  font-style: italic;
  font-size: 12px;
  color: rgba(255,255,255,0.55);
  text-align: center;
  padding: 0 20px;
  letter-spacing: 0.5px;
}

/* ============ MODAL ============ */
.modal-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.88);
  backdrop-filter: blur(10px);
  z-index: 1000;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.modal-overlay.active { display: flex; animation: fadeIn 0.3s; }

.modal-box {
  background: rgba(18,18,18,0.98);
  border: 1px solid var(--glass-border);
  border-radius: 18px;
  padding: 32px;
  max-width: 420px;
  width: 100%;
  text-align: center;
  box-shadow: 0 20px 60px rgba(0,0,0,0.9), 0 0 40px rgba(227,10,23,0.2);
  animation: slideUp 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.modal-box h2 { font-family: 'Orbitron', sans-serif; margin-bottom: 14px; font-size: 19px; }
.modal-box p { margin-bottom: 12px; color: var(--text-muted); font-size: 14px; }

.demo-code {
  background: rgba(227,10,23,0.15);
  border: 1px dashed rgba(227,10,23,0.6);
  padding: 16px;
  border-radius: 12px;
  margin: 16px 0;
  color: #fff;
  font-size: 13px;
}
.demo-code span {
  font-family: 'Orbitron', sans-serif;
  font-size: 24px;
  letter-spacing: 6px;
  color: #ffd0d5;
  display: block;
  margin: 8px 0;
  text-shadow: 0 0 20px rgba(227,10,23,0.7);
}
.demo-hint { font-size: 11px; color: var(--text-muted); margin-top: 4px; }

.modal-actions { display: flex; gap: 10px; margin-top: 16px; }
.modal-actions .btn-primary, .modal-actions .btn-secondary { margin-top: 0; }

/* ============ APP ============ */
.app-screen { display: none; min-height: 100vh; }
.app-screen.active { display: block; animation: fadeIn 0.5s; }

.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 20px;
  background: rgba(10,10,10,0.92);
  backdrop-filter: blur(18px);
  border-bottom: 1px solid var(--glass-border);
}

.hamburger {
  width: 42px; height: 42px;
  background: rgba(255,255,255,0.05);
  border: 1px solid var(--glass-border);
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0;
  transition: all 0.3s;
}
.hamburger:hover { border-color: var(--tr-red); background: rgba(227,10,23,0.15); }
.hamburger span { width: 20px; height: 2px; background: #fff; border-radius: 1px; }

.header-title { flex: 1; }
.brand {
  font-family: 'Orbitron', sans-serif;
  font-weight: 700;
  font-size: 18px;
  letter-spacing: 2px;
  background: linear-gradient(135deg, #fff, #ff8a92);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.header-right { display: flex; align-items: center; gap: 10px; }
.welcome-text { font-size: 13px; color: var(--text-muted); font-weight: 600; }

.logout-btn {
  padding: 8px 16px;
  background: rgba(227,10,23,0.18);
  border: 1px solid var(--tr-red);
  border-radius: 10px;
  color: #fff;
  font-family: inherit;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.3s;
}
.logout-btn:hover { background: var(--tr-red); box-shadow: 0 0 20px rgba(227,10,23,0.6); }

/* ============ SIDE MENU ============ */
.side-menu {
  position: fixed;
  top: 0; left: -320px;
  width: 300px;
  height: 100vh;
  background: rgba(10,10,10,0.99);
  border-right: 1px solid var(--glass-border);
  z-index: 200;
  transition: left 0.4s cubic-bezier(0.2, 0.9, 0.3, 1);
  overflow-y: auto;
  padding: 20px;
  backdrop-filter: blur(20px);
}
.side-menu.open { left: 0; box-shadow: 12px 0 60px rgba(0,0,0,0.95); }

.menu-header {
  padding: 16px;
  background: linear-gradient(135deg, rgba(227,10,23,0.22), transparent);
  border-radius: 12px;
  margin-bottom: 20px;
  border: 1px solid rgba(227,10,23,0.35);
}
.menu-user { font-weight: 700; font-size: 16px; margin-bottom: 4px; }
.menu-role { font-size: 11px; color: var(--tr-red); font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }

.menu-list { list-style: none; }
.menu-list li {
  padding: 12px 14px;
  margin-bottom: 6px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.25s;
  font-weight: 500;
  font-size: 14px;
  border: 1px solid transparent;
  color: rgba(255,255,255,0.92);
}
.menu-list li:hover {
  background: rgba(227,10,23,0.16);
  border-color: rgba(227,10,23,0.45);
  transform: translateX(5px);
}

.menu-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  z-index: 150;
}
.menu-backdrop.active { display: block; }

/* ============ MAIN ============ */
.app-main {
  padding: 26px 20px 100px;
  max-width: 1100px;
  margin: 0 auto;
}

.welcome-card {
  background: rgba(15,15,15,0.85);
  border: 1px solid var(--glass-border);
  border-radius: 18px;
  padding: 44px 28px;
  text-align: center;
  backdrop-filter: blur(16px);
  margin-bottom: 24px;
  animation: slideUp 0.6s ease;
}
.welcome-card h2 {
  font-family: 'Orbitron', sans-serif;
  font-size: 26px;
  margin-bottom: 14px;
  color: var(--tr-red);
  text-shadow: 0 0 30px rgba(227,10,23,0.5);
}
.welcome-card p { color: var(--text-muted); margin-bottom: 10px; font-size: 15px; }
.hint {
  font-size: 13px;
  margin-top: 18px;
  padding: 12px;
  background: rgba(255,255,255,0.05);
  border-radius: 10px;
  border: 1px dashed rgba(227,10,23,0.3);
  color: #ffd0d5 !important;
}

.service-panel {
  background: rgba(15,15,15,0.85);
  border: 1px solid var(--glass-border);
  border-radius: 18px;
  padding: 26px;
  backdrop-filter: blur(16px);
  animation: slideUp 0.5s ease;
}

.service-title {
  font-family: 'Orbitron', sans-serif;
  font-size: 18px;
  margin-bottom: 12px;
  color: var(--tr-red);
  display: flex;
  align-items: center;
  gap: 10px;
}

.service-desc {
  color: var(--text-muted);
  margin-bottom: 18px;
  font-size: 14px;
}

.service-form {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.service-form input {
  flex: 1;
  min-width: 220px;
  padding: 13px 16px;
  background: rgba(0,0,0,0.55);
  border: 1px solid var(--glass-border);
  border-radius: 12px;
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  transition: border-color 0.3s;
}
.service-form input:focus {
  outline: none;
  border-color: var(--tr-red);
  box-shadow: 0 0 0 3px rgba(227,10,23,0.2);
}
.service-form button {
  padding: 13px 26px;
  background: linear-gradient(135deg, var(--tr-red), #ff4d5c);
  border: none;
  border-radius: 12px;
  color: #fff;
  font-family: 'Orbitron', sans-serif;
  font-weight: 700;
  font-size: 12px;
  letter-spacing: 1px;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 6px 20px rgba(227,10,23,0.35);
  white-space: nowrap;
}
.service-form button:hover { transform: translateY(-2px); box-shadow: 0 10px 28px rgba(227,10,23,0.55); }
.service-form button:disabled { opacity: 0.55; cursor: not-allowed; transform: none; box-shadow: none; }

.service-output {
  background: rgba(0,0,0,0.65);
  border: 1px solid var(--glass-border);
  border-radius: 12px;
  padding: 16px;
  min-height: 70px;
  max-height: 500px;
  overflow-y: auto;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}
.service-output > div { padding: 1px 0; }
.service-output .ok { color: #4ade80; }
.service-output .err { color: #f87171; }
.service-output .info { color: #60a5fa; }
.service-output .warn { color: #fbbf24; }
.service-output .dim { color: rgba(255,255,255,0.5); }

/* ============ MUSIC PLAYER ============ */
.music-player {
  position: fixed;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  z-index: 300;
  display: flex;
  align-items: center;
}

.notch-btn {
  width: 38px; height: 68px;
  background: linear-gradient(135deg, var(--tr-red), #b50a13);
  border: none;
  border-radius: 12px 0 0 12px;
  color: #fff;
  font-size: 22px;
  cursor: pointer;
  box-shadow: -4px 0 22px rgba(227,10,23,0.55);
  transition: all 0.3s;
  animation: notchPulse 3s ease-in-out infinite;
  padding: 0;
}
@keyframes notchPulse {
  0%, 100% { box-shadow: -4px 0 22px rgba(227,10,23,0.55); }
  50% { box-shadow: -4px 0 40px rgba(227,10,23,0.95); }
}
.notch-btn:hover { width: 46px; }

.player-panel {
  width: 0;
  overflow: hidden;
  background: rgba(10,10,10,0.97);
  border: 1px solid var(--glass-border);
  border-right: none;
  border-radius: 12px 0 0 12px;
  backdrop-filter: blur(18px);
  transition: width 0.4s cubic-bezier(0.2, 0.9, 0.3, 1), padding 0.4s;
  display: flex;
  flex-direction: column;
  padding: 0;
}
.player-panel.open { width: 170px; padding: 14px; }

.player-title {
  font-family: 'Orbitron', sans-serif;
  font-size: 11px;
  letter-spacing: 1px;
  margin-bottom: 10px;
  color: var(--tr-red);
  white-space: nowrap;
}

.player-btn {
  background: rgba(227,10,23,0.18);
  border: 1px solid rgba(227,10,23,0.45);
  border-radius: 8px;
  color: #fff;
  font-size: 16px;
  padding: 7px 10px;
  cursor: pointer;
  margin-bottom: 7px;
  transition: all 0.25s;
  text-align: center;
}
.player-btn:hover { background: rgba(227,10,23,0.4); }
.player-btn.active { background: var(--tr-red); box-shadow: 0 0 15px rgba(227,10,23,0.6); }

.speed-control {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  color: var(--text-muted);
  margin-bottom: 7px;
  white-space: nowrap;
}
.speed-control label { font-weight: 600; }
.speed-control input {
  width: 55px;
  accent-color: var(--tr-red);
  cursor: pointer;
}
#speedValue {
  font-family: 'Orbitron', sans-serif;
  font-size: 10px;
  color: #fff;
  min-width: 30px;
}

/* ============ RESPONSIVE ============ */
@media (max-width: 768px) {
  .auth-container { padding: 26px 20px; }
  .logo h1 { font-size: 18px; letter-spacing: 2px; }
  .logo-icon { width: 56px; height: 56px; font-size: 28px; }
  .brand { font-size: 14px; letter-spacing: 1px; }
  .welcome-text { display: none; }
  .app-header { padding: 10px 12px; gap: 10px; }
  .side-menu { width: 265px; left: -285px; }
  .app-main { padding: 18px 12px 120px; }
  .welcome-card { padding: 28px 18px; }
  .welcome-card h2 { font-size: 19px; }
  .service-panel { padding: 18px; }
  .service-title { font-size: 15px; }
  .music-player { top: 42%; }
  .notch-btn { width: 32px; height: 56px; font-size: 17px; }
  .player-panel.open { width: 145px; padding: 12px; }
  .modal-box { padding: 24px 20px; }
  .ataturk-quote { font-size: 11px; }
}

@media (max-width: 480px) {
  .auth-container { padding: 22px 16px; }
  .tab-btn { font-size: 12px; padding: 9px; }
  .btn-primary { font-size: 12px; padding: 13px; }
  .input-group input { padding: 13px 42px 13px 14px; font-size: 14px; }
  .service-form input { min-width: 100%; }
  .service-form button { width: 100%; }
  .service-output { font-size: 12px; padding: 12px; }
  .menu-list li { font-size: 13px; padding: 11px 12px; }
}

/* ============ SCROLLBAR ============ */
::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-track { background: rgba(0,0,0,0.35); }
::-webkit-scrollbar-thumb { background: var(--tr-red); border-radius: 4px; }
::-webkit-scrollbar-thumb:hover { background: #ff4d5c; }
