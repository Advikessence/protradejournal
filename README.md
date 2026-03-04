# ProTrade Journal 📈

**Professional Free Trading Journal PWA**

A production-ready, mobile-first Progressive Web App for professional trading journaling. Built with Hono + Cloudflare Pages. All data stored locally — no server, no backend, 100% private.

---

## 🌐 Live Demo
`https://3000-iqrvhb1ih7jq4duapvth5-d0b9e1e2.sandbox.novita.ai`

---

## ✅ Completed Features

### 🔐 Authentication
- Create Account (Username + Password)
- Login / Logout with session persistence
- Change Password
- LocalStorage-based auth (no backend required)

### 📊 Dashboard
- Total Trades, Win Rate %, Total P&L, Avg RR stats
- Best Trade, Worst Trade, Avg Win/Loss
- Current Win/Loss streak tracker
- Equity Curve chart (line graph)
- Monthly P&L chart (last 6 months bar chart)
- Recent trades table
- Daily goal progress tracker
- Motivational trading quote (rotates daily)

### ➕ Add Trade
- 16 built-in pairs + Custom pair support
- Buy/Sell type selection
- Entry, Stop Loss, Take Profit prices
- Auto RR calculation (live preview)
- Lot Size, Risk %, Date, Session
- Result: Win / Loss / Break Even
- P&L amount
- Emotion chip selector (10 emotions)
- Mistake tag selector (10 mistake types)
- Strategy/Setup field
- Notes textarea
- Chart screenshot upload (Base64, max 5MB)

### 📋 Trade History
- Sortable table view of all trades
- Filters: Search, Pair, Result, Date range
- Summary strip (total, win rate, P&L, avg RR)
- Edit / Delete trades
- Click trade to view full detail modal with screenshot

### 📅 Calendar View
- Monthly calendar with profit/loss color coding
- Per-day P&L and trade count display
- Navigate months forward/backward
- Click any day to see trades
- Monthly summary stats

### 📈 Analytics
- Win Rate by Pair (horizontal bar)
- P&L by Weekday
- RR Distribution chart
- Emotion Analysis (donut)
- Mistake Frequency (horizontal bar)
- Risk % vs P&L scatter chart
- Pair Performance table with W/L/P&L

### ⚙️ Settings
- Dark / Light mode toggle
- Export Data as JSON backup
- Import / merge JSON backup
- Reset all data
- Daily target & max risk goals
- Change password
- Weekly target goal

### 🛠️ Bonus Features
- Built-in Risk Calculator (position size)
- Auto RR calculation on trade form
- Auto win rate update
- Streak tracker (Win/Loss streaks)
- Daily goal tracker with progress bar
- Motivational quote section
- Trade tagging (emotions + mistakes)
- Advanced filtering on history page

---

## 📱 PWA Features
- Offline mode support (Service Worker)
- Installable on mobile/desktop
- Mobile-first responsive design
- Bottom navigation bar
- Smooth animations and transitions

---

## 🎨 Design System
- **Theme**: Deep Navy (#0B1120) + Royal Blue + Neon Cyan
- **Cards**: Glassmorphism with backdrop blur
- **Typography**: Inter + Poppins
- **Charts**: Chart.js v4
- **Icons**: Font Awesome 6
- **Dark + Light mode**

---

## 🏗️ Tech Stack
- **Backend**: Hono (Cloudflare Pages)
- **Frontend**: Vanilla JS SPA (no framework)
- **Styles**: Custom CSS (no Tailwind needed)
- **Charts**: Chart.js v4
- **Storage**: LocalStorage (100% client-side)
- **PWA**: Service Worker + Web Manifest
- **Build**: Vite + @hono/vite-build

---

## 📁 Project Structure
```
webapp/
├── src/
│   └── index.tsx          # Hono server (serves SPA)
├── public/
│   ├── static/
│   │   ├── app.js         # Main SPA application
│   │   └── styles.css     # Design system styles
│   ├── icons/             # PWA icons
│   ├── manifest.json      # PWA manifest
│   └── sw.js              # Service Worker
├── ecosystem.config.cjs   # PM2 config
├── wrangler.jsonc         # Cloudflare config
└── vite.config.ts         # Build config
```

---

## 🚀 Local Development
```bash
npm install
npm run build
pm2 start ecosystem.config.cjs
# Visit http://localhost:3000
```

## 🌍 Deploy to Cloudflare Pages
```bash
npm run build
npx wrangler pages deploy dist --project-name protrade-journal
```

---

## 📊 Data Models

### Trade Object
```json
{
  "id": "tr_1234567890_abcd",
  "pair": "XAUUSD",
  "type": "Buy",
  "date": "2024-03-04",
  "session": "London",
  "lot": 0.10,
  "entry": 2050.00,
  "sl": 2045.00,
  "tp": 2060.00,
  "risk": 1.0,
  "rr": 2.0,
  "result": "Win",
  "pnl": 100.00,
  "emotion": "Calm",
  "mistake": "",
  "strategy": "ICT OB",
  "notes": "Clean breakout setup",
  "screenshot": "data:image/png;base64,..."
}
```

---

## 🔒 Security & Privacy
- Zero server-side storage
- All data lives in browser LocalStorage
- Passwords stored with base64 encoding
- No analytics, no tracking, no external data transmission

---

*ProTrade Journal v1.0.0 · Built for professional traders*
