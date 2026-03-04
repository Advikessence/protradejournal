/* ============================================================
   ProTrade Journal – Main Application
   Vanilla JS SPA with LocalStorage persistence
   ============================================================ */

'use strict';

// ============ CONSTANTS ============
const APP_VERSION = '1.0.0';
const STORAGE_KEYS = {
  USERS: 'pt_users',
  SESSION: 'pt_session',
  TRADES: 'pt_trades',
  SETTINGS: 'pt_settings',
  GOALS: 'pt_goals',
};

const MOTIVATIONAL_QUOTES = [
  { text: "The market is a device for transferring money from the impatient to the patient.", author: "Warren Buffett" },
  { text: "Risk comes from not knowing what you're doing.", author: "Warren Buffett" },
  { text: "The trend is your friend until the end where it bends.", author: "Ed Seykota" },
  { text: "In trading, the impossible happens about twice a year.", author: "Henri M. Simoes" },
  { text: "Cut your losses short, let your profits run.", author: "Jesse Livermore" },
  { text: "The goal of a successful trader is to make the best trades. Money is secondary.", author: "Alexander Elder" },
  { text: "Don't focus on making money; focus on protecting what you have.", author: "Paul Tudor Jones" },
  { text: "Be fearful when others are greedy and greedy when others are fearful.", author: "Warren Buffett" },
  { text: "Successful trading is about managing risk, not seeking rewards.", author: "Unknown" },
  { text: "Every battle is won before it's ever fought.", author: "Sun Tzu" },
];

const PAIRS = ['XAUUSD','EURUSD','GBPUSD','USDJPY','AUDUSD','NZDUSD','USDCAD','USDCHF','GBPJPY','EURJPY','BTCUSD','ETHUSD','US30','NAS100','SPX500','CRUDE OIL'];
const EMOTIONS = ['Calm','Confident','Anxious','Greedy','Fearful','Disciplined','FOMO','Overconfident','Neutral','Excited'];
const MISTAKE_TAGS = ['FOMO Entry','Revenge Trade','Moved SL','Overtrade','Early Exit','Late Entry','No SL','News Trade','Counter Trend','Strategy Deviation'];
const SESSION_TAGS = ['London','New York','Asian','Overlap','Custom'];

// ============ STATE ============
let state = {
  currentPage: 'dashboard',
  currentUser: null,
  trades: [],
  settings: { theme: 'dark', currency: 'USD' },
  goals: { dailyTarget: 0, weeklyTarget: 0, maxRisk: 2 },
  charts: {},
  editingTradeId: null,
  calendarMonth: new Date(),
  selectedCalDay: null,
  filterState: { search: '', pair: '', result: '', dateFrom: '', dateTo: '' },
  analyticsCharts: {},
  toast: null,
};

// ============ STORAGE HELPERS ============
const Storage = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set: (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) { console.error('Storage full:', e); } },
  remove: (key) => localStorage.removeItem(key),
};

// ============ AUTH ============
const Auth = {
  getUsers: () => Storage.get(STORAGE_KEYS.USERS) || {},
  saveUsers: (u) => Storage.set(STORAGE_KEYS.USERS, u),
  getSession: () => Storage.get(STORAGE_KEYS.SESSION),
  setSession: (u) => Storage.set(STORAGE_KEYS.SESSION, u),
  clearSession: () => Storage.remove(STORAGE_KEYS.SESSION),

  register(username, password) {
    if (!username || !password) return { ok: false, msg: 'Fill all fields' };
    if (username.length < 3) return { ok: false, msg: 'Username must be at least 3 chars' };
    if (password.length < 6) return { ok: false, msg: 'Password must be at least 6 chars' };
    const users = this.getUsers();
    if (users[username.toLowerCase()]) return { ok: false, msg: 'Username already taken' };
    users[username.toLowerCase()] = { username, password: btoa(password), createdAt: Date.now() };
    this.saveUsers(users);
    return { ok: true };
  },

  login(username, password) {
    const users = this.getUsers();
    const user = users[username.toLowerCase()];
    if (!user) return { ok: false, msg: 'User not found' };
    if (atob(user.password) !== password) return { ok: false, msg: 'Incorrect password' };
    this.setSession({ username: user.username, loginTime: Date.now() });
    return { ok: true, user };
  },

  logout() { this.clearSession(); state.currentUser = null; renderAuth(); },

  changePassword(username, oldPass, newPass) {
    const users = this.getUsers();
    const user = users[username.toLowerCase()];
    if (!user || atob(user.password) !== oldPass) return { ok: false, msg: 'Current password incorrect' };
    if (newPass.length < 6) return { ok: false, msg: 'New password must be at least 6 chars' };
    user.password = btoa(newPass);
    this.saveUsers(users);
    return { ok: true };
  }
};

// ============ TRADES ============
const Trades = {
  getAll: () => Storage.get(STORAGE_KEYS.TRADES) || [],
  save: (t) => Storage.set(STORAGE_KEYS.TRADES, t),

  add(trade) {
    const trades = this.getAll();
    trade.id = 'tr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    trade.createdAt = Date.now();
    trades.unshift(trade);
    this.save(trades);
    return trade;
  },

  update(id, data) {
    const trades = this.getAll();
    const idx = trades.findIndex(t => t.id === id);
    if (idx === -1) return false;
    trades[idx] = { ...trades[idx], ...data, updatedAt: Date.now() };
    this.save(trades);
    return true;
  },

  delete(id) {
    const trades = this.getAll().filter(t => t.id !== id);
    this.save(trades);
  },

  getById: (id) => (Storage.get(STORAGE_KEYS.TRADES) || []).find(t => t.id === id),

  getStats(trades) {
    if (!trades.length) return {
      total: 0, wins: 0, losses: 0, be: 0, winRate: 0,
      totalPnl: 0, avgRR: 0, bestTrade: 0, worstTrade: 0,
      profitFactor: 0, avgWin: 0, avgLoss: 0, streak: 0,
    };
    const wins = trades.filter(t => t.result === 'Win');
    const losses = trades.filter(t => t.result === 'Loss');
    const be = trades.filter(t => t.result === 'BE');
    const totalPnl = trades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
    const winPnls = wins.map(t => parseFloat(t.pnl) || 0);
    const lossPnls = losses.map(t => parseFloat(t.pnl) || 0);
    const rrs = trades.filter(t => t.rr > 0).map(t => parseFloat(t.rr));
    const grossProfit = winPnls.reduce((s, v) => s + v, 0);
    const grossLoss = Math.abs(lossPnls.reduce((s, v) => s + v, 0));
    // Current streak
    let streak = 0, streakType = '';
    for (let i = 0; i < trades.length; i++) {
      if (i === 0) { streakType = trades[i].result; streak = 1; }
      else if (trades[i].result === streakType) streak++;
      else break;
    }
    return {
      total: trades.length,
      wins: wins.length, losses: losses.length, be: be.length,
      winRate: trades.length ? ((wins.length / (wins.length + losses.length)) * 100 || 0) : 0,
      totalPnl,
      avgRR: rrs.length ? rrs.reduce((s, v) => s + v, 0) / rrs.length : 0,
      bestTrade: winPnls.length ? Math.max(...winPnls) : 0,
      worstTrade: lossPnls.length ? Math.min(...lossPnls) : 0,
      profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
      avgWin: wins.length ? grossProfit / wins.length : 0,
      avgLoss: losses.length ? grossLoss / losses.length : 0,
      streakCount: streak,
      streakType,
    };
  },
};

// ============ SETTINGS ============
const Settings = {
  get: () => Storage.get(STORAGE_KEYS.SETTINGS) || { theme: 'dark', currency: 'USD' },
  save: (s) => Storage.set(STORAGE_KEYS.SETTINGS, s),
  getGoals: () => Storage.get(STORAGE_KEYS.GOALS) || { dailyTarget: 0, weeklyTarget: 0, maxRisk: 2 },
  saveGoals: (g) => Storage.set(STORAGE_KEYS.GOALS, g),
};

// ============ HELPERS ============
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const fmt = (n, d = 2) => Number(n).toFixed(d);
const fmtCurrency = (n) => {
  const abs = Math.abs(n);
  const str = abs >= 1000 ? (abs / 1000).toFixed(1) + 'k' : abs.toFixed(2);
  return (n < 0 ? '-' : '+') + '$' + str;
};
const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
const fmtTime = (ts) => new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
const pnlClass = (v) => v > 0 ? 'text-profit' : v < 0 ? 'text-loss' : 'text-neutral';
const resultBadge = (r) => {
  if (r === 'Win') return '<span class="badge badge-win"><i class="fas fa-check"></i> Win</span>';
  if (r === 'Loss') return '<span class="badge badge-loss"><i class="fas fa-times"></i> Loss</span>';
  return '<span class="badge badge-be"><i class="fas fa-minus"></i> BE</span>';
};
const typeBadge = (t) => t === 'Buy'
  ? '<span class="badge badge-buy"><i class="fas fa-arrow-up"></i> Buy</span>'
  : '<span class="badge badge-sell"><i class="fas fa-arrow-down"></i> Sell</span>';

function calcRR(entry, sl, tp, type) {
  entry = parseFloat(entry); sl = parseFloat(sl); tp = parseFloat(tp);
  if (!entry || !sl || !tp) return 0;
  const risk = Math.abs(entry - sl);
  const reward = Math.abs(tp - entry);
  if (risk === 0) return 0;
  return parseFloat((reward / risk).toFixed(2));
}

// ============ TOAST ============
function showToast(msg, type = 'info', duration = 3000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: 'fas fa-check-circle', error: 'fas fa-exclamation-circle', info: 'fas fa-info-circle', warning: 'fas fa-exclamation-triangle' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<i class="${icons[type] || icons.info}"></i><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('hide');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ============ MODAL ============
function showModal(html, opts = {}) {
  const overlay = document.createElement('div');
  overlay.className = `modal-overlay${opts.center ? ' modal-center' : ''}`;
  overlay.id = 'modal-overlay';
  overlay.innerHTML = `<div class="modal-sheet" id="modal-sheet">
    <div class="modal-handle"></div>
    ${html}
  </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { closeModal(); document.removeEventListener('keydown', esc); }
  });
  return overlay;
}

function closeModal() {
  const m = document.getElementById('modal-overlay');
  if (m) m.remove();
}

function showConfirm(msg, onConfirm, title = 'Confirm Action') {
  showModal(`
    <div class="modal-header">
      <span class="modal-title">${title}</span>
      <button class="modal-close" onclick="closeModal()"><i class="fas fa-times"></i></button>
    </div>
    <div class="modal-body">
      <p style="color:var(--text-secondary);font-size:14px;line-height:1.6">${msg}</p>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" id="confirm-btn">Confirm</button>
    </div>
  `, { center: true });
  document.getElementById('confirm-btn').addEventListener('click', () => { closeModal(); onConfirm(); });
}

// ============ RENDER HELPERS ============
function setPage(page) {
  state.currentPage = page;
  renderApp();
}

function renderApp() {
  const app = document.getElementById('app');
  if (!app) return;
  const session = Auth.getSession();
  if (!session) { renderAuth(); return; }
  state.currentUser = session;
  state.trades = Trades.getAll();
  state.settings = Settings.get();
  state.goals = Settings.getGoals();
  applyTheme(state.settings.theme);
  app.innerHTML = buildMainLayout();
  attachNavEvents();
  renderPage();
}

function renderAuth() {
  applyTheme('dark');
  const app = document.getElementById('app');
  app.innerHTML = buildAuthPage();
  attachAuthEvents();
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'dark');
}

function renderPage() {
  const content = document.getElementById('page-content');
  if (!content) return;
  content.innerHTML = '';
  content.className = 'page-content page-enter';

  const pages = {
    dashboard: renderDashboard,
    add: renderAddTrade,
    history: renderHistory,
    calendar: renderCalendar,
    analytics: renderAnalytics,
    settings: renderSettings,
  };

  if (pages[state.currentPage]) {
    pages[state.currentPage](content);
  }
  updateNavActive();
}

// ============ MAIN LAYOUT ============
function buildMainLayout() {
  return `
    <div class="main-layout">
      <!-- Top Header -->
      <header class="top-header">
        <div class="header-logo">
          <div class="logo-icon"><i class="fas fa-chart-line"></i></div>
          <span class="logo-text">ProTrade</span>
        </div>
        <div class="header-actions">
          <button class="header-btn" onclick="toggleTheme()" title="Toggle theme" id="theme-btn">
            <i class="fas fa-${state.settings.theme === 'dark' ? 'sun' : 'moon'}"></i>
          </button>
          <button class="header-btn" onclick="showRiskCalc()" title="Risk Calculator">
            <i class="fas fa-calculator"></i>
          </button>
          <button class="header-btn" onclick="confirmLogout()" title="Logout">
            <i class="fas fa-sign-out-alt"></i>
          </button>
        </div>
      </header>

      <!-- Page Content -->
      <main id="page-content" class="page-content"></main>

      <!-- Bottom Navigation -->
      <nav class="bottom-nav" id="bottom-nav">
        <button class="nav-item" data-page="dashboard" onclick="setPage('dashboard')">
          <i class="fas fa-home"></i>
          <span class="nav-label">Home</span>
        </button>
        <button class="nav-item" data-page="history" onclick="setPage('history')">
          <i class="fas fa-list"></i>
          <span class="nav-label">History</span>
        </button>
        <button class="nav-item fab" data-page="add" onclick="setPage('add')">
          <i class="fas fa-plus"></i>
        </button>
        <button class="nav-item" data-page="calendar" onclick="setPage('calendar')">
          <i class="fas fa-calendar-alt"></i>
          <span class="nav-label">Calendar</span>
        </button>
        <button class="nav-item" data-page="analytics" onclick="setPage('analytics')">
          <i class="fas fa-chart-bar"></i>
          <span class="nav-label">Analytics</span>
        </button>
      </nav>
    </div>
  `;
}

function updateNavActive() {
  $$('.nav-item[data-page]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === state.currentPage);
  });
}

function attachNavEvents() {}

// ============ AUTH PAGE ============
function buildAuthPage() {
  return `
    <div class="auth-wrapper">
      <div class="auth-card animate-bounce-in">
        <div class="auth-logo">
          <div class="auth-logo-icon"><i class="fas fa-chart-line"></i></div>
          <div class="auth-title">ProTrade Journal</div>
          <div class="auth-subtitle">Professional Trading Journal</div>
        </div>
        <div class="auth-tabs">
          <button class="auth-tab active" id="tab-login" onclick="switchAuthTab('login')">Login</button>
          <button class="auth-tab" id="tab-register" onclick="switchAuthTab('register')">Create Account</button>
        </div>
        <!-- Login Form -->
        <form id="login-form" onsubmit="handleLogin(event)">
          <div class="form-group mb-4">
            <label class="form-label">Username</label>
            <input class="form-control" id="login-user" type="text" placeholder="Enter username" autocomplete="username" required />
          </div>
          <div class="form-group mb-4">
            <label class="form-label">Password</label>
            <div class="relative">
              <input class="form-control" id="login-pass" type="password" placeholder="Enter password" autocomplete="current-password" required />
            </div>
          </div>
          <button type="submit" class="btn btn-cyan w-full btn-lg mb-3">
            <i class="fas fa-sign-in-alt"></i> Login
          </button>
          <p class="text-center text-sm text-muted">Don't have an account? <a href="#" onclick="switchAuthTab('register')" style="color:var(--accent-cyan)">Create one</a></p>
        </form>
        <!-- Register Form -->
        <form id="register-form" onsubmit="handleRegister(event)" style="display:none">
          <div class="form-group mb-4">
            <label class="form-label">Username</label>
            <input class="form-control" id="reg-user" type="text" placeholder="Choose username (min 3 chars)" required />
          </div>
          <div class="form-group mb-4">
            <label class="form-label">Password</label>
            <input class="form-control" id="reg-pass" type="password" placeholder="Create password (min 6 chars)" required />
          </div>
          <div class="form-group mb-4">
            <label class="form-label">Confirm Password</label>
            <input class="form-control" id="reg-pass2" type="password" placeholder="Confirm password" required />
          </div>
          <button type="submit" class="btn btn-primary w-full btn-lg mb-3">
            <i class="fas fa-user-plus"></i> Create Account
          </button>
          <p class="text-center text-sm text-muted">Already have an account? <a href="#" onclick="switchAuthTab('login')" style="color:var(--accent-cyan)">Login</a></p>
        </form>
        <div class="divider"></div>
        <p class="text-center text-xs text-muted">🔒 All data stored locally. No server. 100% private.</p>
      </div>
    </div>
  `;
}

function switchAuthTab(tab) {
  const isLogin = tab === 'login';
  document.getElementById('login-form').style.display = isLogin ? '' : 'none';
  document.getElementById('register-form').style.display = isLogin ? 'none' : '';
  document.getElementById('tab-login').classList.toggle('active', isLogin);
  document.getElementById('tab-register').classList.toggle('active', !isLogin);
}

function attachAuthEvents() {}

function handleLogin(e) {
  e.preventDefault();
  const user = document.getElementById('login-user').value.trim();
  const pass = document.getElementById('login-pass').value;
  const result = Auth.login(user, pass);
  if (result.ok) { showToast('Welcome back, ' + user + '!', 'success'); renderApp(); }
  else showToast(result.msg, 'error');
}

function handleRegister(e) {
  e.preventDefault();
  const user = document.getElementById('reg-user').value.trim();
  const pass = document.getElementById('reg-pass').value;
  const pass2 = document.getElementById('reg-pass2').value;
  if (pass !== pass2) { showToast('Passwords do not match', 'error'); return; }
  const result = Auth.register(user, pass);
  if (result.ok) {
    showToast('Account created! Please login.', 'success');
    switchAuthTab('login');
    document.getElementById('login-user').value = user;
  } else showToast(result.msg, 'error');
}

function toggleTheme() {
  const newTheme = state.settings.theme === 'dark' ? 'light' : 'dark';
  state.settings.theme = newTheme;
  Settings.save(state.settings);
  applyTheme(newTheme);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.innerHTML = `<i class="fas fa-${newTheme === 'dark' ? 'sun' : 'moon'}"></i>`;
}

function confirmLogout() {
  showConfirm('Are you sure you want to logout? Your data stays saved.', () => {
    Auth.logout();
    showToast('Logged out successfully', 'info');
  }, 'Logout');
}

// ============ DASHBOARD ============
function renderDashboard(container) {
  const trades = state.trades;
  const stats = Trades.getStats(trades);
  const quote = MOTIVATIONAL_QUOTES[new Date().getDate() % MOTIVATIONAL_QUOTES.length];
  const goals = state.goals;

  // Monthly trades for chart
  const now = new Date();
  const monthTrades = trades.filter(t => {
    const d = new Date(t.date || t.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  container.innerHTML = `
    <div class="mb-4">
      <div class="flex items-center justify-between mb-1">
        <div>
          <div class="page-title">Dashboard</div>
          <div class="page-subtitle">Welcome back, ${state.currentUser.username} 👋</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="setPage('settings')">
          <i class="fas fa-cog"></i> Settings
        </button>
      </div>
    </div>

    <!-- Quote Card -->
    <div class="quote-card mb-4">
      <p style="font-size:13px;font-style:italic;color:var(--text-secondary);margin-bottom:4px;padding-left:4px">"${quote.text}"</p>
      <p style="font-size:11px;color:var(--accent-cyan);font-weight:600">— ${quote.author}</p>
    </div>

    <!-- Stat Cards Grid -->
    <div class="grid-2 mb-4" id="stats-grid">
      ${buildStatCard('Total Trades', stats.total, 'fas fa-exchange-alt', 'var(--accent-cyan)', 'var(--accent-cyan-dim)', stats.total > 0 ? `${monthTrades.length} this month` : 'Start trading')}
      ${buildStatCard('Win Rate', stats.winRate.toFixed(1) + '%', 'fas fa-trophy', stats.winRate >= 50 ? 'var(--profit)' : 'var(--loss)', stats.winRate >= 50 ? 'var(--profit-dim)' : 'var(--loss-dim)', `${stats.wins}W / ${stats.losses}L / ${stats.be}BE`)}
      ${buildStatCard('Total P&L', fmtCurrency(stats.totalPnl), 'fas fa-dollar-sign', stats.totalPnl >= 0 ? 'var(--profit)' : 'var(--loss)', stats.totalPnl >= 0 ? 'var(--profit-dim)' : 'var(--loss-dim)', `Best: ${fmtCurrency(stats.bestTrade)}`)}
      ${buildStatCard('Avg RR', stats.avgRR.toFixed(2) + 'R', 'fas fa-balance-scale', 'var(--accent-cyan)', 'var(--accent-cyan-dim)', `PF: ${stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2)}`)}
    </div>

    <!-- Streak & Goals -->
    <div class="grid-2 mb-4">
      <div class="streak-card">
        <div style="font-size:28px;margin-bottom:4px">${stats.streakType === 'Win' ? '🔥' : stats.streakType === 'Loss' ? '❄️' : '⚡'}</div>
        <div style="font-size:24px;font-weight:900;font-family:'Poppins',sans-serif;color:${stats.streakType === 'Win' ? 'var(--profit)' : stats.streakType === 'Loss' ? 'var(--loss)' : 'var(--accent-cyan)'}">${stats.streakCount || 0}</div>
        <div style="font-size:11px;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:0.5px">${stats.streakType || 'No'} Streak</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Avg Win / Loss</div>
        <div style="margin-top:4px">
          <div class="flex items-center justify-between mb-1">
            <span style="font-size:12px;color:var(--profit)">Avg Win</span>
            <span style="font-size:13px;font-weight:700;color:var(--profit)">+$${stats.avgWin.toFixed(2)}</span>
          </div>
          <div class="flex items-center justify-between">
            <span style="font-size:12px;color:var(--loss)">Avg Loss</span>
            <span style="font-size:13px;font-weight:700;color:var(--loss)">-$${stats.avgLoss.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Equity Curve -->
    <div class="card mb-4">
      <div class="section-header">
        <div class="section-title"><i class="fas fa-chart-area"></i> Equity Curve</div>
        <span class="text-xs text-muted">${trades.length} trades</span>
      </div>
      <div class="chart-container" style="height:180px">
        <canvas id="equity-chart"></canvas>
      </div>
    </div>

    <!-- Monthly Performance -->
    <div class="card mb-4">
      <div class="section-header">
        <div class="section-title"><i class="fas fa-calendar-check"></i> Monthly P&L</div>
        <span class="text-xs text-muted">Last 6 months</span>
      </div>
      <div class="chart-container" style="height:160px">
        <canvas id="monthly-chart"></canvas>
      </div>
    </div>

    <!-- Recent Trades -->
    <div class="card mb-4">
      <div class="section-header">
        <div class="section-title"><i class="fas fa-history"></i> Recent Trades</div>
        <button class="btn btn-outline btn-sm" onclick="setPage('history')">View All</button>
      </div>
      ${buildRecentTradesTable(trades.slice(0, 5))}
    </div>

    <!-- Daily Goal -->
    ${buildDailyGoalCard(goals, trades)}
  `;

  // Init charts after render
  setTimeout(() => {
    initEquityChart(trades);
    initMonthlyChart(trades);
  }, 50);
}

function buildStatCard(label, value, icon, color, bg, sub) {
  return `
    <div class="stat-card">
      <div class="stat-icon" style="background:${bg};color:${color}">
        <i class="${icon}"></i>
      </div>
      <div class="stat-label">${label}</div>
      <div class="stat-value" style="color:${color}">${value}</div>
      <div class="stat-sub">${sub}</div>
    </div>
  `;
}

function buildRecentTradesTable(trades) {
  if (!trades.length) return `<div class="empty-state"><div class="empty-state-icon"><i class="fas fa-chart-line"></i></div><h3>No trades yet</h3><p>Start by adding your first trade</p><button class="btn btn-cyan" onclick="setPage('add')"><i class="fas fa-plus"></i> Add Trade</button></div>`;
  return `
    <div class="trade-table-wrapper">
      <table class="trade-table">
        <thead><tr>
          <th>Pair</th><th>Type</th><th>Result</th><th>P&L</th><th>RR</th><th>Date</th>
        </tr></thead>
        <tbody>
          ${trades.map(t => `
            <tr onclick="showTradeDetail('${t.id}')">
              <td><strong>${t.pair || '—'}</strong></td>
              <td>${typeBadge(t.type)}</td>
              <td>${resultBadge(t.result)}</td>
              <td class="${pnlClass(t.pnl)}" style="font-weight:700">${t.pnl > 0 ? '+' : ''}$${parseFloat(t.pnl || 0).toFixed(2)}</td>
              <td style="color:var(--accent-cyan)">${t.rr > 0 ? t.rr + 'R' : '—'}</td>
              <td class="text-muted text-sm">${fmtDate(t.date || t.createdAt)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function buildDailyGoalCard(goals, trades) {
  const today = new Date().toDateString();
  const todayTrades = trades.filter(t => new Date(t.date || t.createdAt).toDateString() === today);
  const todayPnl = todayTrades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
  const progress = goals.dailyTarget > 0 ? Math.min((todayPnl / goals.dailyTarget) * 100, 100) : 0;
  return `
    <div class="card mb-4">
      <div class="section-header">
        <div class="section-title"><i class="fas fa-bullseye"></i> Today's Performance</div>
        <span class="text-xs text-muted">${todayTrades.length} trades</span>
      </div>
      <div class="flex items-center justify-between mb-2">
        <span class="text-sm text-secondary">P&L Today</span>
        <span class="font-bold ${pnlClass(todayPnl)}">${todayPnl >= 0 ? '+' : ''}$${todayPnl.toFixed(2)}</span>
      </div>
      ${goals.dailyTarget > 0 ? `
        <div class="progress-bar mb-1">
          <div class="progress-fill" style="width:${progress}%;background:${todayPnl >= 0 ? 'var(--profit)' : 'var(--loss)'}"></div>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-xs text-muted">Goal: $${goals.dailyTarget}</span>
          <span class="text-xs ${todayPnl >= goals.dailyTarget ? 'text-profit' : 'text-muted'}">${progress.toFixed(0)}%</span>
        </div>
      ` : `<p class="text-xs text-muted">Set daily goals in <a href="#" onclick="setPage('settings')" style="color:var(--accent-cyan)">Settings</a></p>`}
    </div>
  `;
}

// ============ EQUITY CHART ============
function initEquityChart(trades) {
  const canvas = document.getElementById('equity-chart');
  if (!canvas) return;
  const sorted = [...trades].sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt));
  let equity = 0;
  const data = [0, ...sorted.map(t => { equity += parseFloat(t.pnl || 0); return parseFloat(equity.toFixed(2)); })];
  const labels = ['Start', ...sorted.map((t, i) => '#' + (i + 1))];
  const isDark = state.settings.theme === 'dark';
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

  if (state.charts.equity) state.charts.equity.destroy();
  state.charts.equity = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data,
        borderColor: equity >= 0 ? '#22C55E' : '#EF4444',
        backgroundColor: equity >= 0
          ? 'rgba(34,197,94,0.08)'
          : 'rgba(239,68,68,0.08)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointRadius: data.length > 30 ? 0 : 3,
        pointHoverRadius: 5,
        pointBackgroundColor: equity >= 0 ? '#22C55E' : '#EF4444',
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#0f1729' : '#fff',
          titleColor: textColor,
          bodyColor: equity >= 0 ? '#22C55E' : '#EF4444',
          borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
          borderWidth: 1,
          callbacks: { label: (ctx) => ' $' + ctx.parsed.y.toFixed(2) },
        },
      },
      scales: {
        x: { display: false },
        y: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { size: 10 }, callback: (v) => '$' + v },
          border: { display: false },
        },
      },
    },
  });
}

function initMonthlyChart(trades) {
  const canvas = document.getElementById('monthly-chart');
  if (!canvas) return;
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), month: d.getMonth(), year: d.getFullYear(), pnl: 0 });
  }
  trades.forEach(t => {
    const d = new Date(t.date || t.createdAt);
    const m = months.find(m => m.month === d.getMonth() && m.year === d.getFullYear());
    if (m) m.pnl += parseFloat(t.pnl || 0);
  });
  const isDark = state.settings.theme === 'dark';
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

  if (state.charts.monthly) state.charts.monthly.destroy();
  state.charts.monthly = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: months.map(m => m.label),
      datasets: [{
        data: months.map(m => parseFloat(m.pnl.toFixed(2))),
        backgroundColor: months.map(m => m.pnl >= 0 ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.7)'),
        borderColor: months.map(m => m.pnl >= 0 ? '#22C55E' : '#EF4444'),
        borderWidth: 1,
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#0f1729' : '#fff',
          titleColor: textColor,
          bodyColor: textColor,
          borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
          borderWidth: 1,
          callbacks: { label: (ctx) => ' $' + ctx.parsed.y.toFixed(2) },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } }, border: { display: false } },
        y: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { size: 10 }, callback: (v) => '$' + v },
          border: { display: false },
        },
      },
    },
  });
}

// ============ ADD TRADE PAGE ============
function renderAddTrade(container) {
  const isEdit = !!state.editingTradeId;
  const trade = isEdit ? Trades.getById(state.editingTradeId) : null;
  const val = (f) => trade ? trade[f] || '' : '';

  container.innerHTML = `
    <div class="mb-4">
      <div class="page-title">${isEdit ? 'Edit Trade' : 'Add Trade'}</div>
      <div class="page-subtitle">${isEdit ? 'Update trade details' : 'Record your trade with full details'}</div>
    </div>

    <form id="trade-form" onsubmit="handleTradeSubmit(event)">
      <!-- Basic Info -->
      <div class="card mb-4">
        <div class="section-title mb-3"><i class="fas fa-info-circle"></i> Trade Info</div>
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Pair *</label>
            <select class="form-control" id="t-pair" required>
              <option value="">Select Pair</option>
              ${PAIRS.map(p => `<option value="${p}" ${val('pair') === p ? 'selected' : ''}>${p}</option>`).join('')}
              <option value="custom">Custom...</option>
            </select>
          </div>
          <div class="form-group" id="custom-pair-group" style="${val('pair') && !PAIRS.includes(val('pair')) ? '' : 'display:none'}">
            <label class="form-label">Custom Pair</label>
            <input class="form-control" id="t-pair-custom" type="text" placeholder="e.g. GBPAUD" value="${!PAIRS.includes(val('pair')) ? val('pair') : ''}" />
          </div>
        </div>
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Trade Type *</label>
            <select class="form-control" id="t-type" required>
              <option value="Buy" ${val('type') === 'Buy' || !isEdit ? 'selected' : ''}>Buy (Long)</option>
              <option value="Sell" ${val('type') === 'Sell' ? 'selected' : ''}>Sell (Short)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Date *</label>
            <input class="form-control" id="t-date" type="date" value="${val('date') || new Date().toISOString().split('T')[0]}" required />
          </div>
        </div>
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Session</label>
            <select class="form-control" id="t-session">
              <option value="">Select Session</option>
              ${SESSION_TAGS.map(s => `<option value="${s}" ${val('session') === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Lot Size</label>
            <input class="form-control" id="t-lot" type="number" step="0.01" min="0.01" placeholder="0.10" value="${val('lot')}" />
          </div>
        </div>
      </div>

      <!-- Price Levels -->
      <div class="card mb-4">
        <div class="section-title mb-3"><i class="fas fa-crosshairs"></i> Price Levels</div>
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Entry Price *</label>
            <input class="form-control" id="t-entry" type="number" step="0.00001" placeholder="1.08500" value="${val('entry')}" oninput="autoCalcRR()" required />
          </div>
          <div class="form-group">
            <label class="form-label">Stop Loss</label>
            <input class="form-control" id="t-sl" type="number" step="0.00001" placeholder="1.08000" value="${val('sl')}" oninput="autoCalcRR()" />
          </div>
        </div>
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Take Profit</label>
            <input class="form-control" id="t-tp" type="number" step="0.00001" placeholder="1.09500" value="${val('tp')}" oninput="autoCalcRR()" />
          </div>
          <div class="form-group">
            <label class="form-label">Risk %</label>
            <input class="form-control" id="t-risk" type="number" step="0.1" min="0" max="100" placeholder="1.0" value="${val('risk')}" />
          </div>
        </div>
        <!-- RR Display -->
        <div class="risk-meter" id="rr-meter">
          <i class="fas fa-balance-scale" style="color:var(--accent-cyan)"></i>
          <div style="flex:1">
            <div class="text-xs text-muted mb-1">Risk:Reward Ratio</div>
            <div id="rr-display" style="font-size:20px;font-weight:900;color:var(--accent-cyan);font-family:'Poppins',sans-serif">${val('rr') ? val('rr') + 'R' : '—'}</div>
          </div>
        </div>
      </div>

      <!-- Result -->
      <div class="card mb-4">
        <div class="section-title mb-3"><i class="fas fa-flag-checkered"></i> Trade Result</div>
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Result *</label>
            <select class="form-control" id="t-result" required>
              <option value="Win" ${val('result') === 'Win' || !isEdit ? 'selected' : ''}>✅ Win</option>
              <option value="Loss" ${val('result') === 'Loss' ? 'selected' : ''}>❌ Loss</option>
              <option value="BE" ${val('result') === 'BE' ? 'selected' : ''}>➖ Break Even</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Profit / Loss ($) *</label>
            <input class="form-control" id="t-pnl" type="number" step="0.01" placeholder="e.g. 150.00 or -80.00" value="${val('pnl')}" required />
          </div>
        </div>
      </div>

      <!-- Psychology -->
      <div class="card mb-4">
        <div class="section-title mb-3"><i class="fas fa-brain"></i> Psychology & Notes</div>
        <div class="form-group mb-3">
          <label class="form-label">Emotion Before Trade</label>
          <div class="chip-scroll" id="emotion-chips">
            ${EMOTIONS.map(e => `<button type="button" class="chip ${val('emotion') === e ? 'active' : ''}" onclick="selectChip(this,'emotion')">${e}</button>`).join('')}
          </div>
          <input type="hidden" id="t-emotion" value="${val('emotion')}" />
        </div>
        <div class="form-group mb-3">
          <label class="form-label">Mistake Tags (optional)</label>
          <div class="chip-scroll" id="mistake-chips">
            ${MISTAKE_TAGS.map(m => `<button type="button" class="chip ${val('mistake') === m ? 'active' : ''}" onclick="selectChip(this,'mistake')">${m}</button>`).join('')}
          </div>
          <input type="hidden" id="t-mistake" value="${val('mistake')}" />
        </div>
        <div class="form-group mb-3">
          <label class="form-label">Strategy / Setup</label>
          <input class="form-control" id="t-strategy" type="text" placeholder="e.g. Breakout, ICT OB, Supply/Demand..." value="${val('strategy')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Notes</label>
          <textarea class="form-control" id="t-notes" rows="3" placeholder="Trade analysis, lessons learned, market conditions...">${val('notes')}</textarea>
        </div>
      </div>

      <!-- Screenshot -->
      <div class="card mb-4">
        <div class="section-title mb-3"><i class="fas fa-image"></i> Chart Screenshot</div>
        <div id="screenshot-preview-wrap" style="${val('screenshot') ? '' : 'display:none'}">
          <div class="screenshot-preview mb-3">
            <img id="screenshot-preview-img" src="${val('screenshot')}" alt="Trade Screenshot" />
            <button type="button" class="screenshot-remove" onclick="removeScreenshot()"><i class="fas fa-times"></i></button>
          </div>
        </div>
        <div class="upload-zone" id="upload-zone" style="${val('screenshot') ? 'display:none' : ''}">
          <input type="file" accept="image/*" onchange="handleScreenshotUpload(event)" id="screenshot-input" />
          <div class="upload-icon"><i class="fas fa-cloud-upload-alt"></i></div>
          <div class="upload-text"><strong>Click to upload</strong> or drag & drop</div>
          <div class="text-xs text-muted mt-2">PNG, JPG, WebP (max 5MB)</div>
        </div>
        <input type="hidden" id="t-screenshot" value="${val('screenshot')}" />
      </div>

      <!-- Submit -->
      <div class="flex gap-3 mb-5">
        ${isEdit ? `<button type="button" class="btn btn-outline flex-1" onclick="cancelEdit()"><i class="fas fa-times"></i> Cancel</button>` : ''}
        <button type="submit" class="btn btn-cyan flex-1 btn-lg">
          <i class="fas fa-${isEdit ? 'save' : 'plus-circle'}"></i> ${isEdit ? 'Update Trade' : 'Add Trade'}
        </button>
      </div>
    </form>
  `;

  // Pair custom toggle
  document.getElementById('t-pair').addEventListener('change', function () {
    const customGroup = document.getElementById('custom-pair-group');
    customGroup.style.display = this.value === 'custom' ? '' : 'none';
    if (this.value !== 'custom') document.getElementById('t-pair-custom').value = '';
  });
}

function selectChip(el, field) {
  const container = el.parentElement;
  container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  const hidden = document.getElementById('t-' + field);
  if (hidden && hidden.value === el.textContent) {
    hidden.value = '';
  } else {
    el.classList.add('active');
    if (hidden) hidden.value = el.textContent;
  }
}

function autoCalcRR() {
  const entry = document.getElementById('t-entry')?.value;
  const sl = document.getElementById('t-sl')?.value;
  const tp = document.getElementById('t-tp')?.value;
  const type = document.getElementById('t-type')?.value;
  const rr = calcRR(entry, sl, tp, type);
  const display = document.getElementById('rr-display');
  if (display) {
    display.textContent = rr > 0 ? rr + 'R' : '—';
    display.style.color = rr >= 2 ? 'var(--profit)' : rr >= 1 ? 'var(--accent-cyan)' : 'var(--loss)';
  }
}

function handleScreenshotUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('Image too large (max 5MB)', 'error'); return; }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const b64 = ev.target.result;
    document.getElementById('t-screenshot').value = b64;
    document.getElementById('screenshot-preview-img').src = b64;
    document.getElementById('screenshot-preview-wrap').style.display = '';
    document.getElementById('upload-zone').style.display = 'none';
    showToast('Screenshot uploaded', 'success');
  };
  reader.readAsDataURL(file);
}

function removeScreenshot() {
  document.getElementById('t-screenshot').value = '';
  document.getElementById('screenshot-preview-wrap').style.display = 'none';
  document.getElementById('upload-zone').style.display = '';
  document.getElementById('screenshot-input').value = '';
}

function handleTradeSubmit(e) {
  e.preventDefault();
  const pairSel = document.getElementById('t-pair').value;
  const pairCustom = document.getElementById('t-pair-custom').value.trim();
  const pair = pairSel === 'custom' ? pairCustom : pairSel;
  if (!pair) { showToast('Please select or enter a pair', 'error'); return; }

  const entry = parseFloat(document.getElementById('t-entry').value) || 0;
  const sl = parseFloat(document.getElementById('t-sl').value) || 0;
  const tp = parseFloat(document.getElementById('t-tp').value) || 0;
  const type = document.getElementById('t-type').value;

  const trade = {
    pair,
    type,
    date: document.getElementById('t-date').value,
    session: document.getElementById('t-session').value,
    lot: parseFloat(document.getElementById('t-lot').value) || 0,
    entry,
    sl,
    tp,
    risk: parseFloat(document.getElementById('t-risk').value) || 0,
    rr: calcRR(entry, sl, tp, type),
    result: document.getElementById('t-result').value,
    pnl: parseFloat(document.getElementById('t-pnl').value) || 0,
    emotion: document.getElementById('t-emotion').value,
    mistake: document.getElementById('t-mistake').value,
    strategy: document.getElementById('t-strategy').value,
    notes: document.getElementById('t-notes').value,
    screenshot: document.getElementById('t-screenshot').value,
  };

  if (state.editingTradeId) {
    Trades.update(state.editingTradeId, trade);
    state.editingTradeId = null;
    showToast('Trade updated successfully!', 'success');
  } else {
    Trades.add(trade);
    showToast('Trade added successfully!', 'success');
  }
  state.trades = Trades.getAll();
  setPage('history');
}

function cancelEdit() {
  state.editingTradeId = null;
  setPage('history');
}

// ============ TRADE HISTORY ============
function renderHistory(container) {
  let trades = state.trades;
  const { search, pair, result, dateFrom, dateTo, session } = state.filterState;

  // Apply filters
  if (search) {
    const q = search.toLowerCase();
    trades = trades.filter(t =>
      (t.pair || '').toLowerCase().includes(q) ||
      (t.notes || '').toLowerCase().includes(q) ||
      (t.strategy || '').toLowerCase().includes(q)
    );
  }
  if (pair) trades = trades.filter(t => t.pair === pair);
  if (result) trades = trades.filter(t => t.result === result);
  if (dateFrom) trades = trades.filter(t => (t.date || t.createdAt?.substr(0, 10)) >= dateFrom);
  if (dateTo) trades = trades.filter(t => (t.date || t.createdAt?.substr(0, 10)) <= dateTo);

  const stats = Trades.getStats(trades);
  const allPairs = [...new Set(state.trades.map(t => t.pair))].filter(Boolean);

  container.innerHTML = `
    <div class="mb-4">
      <div class="page-title">Trade History</div>
      <div class="page-subtitle">${trades.length} trade${trades.length !== 1 ? 's' : ''} · ${fmtCurrency(stats.totalPnl)} P&L</div>
    </div>

    <!-- Filters -->
    <div class="filter-bar mb-4">
      <div class="search-input-wrap">
        <i class="fas fa-search"></i>
        <input type="text" placeholder="Search trades..." value="${search}" oninput="updateFilter('search',this.value)" />
      </div>
      <select class="filter-select" onchange="updateFilter('pair',this.value)">
        <option value="">All Pairs</option>
        ${allPairs.map(p => `<option value="${p}" ${pair === p ? 'selected' : ''}>${p}</option>`).join('')}
      </select>
      <select class="filter-select" onchange="updateFilter('result',this.value)">
        <option value="">All Results</option>
        <option value="Win" ${result === 'Win' ? 'selected' : ''}>Win</option>
        <option value="Loss" ${result === 'Loss' ? 'selected' : ''}>Loss</option>
        <option value="BE" ${result === 'BE' ? 'selected' : ''}>BE</option>
      </select>
      <input type="date" class="filter-select" style="width:130px" value="${dateFrom}" onchange="updateFilter('dateFrom',this.value)" title="From date" />
      <input type="date" class="filter-select" style="width:130px" value="${dateTo}" onchange="updateFilter('dateTo',this.value)" title="To date" />
      ${(search || pair || result || dateFrom || dateTo) ? `<button class="btn btn-outline btn-sm" onclick="clearFilters()"><i class="fas fa-times"></i> Clear</button>` : ''}
    </div>

    <!-- Summary strip -->
    ${trades.length > 0 ? `
      <div class="flex gap-3 mb-4" style="overflow-x:auto;padding-bottom:4px">
        <div class="card" style="min-width:100px;padding:12px;text-align:center;flex-shrink:0">
          <div class="text-xs text-muted mb-1">Total</div>
          <div class="font-bold">${trades.length}</div>
        </div>
        <div class="card" style="min-width:100px;padding:12px;text-align:center;flex-shrink:0">
          <div class="text-xs text-muted mb-1">Win Rate</div>
          <div class="font-bold ${stats.winRate >= 50 ? 'text-profit' : 'text-loss'}">${stats.winRate.toFixed(1)}%</div>
        </div>
        <div class="card" style="min-width:100px;padding:12px;text-align:center;flex-shrink:0">
          <div class="text-xs text-muted mb-1">P&L</div>
          <div class="font-bold ${pnlClass(stats.totalPnl)}">${fmtCurrency(stats.totalPnl)}</div>
        </div>
        <div class="card" style="min-width:100px;padding:12px;text-align:center;flex-shrink:0">
          <div class="text-xs text-muted mb-1">Avg RR</div>
          <div class="font-bold text-cyan">${stats.avgRR.toFixed(2)}R</div>
        </div>
      </div>
    ` : ''}

    <!-- Trade Table -->
    <div class="card p-0">
      ${trades.length === 0 ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i class="fas fa-search"></i></div>
          <h3>${state.trades.length === 0 ? 'No trades yet' : 'No matching trades'}</h3>
          <p>${state.trades.length === 0 ? 'Start journaling your trades for better performance tracking' : 'Try adjusting your filters'}</p>
          ${state.trades.length === 0 ? `<button class="btn btn-cyan" onclick="setPage('add')"><i class="fas fa-plus"></i> Add First Trade</button>` : ''}
        </div>
      ` : `
        <div class="trade-table-wrapper">
          <table class="trade-table">
            <thead><tr>
              <th>Date</th><th>Pair</th><th>Type</th><th>Result</th>
              <th>P&L</th><th>RR</th><th>Risk%</th><th style="width:80px">Actions</th>
            </tr></thead>
            <tbody>
              ${trades.map(t => `
                <tr onclick="showTradeDetail('${t.id}')">
                  <td class="text-sm text-muted nowrap">${fmtDate(t.date || t.createdAt)}</td>
                  <td><strong>${t.pair || '—'}</strong>${t.session ? `<br><span class="text-xs text-muted">${t.session}</span>` : ''}</td>
                  <td>${typeBadge(t.type)}</td>
                  <td>${resultBadge(t.result)}</td>
                  <td class="${pnlClass(t.pnl)}" style="font-weight:700;nowrap">${t.pnl > 0 ? '+' : ''}$${parseFloat(t.pnl || 0).toFixed(2)}</td>
                  <td style="color:var(--accent-cyan);font-weight:600">${t.rr > 0 ? t.rr + 'R' : '—'}</td>
                  <td class="text-muted">${t.risk > 0 ? t.risk + '%' : '—'}</td>
                  <td onclick="event.stopPropagation()">
                    <div class="flex gap-1">
                      <button class="btn btn-icon btn-outline btn-sm" onclick="editTrade('${t.id}')" title="Edit"><i class="fas fa-edit"></i></button>
                      <button class="btn btn-icon btn-danger btn-sm" onclick="deleteTrade('${t.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function updateFilter(key, value) {
  state.filterState[key] = value;
  renderPage();
}

function clearFilters() {
  state.filterState = { search: '', pair: '', result: '', dateFrom: '', dateTo: '' };
  renderPage();
}

function editTrade(id) {
  state.editingTradeId = id;
  setPage('add');
}

function deleteTrade(id) {
  showConfirm('Delete this trade permanently? This cannot be undone.', () => {
    Trades.delete(id);
    state.trades = Trades.getAll();
    showToast('Trade deleted', 'info');
    renderPage();
  }, 'Delete Trade');
}

function showTradeDetail(id) {
  const trade = Trades.getById(id);
  if (!trade) return;
  showModal(`
    <div class="modal-header">
      <span class="modal-title">Trade Detail – ${trade.pair}</span>
      <button class="modal-close" onclick="closeModal()"><i class="fas fa-times"></i></button>
    </div>
    <div class="modal-body" style="padding-top:16px">
      <div class="flex items-center gap-3 mb-4">
        ${typeBadge(trade.type)} ${resultBadge(trade.result)}
        <span class="text-muted text-sm">${fmtDate(trade.date || trade.createdAt)}</span>
        ${trade.session ? `<span class="chip">${trade.session}</span>` : ''}
      </div>
      <div class="grid-2 mb-4">
        <div class="card" style="padding:14px">
          <div class="text-xs text-muted mb-1">P&L</div>
          <div style="font-size:22px;font-weight:900;font-family:'Poppins',sans-serif" class="${pnlClass(trade.pnl)}">${trade.pnl > 0 ? '+' : ''}$${parseFloat(trade.pnl || 0).toFixed(2)}</div>
        </div>
        <div class="card" style="padding:14px">
          <div class="text-xs text-muted mb-1">Risk:Reward</div>
          <div style="font-size:22px;font-weight:900;font-family:'Poppins',sans-serif;color:var(--accent-cyan)">${trade.rr > 0 ? trade.rr + 'R' : '—'}</div>
        </div>
      </div>
      <div class="card mb-3" style="padding:14px">
        <div class="grid-2" style="gap:12px">
          <div><div class="text-xs text-muted">Entry</div><div class="font-bold">${trade.entry || '—'}</div></div>
          <div><div class="text-xs text-muted">Stop Loss</div><div class="font-bold text-loss">${trade.sl || '—'}</div></div>
          <div><div class="text-xs text-muted">Take Profit</div><div class="font-bold text-profit">${trade.tp || '—'}</div></div>
          <div><div class="text-xs text-muted">Lot Size</div><div class="font-bold">${trade.lot || '—'}</div></div>
          <div><div class="text-xs text-muted">Risk %</div><div class="font-bold">${trade.risk > 0 ? trade.risk + '%' : '—'}</div></div>
          <div><div class="text-xs text-muted">Strategy</div><div class="font-bold">${trade.strategy || '—'}</div></div>
        </div>
      </div>
      ${trade.emotion || trade.mistake ? `
        <div class="flex gap-2 mb-3" style="flex-wrap:wrap">
          ${trade.emotion ? `<span class="chip active">${trade.emotion}</span>` : ''}
          ${trade.mistake ? `<span class="chip" style="background:var(--loss-dim);color:var(--loss);border-color:rgba(239,68,68,0.3)">${trade.mistake}</span>` : ''}
        </div>
      ` : ''}
      ${trade.notes ? `
        <div class="card mb-3" style="padding:14px">
          <div class="text-xs text-muted mb-1">Notes</div>
          <p style="font-size:13px;line-height:1.6;color:var(--text-secondary)">${trade.notes}</p>
        </div>
      ` : ''}
      ${trade.screenshot ? `
        <div class="screenshot-preview mb-3">
          <img src="${trade.screenshot}" alt="Trade Screenshot" style="max-height:250px;object-fit:contain;width:100%" />
        </div>
      ` : ''}
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal();editTrade('${trade.id}')"><i class="fas fa-edit"></i> Edit</button>
      <button class="btn btn-danger" onclick="closeModal();deleteTrade('${trade.id}')"><i class="fas fa-trash"></i> Delete</button>
    </div>
  `);
}

// ============ CALENDAR ============
function renderCalendar(container) {
  const trades = state.trades;
  const month = state.calendarMonth;
  const year = month.getFullYear();
  const monthIdx = month.getMonth();
  const monthName = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const today = new Date();

  // Build trade map by date
  const tradesByDate = {};
  trades.forEach(t => {
    const d = t.date || new Date(t.createdAt).toISOString().split('T')[0];
    if (!tradesByDate[d]) tradesByDate[d] = [];
    tradesByDate[d].push(t);
  });

  const firstDay = new Date(year, monthIdx, 1).getDay();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selDay = state.selectedCalDay;
  const selDateStr = selDay ? `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(selDay).padStart(2, '0')}` : null;
  const selTrades = selDateStr ? (tradesByDate[selDateStr] || []) : [];

  container.innerHTML = `
    <div class="mb-4">
      <div class="page-title">Calendar View</div>
      <div class="page-subtitle">Daily trading performance overview</div>
    </div>

    <!-- Month navigation -->
    <div class="flex items-center justify-between mb-4">
      <button class="btn btn-outline btn-sm" onclick="changeCalMonth(-1)"><i class="fas fa-chevron-left"></i></button>
      <span class="font-poppins font-bold" style="font-size:16px">${monthName}</span>
      <button class="btn btn-outline btn-sm" onclick="changeCalMonth(1)"><i class="fas fa-chevron-right"></i></button>
    </div>

    <!-- Calendar grid -->
    <div class="card mb-4 p-0" style="padding:14px">
      <div class="calendar-grid" style="margin-bottom:8px">
        ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<div class="calendar-day-header">${d}</div>`).join('')}
      </div>
      <div class="calendar-grid">
        ${cells.map(day => {
          if (!day) return `<div class="calendar-day empty"></div>`;
          const dateStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dayTrades = tradesByDate[dateStr] || [];
          const dayPnl = dayTrades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
          const isToday = today.getDate() === day && today.getMonth() === monthIdx && today.getFullYear() === year;
          const cls = ['calendar-day',
            isToday ? 'today' : '',
            dayTrades.length > 0 ? (dayPnl >= 0 ? 'profit' : 'loss') : '',
            selDay === day ? 'selected' : '',
          ].filter(Boolean).join(' ');
          return `<div class="${cls}" onclick="selectCalDay(${day})">
            <div class="cal-day-num">${day}</div>
            ${dayTrades.length > 0 ? `
              <div class="cal-pnl ${dayPnl >= 0 ? 'text-profit' : 'text-loss'}">${dayPnl >= 0 ? '+' : ''}$${Math.abs(dayPnl).toFixed(0)}</div>
              <div class="cal-trades">${dayTrades.length}T</div>
            ` : ''}
          </div>`;
        }).join('')}
      </div>
    </div>

    <!-- Legend -->
    <div class="flex gap-3 mb-4" style="flex-wrap:wrap">
      <div class="flex items-center gap-1 text-xs text-muted"><div style="width:12px;height:12px;background:var(--profit-dim);border:1px solid rgba(34,197,94,0.4);border-radius:3px"></div> Profit Day</div>
      <div class="flex items-center gap-1 text-xs text-muted"><div style="width:12px;height:12px;background:var(--loss-dim);border:1px solid rgba(239,68,68,0.4);border-radius:3px"></div> Loss Day</div>
      <div class="flex items-center gap-1 text-xs text-muted"><div style="width:12px;height:12px;border:2px solid var(--accent-cyan);border-radius:3px"></div> Today</div>
    </div>

    <!-- Selected day trades -->
    ${selDay ? `
      <div class="mb-4">
        <div class="section-header">
          <div class="section-title"><i class="fas fa-calendar-day"></i> ${selDateStr} Trades</div>
          <span class="text-xs text-muted">${selTrades.length} trade(s)</span>
        </div>
        ${selTrades.length > 0 ? `
          <div class="card p-0">
            <div class="trade-table-wrapper">
              <table class="trade-table">
                <thead><tr><th>Pair</th><th>Type</th><th>Result</th><th>P&L</th><th>RR</th></tr></thead>
                <tbody>
                  ${selTrades.map(t => `
                    <tr onclick="showTradeDetail('${t.id}')">
                      <td><strong>${t.pair}</strong></td>
                      <td>${typeBadge(t.type)}</td>
                      <td>${resultBadge(t.result)}</td>
                      <td class="${pnlClass(t.pnl)}" style="font-weight:700">${t.pnl > 0 ? '+' : ''}$${parseFloat(t.pnl || 0).toFixed(2)}</td>
                      <td style="color:var(--accent-cyan)">${t.rr > 0 ? t.rr + 'R' : '—'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `<div class="card"><p class="text-muted text-sm text-center" style="padding:20px">No trades on this day</p></div>`}
      </div>
    ` : ''}

    <!-- Monthly summary -->
    <div class="card">
      <div class="section-title mb-3"><i class="fas fa-chart-bar"></i> ${month.toLocaleDateString('en-US', { month: 'long' })} Summary</div>
      <div class="grid-2">
        ${(() => {
          const mTrades = trades.filter(t => {
            const d = new Date(t.date || t.createdAt);
            return d.getMonth() === monthIdx && d.getFullYear() === year;
          });
          const mStats = Trades.getStats(mTrades);
          return `
            <div><div class="text-xs text-muted">Trades</div><div class="font-bold">${mStats.total}</div></div>
            <div><div class="text-xs text-muted">Win Rate</div><div class="font-bold ${mStats.winRate >= 50 ? 'text-profit' : 'text-loss'}">${mStats.winRate.toFixed(1)}%</div></div>
            <div><div class="text-xs text-muted">P&L</div><div class="font-bold ${pnlClass(mStats.totalPnl)}">${fmtCurrency(mStats.totalPnl)}</div></div>
            <div><div class="text-xs text-muted">Avg RR</div><div class="font-bold text-cyan">${mStats.avgRR.toFixed(2)}R</div></div>
          `;
        })()}
      </div>
    </div>
  `;
}

function changeCalMonth(dir) {
  const m = state.calendarMonth;
  state.calendarMonth = new Date(m.getFullYear(), m.getMonth() + dir, 1);
  state.selectedCalDay = null;
  renderPage();
}

function selectCalDay(day) {
  state.selectedCalDay = state.selectedCalDay === day ? null : day;
  renderPage();
}

// ============ ANALYTICS ============
function renderAnalytics(container) {
  const trades = state.trades;
  const stats = Trades.getStats(trades);

  container.innerHTML = `
    <div class="mb-4">
      <div class="page-title">Analytics</div>
      <div class="page-subtitle">Deep dive into your trading performance</div>
    </div>

    <!-- Performance overview -->
    <div class="grid-2 mb-4">
      ${buildStatCard('Profit Factor', stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2), 'fas fa-chart-pie', 'var(--accent-cyan)', 'var(--accent-cyan-dim)', 'Gross P / Gross L')}
      ${buildStatCard('Best Trade', '+$' + stats.bestTrade.toFixed(2), 'fas fa-crown', 'var(--profit)', 'var(--profit-dim)', 'Worst: -$' + Math.abs(stats.worstTrade).toFixed(2))}
    </div>

    <!-- Charts: Win Rate by Pair + Win Rate by Day -->
    <div class="analytics-grid mb-4">
      <div class="card">
        <div class="section-title mb-3"><i class="fas fa-trophy"></i> Win Rate by Pair</div>
        <div class="chart-container" style="height:200px"><canvas id="pair-chart"></canvas></div>
      </div>
      <div class="card">
        <div class="section-title mb-3"><i class="fas fa-calendar-week"></i> P&L by Weekday</div>
        <div class="chart-container" style="height:200px"><canvas id="weekday-chart"></canvas></div>
      </div>
    </div>

    <!-- RR Distribution -->
    <div class="card mb-4">
      <div class="section-title mb-3"><i class="fas fa-balance-scale"></i> RR Distribution</div>
      <div class="chart-container" style="height:180px"><canvas id="rr-chart"></canvas></div>
    </div>

    <!-- Emotion Analysis -->
    <div class="analytics-grid mb-4">
      <div class="card">
        <div class="section-title mb-3"><i class="fas fa-brain"></i> Emotion Analysis</div>
        <div class="chart-container" style="height:200px"><canvas id="emotion-chart"></canvas></div>
      </div>
      <div class="card">
        <div class="section-title mb-3"><i class="fas fa-exclamation-triangle"></i> Mistake Frequency</div>
        <div class="chart-container" style="height:200px"><canvas id="mistake-chart"></canvas></div>
      </div>
    </div>

    <!-- Risk vs Reward Scatter -->
    <div class="card mb-4">
      <div class="section-title mb-3"><i class="fas fa-scatter-chart"></i> Risk % vs P&L</div>
      <div class="chart-container" style="height:200px"><canvas id="scatter-chart"></canvas></div>
    </div>

    <!-- Pair performance table -->
    <div class="card mb-4">
      <div class="section-title mb-3"><i class="fas fa-table"></i> Pair Performance</div>
      ${buildPairTable(trades)}
    </div>
  `;

  setTimeout(() => {
    initAnalyticsCharts(trades);
  }, 50);
}

function buildPairTable(trades) {
  const pairMap = {};
  trades.forEach(t => {
    if (!pairMap[t.pair]) pairMap[t.pair] = { pair: t.pair, total: 0, wins: 0, losses: 0, pnl: 0 };
    pairMap[t.pair].total++;
    if (t.result === 'Win') pairMap[t.pair].wins++;
    if (t.result === 'Loss') pairMap[t.pair].losses++;
    pairMap[t.pair].pnl += parseFloat(t.pnl || 0);
  });
  const pairs = Object.values(pairMap).sort((a, b) => b.pnl - a.pnl);
  if (!pairs.length) return `<p class="text-muted text-sm text-center" style="padding:20px">No data yet</p>`;
  return `
    <div class="trade-table-wrapper">
      <table class="trade-table">
        <thead><tr><th>Pair</th><th>Trades</th><th>Win Rate</th><th>P&L</th></tr></thead>
        <tbody>
          ${pairs.map(p => {
            const wr = p.wins + p.losses > 0 ? ((p.wins / (p.wins + p.losses)) * 100).toFixed(1) : 0;
            return `<tr>
              <td><strong>${p.pair}</strong></td>
              <td>${p.total}</td>
              <td class="${parseFloat(wr) >= 50 ? 'text-profit' : 'text-loss'}">${wr}%</td>
              <td class="${pnlClass(p.pnl)}" style="font-weight:700">${p.pnl >= 0 ? '+' : ''}$${p.pnl.toFixed(2)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function initAnalyticsCharts(trades) {
  const isDark = state.settings.theme === 'dark';
  const textColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  const destroyChart = (key) => { if (state.analyticsCharts[key]) { state.analyticsCharts[key].destroy(); } };

  // Win rate by pair (horizontal bar)
  const pairMap = {};
  trades.forEach(t => {
    if (!pairMap[t.pair]) pairMap[t.pair] = { wins: 0, total: 0 };
    pairMap[t.pair].total++;
    if (t.result === 'Win') pairMap[t.pair].wins++;
  });
  const pairLabels = Object.keys(pairMap).slice(0, 8);
  const pairRates = pairLabels.map(p => pairMap[p].total > 0 ? parseFloat(((pairMap[p].wins / pairMap[p].total) * 100).toFixed(1)) : 0);

  destroyChart('pair');
  const pairCanvas = document.getElementById('pair-chart');
  if (pairCanvas && pairLabels.length > 0) {
    state.analyticsCharts.pair = new Chart(pairCanvas, {
      type: 'bar',
      data: {
        labels: pairLabels,
        datasets: [{ data: pairRates, backgroundColor: pairRates.map(r => r >= 50 ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.7)'), borderRadius: 6 }],
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + c.parsed.x + '%' } } },
        scales: {
          x: { max: 100, grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 }, callback: (v) => v + '%' }, border: { display: false } },
          y: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } }, border: { display: false } },
        },
      },
    });
  } else if (pairCanvas) {
    pairCanvas.parentElement.innerHTML = '<p class="text-muted text-sm text-center" style="padding:40px">No data yet</p>';
  }

  // P&L by Weekday
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayPnl = Array(7).fill(0);
  trades.forEach(t => {
    const d = new Date(t.date || t.createdAt).getDay();
    dayPnl[d] += parseFloat(t.pnl || 0);
  });

  destroyChart('weekday');
  const wdCanvas = document.getElementById('weekday-chart');
  if (wdCanvas) {
    state.analyticsCharts.weekday = new Chart(wdCanvas, {
      type: 'bar',
      data: {
        labels: days,
        datasets: [{ data: dayPnl.map(v => parseFloat(v.toFixed(2))), backgroundColor: dayPnl.map(v => v >= 0 ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.7)'), borderRadius: 6 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } }, border: { display: false } },
          y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 }, callback: (v) => '$' + v }, border: { display: false } },
        },
      },
    });
  }

  // RR Distribution
  const rrBuckets = { '0-0.5': 0, '0.5-1': 0, '1-1.5': 0, '1.5-2': 0, '2-3': 0, '3+': 0 };
  trades.filter(t => t.rr > 0).forEach(t => {
    const r = parseFloat(t.rr);
    if (r < 0.5) rrBuckets['0-0.5']++;
    else if (r < 1) rrBuckets['0.5-1']++;
    else if (r < 1.5) rrBuckets['1-1.5']++;
    else if (r < 2) rrBuckets['1.5-2']++;
    else if (r < 3) rrBuckets['2-3']++;
    else rrBuckets['3+']++;
  });

  destroyChart('rr');
  const rrCanvas = document.getElementById('rr-chart');
  if (rrCanvas) {
    state.analyticsCharts.rr = new Chart(rrCanvas, {
      type: 'bar',
      data: {
        labels: Object.keys(rrBuckets),
        datasets: [{ data: Object.values(rrBuckets), backgroundColor: ['#EF4444','#F97316','#EAB308','#22C55E','#06B6D4','#6366F1'].map(c => c + 'bb'), borderRadius: 6 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } }, border: { display: false } },
          y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 }, stepSize: 1 }, border: { display: false } },
        },
      },
    });
  }

  // Emotion Analysis (donut)
  const emotionMap = {};
  trades.filter(t => t.emotion).forEach(t => { emotionMap[t.emotion] = (emotionMap[t.emotion] || 0) + 1; });
  const eLabels = Object.keys(emotionMap);
  const eData = Object.values(emotionMap);
  const ePalette = ['#06B6D4','#22C55E','#F59E0B','#EF4444','#8B5CF6','#EC4899','#14B8A6','#F97316','#6366F1','#84CC16'];

  destroyChart('emotion');
  const emCanvas = document.getElementById('emotion-chart');
  if (emCanvas && eLabels.length > 0) {
    state.analyticsCharts.emotion = new Chart(emCanvas, {
      type: 'doughnut',
      data: { labels: eLabels, datasets: [{ data: eData, backgroundColor: ePalette.slice(0, eLabels.length), borderWidth: 2, borderColor: isDark ? '#0f1729' : '#fff' }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'right', labels: { color: textColor, font: { size: 10 }, boxWidth: 10, padding: 8 } } },
      },
    });
  } else if (emCanvas) {
    emCanvas.parentElement.innerHTML = '<p class="text-muted text-sm text-center" style="padding:40px">No emotion data</p>';
  }

  // Mistake Frequency (bar)
  const mistakeMap = {};
  trades.filter(t => t.mistake).forEach(t => { mistakeMap[t.mistake] = (mistakeMap[t.mistake] || 0) + 1; });
  const mLabels = Object.keys(mistakeMap).slice(0, 6);
  const mData = mLabels.map(k => mistakeMap[k]);

  destroyChart('mistake');
  const mkCanvas = document.getElementById('mistake-chart');
  if (mkCanvas && mLabels.length > 0) {
    state.analyticsCharts.mistake = new Chart(mkCanvas, {
      type: 'bar',
      data: { labels: mLabels, datasets: [{ data: mData, backgroundColor: 'rgba(239,68,68,0.7)', borderRadius: 6 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 }, stepSize: 1 }, border: { display: false } },
          y: { grid: { display: false }, ticks: { color: textColor, font: { size: 9 } }, border: { display: false } },
        },
      },
    });
  } else if (mkCanvas) {
    mkCanvas.parentElement.innerHTML = '<p class="text-muted text-sm text-center" style="padding:40px">No mistake data</p>';
  }

  // Risk vs P&L scatter
  const scatterData = trades.filter(t => t.risk > 0).map(t => ({ x: parseFloat(t.risk), y: parseFloat(t.pnl || 0) }));

  destroyChart('scatter');
  const scCanvas = document.getElementById('scatter-chart');
  if (scCanvas && scatterData.length > 0) {
    state.analyticsCharts.scatter = new Chart(scCanvas, {
      type: 'scatter',
      data: {
        datasets: [{
          data: scatterData,
          backgroundColor: scatterData.map(d => d.y >= 0 ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.7)'),
          pointRadius: 5,
          pointHoverRadius: 7,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { title: { display: true, text: 'Risk %', color: textColor, font: { size: 10 } }, grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 }, callback: (v) => v + '%' }, border: { display: false } },
          y: { title: { display: true, text: 'P&L $', color: textColor, font: { size: 10 } }, grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 }, callback: (v) => '$' + v }, border: { display: false } },
        },
      },
    });
  } else if (scCanvas) {
    scCanvas.parentElement.innerHTML = '<p class="text-muted text-sm text-center" style="padding:40px">Add trades with Risk% to see scatter</p>';
  }
}

// ============ SETTINGS ============
function renderSettings(container) {
  const settings = state.settings;
  const goals = state.goals;
  const trades = state.trades;

  container.innerHTML = `
    <div class="mb-4">
      <div class="page-title">Settings</div>
      <div class="page-subtitle">Manage your app preferences</div>
    </div>

    <!-- Account -->
    <div class="settings-section">
      <div class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;letter-spacing:1px;padding:0 4px">Account</div>
      <div class="settings-item">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:var(--accent-blue-dim);color:var(--accent-cyan)"><i class="fas fa-user"></i></div>
          <div>
            <div class="settings-item-title">${state.currentUser.username}</div>
            <div class="settings-item-desc">Logged in since ${new Date(state.currentUser.loginTime).toLocaleDateString()}</div>
          </div>
        </div>
      </div>
      <div class="settings-item" style="cursor:pointer" onclick="showChangePassword()">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:var(--neutral-dim);color:var(--neutral)"><i class="fas fa-key"></i></div>
          <div>
            <div class="settings-item-title">Change Password</div>
            <div class="settings-item-desc">Update your login password</div>
          </div>
        </div>
        <i class="fas fa-chevron-right text-muted"></i>
      </div>
    </div>

    <!-- Appearance -->
    <div class="settings-section">
      <div class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;letter-spacing:1px;padding:0 4px">Appearance</div>
      <div class="settings-item">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:rgba(99,102,241,0.15);color:#818cf8"><i class="fas fa-moon"></i></div>
          <div>
            <div class="settings-item-title">Dark Mode</div>
            <div class="settings-item-desc">Toggle dark/light theme</div>
          </div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" ${settings.theme === 'dark' ? 'checked' : ''} onchange="toggleTheme()" />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <!-- Goals -->
    <div class="settings-section">
      <div class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;letter-spacing:1px;padding:0 4px">Daily Goals</div>
      <div class="card">
        <div class="form-row mb-3">
          <div class="form-group">
            <label class="form-label">Daily Target ($)</label>
            <input class="form-control" type="number" id="goal-daily" value="${goals.dailyTarget || ''}" placeholder="e.g. 200" />
          </div>
          <div class="form-group">
            <label class="form-label">Max Risk per Trade (%)</label>
            <input class="form-control" type="number" id="goal-risk" value="${goals.maxRisk || 2}" step="0.1" min="0.1" max="100" />
          </div>
        </div>
        <div class="form-group mb-3">
          <label class="form-label">Weekly Target ($)</label>
          <input class="form-control" type="number" id="goal-weekly" value="${goals.weeklyTarget || ''}" placeholder="e.g. 1000" />
        </div>
        <button class="btn btn-cyan w-full" onclick="saveGoals()"><i class="fas fa-save"></i> Save Goals</button>
      </div>
    </div>

    <!-- Data Management -->
    <div class="settings-section">
      <div class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;letter-spacing:1px;padding:0 4px">Data Management</div>
      <div class="settings-item" style="cursor:pointer" onclick="exportData()">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:var(--profit-dim);color:var(--profit)"><i class="fas fa-download"></i></div>
          <div>
            <div class="settings-item-title">Export Data</div>
            <div class="settings-item-desc">Download all trades as JSON backup · ${trades.length} trades</div>
          </div>
        </div>
        <i class="fas fa-chevron-right text-muted"></i>
      </div>
      <div class="settings-item" style="cursor:pointer" onclick="document.getElementById('import-file').click()">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:var(--accent-cyan-dim);color:var(--accent-cyan)"><i class="fas fa-upload"></i></div>
          <div>
            <div class="settings-item-title">Import Data</div>
            <div class="settings-item-desc">Restore trades from JSON backup</div>
          </div>
        </div>
        <i class="fas fa-chevron-right text-muted"></i>
      </div>
      <input type="file" id="import-file" accept=".json" style="display:none" onchange="importData(event)" />
    </div>

    <!-- Danger Zone -->
    <div class="settings-section">
      <div class="text-xs text-muted font-bold mb-2" style="text-transform:uppercase;letter-spacing:1px;padding:0 4px">Danger Zone</div>
      <div class="settings-item">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:var(--loss-dim);color:var(--loss)"><i class="fas fa-trash-alt"></i></div>
          <div>
            <div class="settings-item-title">Reset All Data</div>
            <div class="settings-item-desc">Delete all trades permanently</div>
          </div>
        </div>
        <button class="btn btn-danger btn-sm" onclick="resetAllData()">Reset</button>
      </div>
      <div class="settings-item">
        <div class="settings-item-left">
          <div class="settings-icon" style="background:var(--loss-dim);color:var(--loss)"><i class="fas fa-sign-out-alt"></i></div>
          <div>
            <div class="settings-item-title">Logout</div>
            <div class="settings-item-desc">Sign out of your account</div>
          </div>
        </div>
        <button class="btn btn-danger btn-sm" onclick="confirmLogout()">Logout</button>
      </div>
    </div>

    <!-- App Info -->
    <div class="card" style="text-align:center;padding:20px;margin-bottom:16px">
      <div class="logo-icon" style="margin:0 auto 12px;width:44px;height:44px"><i class="fas fa-chart-line"></i></div>
      <div class="font-poppins font-bold" style="font-size:15px">ProTrade Journal</div>
      <div class="text-xs text-muted mt-1">v${APP_VERSION} · All data stored locally · No server</div>
      <div class="text-xs text-muted mt-1">🔒 100% Private & Secure</div>
    </div>
  `;
}

function saveGoals() {
  state.goals = {
    dailyTarget: parseFloat(document.getElementById('goal-daily').value) || 0,
    weeklyTarget: parseFloat(document.getElementById('goal-weekly').value) || 0,
    maxRisk: parseFloat(document.getElementById('goal-risk').value) || 2,
  };
  Settings.saveGoals(state.goals);
  showToast('Goals saved!', 'success');
}

function exportData() {
  const data = {
    version: APP_VERSION,
    exportDate: new Date().toISOString(),
    user: state.currentUser.username,
    trades: state.trades,
    settings: state.settings,
    goals: state.goals,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `protrade-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  showToast('Data exported successfully!', 'success');
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!data.trades || !Array.isArray(data.trades)) throw new Error('Invalid format');
      showConfirm(`Import ${data.trades.length} trades? This will MERGE with existing data.`, () => {
        const existing = Trades.getAll();
        const existingIds = new Set(existing.map(t => t.id));
        const newTrades = data.trades.filter(t => !existingIds.has(t.id));
        const merged = [...existing, ...newTrades];
        Trades.save(merged);
        state.trades = merged;
        showToast(`Imported ${newTrades.length} new trades!`, 'success');
        renderPage();
      }, 'Import Data');
    } catch {
      showToast('Invalid backup file', 'error');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function resetAllData() {
  showConfirm('This will delete ALL your trades permanently! Type "RESET" to confirm.', () => {
    Trades.save([]);
    state.trades = [];
    showToast('All data reset', 'warning');
    setPage('dashboard');
  }, '⚠️ Reset All Data');
}

function showChangePassword() {
  showModal(`
    <div class="modal-header">
      <span class="modal-title">Change Password</span>
      <button class="modal-close" onclick="closeModal()"><i class="fas fa-times"></i></button>
    </div>
    <div class="modal-body">
      <div class="form-group mb-3">
        <label class="form-label">Current Password</label>
        <input class="form-control" id="cp-old" type="password" placeholder="Current password" />
      </div>
      <div class="form-group mb-3">
        <label class="form-label">New Password</label>
        <input class="form-control" id="cp-new" type="password" placeholder="New password (min 6 chars)" />
      </div>
      <div class="form-group mb-3">
        <label class="form-label">Confirm New Password</label>
        <input class="form-control" id="cp-new2" type="password" placeholder="Confirm new password" />
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="doChangePassword()"><i class="fas fa-save"></i> Save</button>
    </div>
  `, { center: true });
}

function doChangePassword() {
  const old = document.getElementById('cp-old').value;
  const n1 = document.getElementById('cp-new').value;
  const n2 = document.getElementById('cp-new2').value;
  if (n1 !== n2) { showToast('Passwords do not match', 'error'); return; }
  const result = Auth.changePassword(state.currentUser.username, old, n1);
  if (result.ok) { closeModal(); showToast('Password changed!', 'success'); }
  else showToast(result.msg, 'error');
}

// ============ RISK CALCULATOR ============
function showRiskCalc() {
  showModal(`
    <div class="modal-header">
      <span class="modal-title"><i class="fas fa-calculator" style="color:var(--accent-cyan)"></i> Risk Calculator</span>
      <button class="modal-close" onclick="closeModal()"><i class="fas fa-times"></i></button>
    </div>
    <div class="modal-body">
      <div class="form-row mb-3">
        <div class="form-group">
          <label class="form-label">Account Balance ($)</label>
          <input class="form-control" id="rc-balance" type="number" placeholder="10000" oninput="calcRiskResult()" />
        </div>
        <div class="form-group">
          <label class="form-label">Risk % per Trade</label>
          <input class="form-control" id="rc-risk" type="number" step="0.1" placeholder="1.0" value="${state.goals.maxRisk || 1}" oninput="calcRiskResult()" />
        </div>
      </div>
      <div class="form-row mb-3">
        <div class="form-group">
          <label class="form-label">Entry Price</label>
          <input class="form-control" id="rc-entry" type="number" step="0.00001" placeholder="1.08500" oninput="calcRiskResult()" />
        </div>
        <div class="form-group">
          <label class="form-label">Stop Loss</label>
          <input class="form-control" id="rc-sl" type="number" step="0.00001" placeholder="1.08000" oninput="calcRiskResult()" />
        </div>
      </div>
      <div class="form-group mb-4">
        <label class="form-label">Pip Value (per lot)</label>
        <input class="form-control" id="rc-pipval" type="number" placeholder="10" value="10" oninput="calcRiskResult()" />
      </div>
      <div class="calc-display" id="rc-result">
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">POSITION SIZE</div>
        <div style="font-size:36px;font-weight:900;color:var(--accent-cyan)" id="rc-lots">—</div>
        <div style="font-size:13px;color:var(--text-secondary)" id="rc-risk-amount">Dollar risk: —</div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeModal()">Close</button>
    </div>
  `);
}

function calcRiskResult() {
  const balance = parseFloat(document.getElementById('rc-balance')?.value) || 0;
  const risk = parseFloat(document.getElementById('rc-risk')?.value) || 0;
  const entry = parseFloat(document.getElementById('rc-entry')?.value) || 0;
  const sl = parseFloat(document.getElementById('rc-sl')?.value) || 0;
  const pipVal = parseFloat(document.getElementById('rc-pipval')?.value) || 10;
  const lotsEl = document.getElementById('rc-lots');
  const riskAmtEl = document.getElementById('rc-risk-amount');
  if (!balance || !risk || !entry || !sl || !pipVal) {
    if (lotsEl) lotsEl.textContent = '—';
    return;
  }
  const riskAmt = (balance * risk) / 100;
  const pips = Math.abs(entry - sl) * 10000;
  const lots = pips > 0 ? parseFloat((riskAmt / (pips * pipVal / 10000 * 10000)).toFixed(2)) : 0;
  // Simplified: lotSize = riskAmt / (pips * pipVal)
  const lotSize = pips > 0 ? parseFloat((riskAmt / (pips * pipVal)).toFixed(2)) : 0;
  if (lotsEl) lotsEl.textContent = lotSize > 0 ? lotSize + ' lots' : 'N/A';
  if (riskAmtEl) riskAmtEl.textContent = `Dollar risk: $${riskAmt.toFixed(2)} · Pips: ${pips.toFixed(1)}`;
}

// ============ SERVICE WORKER REGISTRATION ============
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
      .then(() => console.log('SW registered'))
      .catch(e => console.log('SW failed', e));
  }
}

// ============ INIT ============
function init() {
  registerSW();
  const session = Auth.getSession();
  if (session) { state.currentUser = session; renderApp(); }
  else renderAuth();
}

// Start app
document.addEventListener('DOMContentLoaded', init);
