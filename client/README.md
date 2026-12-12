# Store Notes — Client

The web app for Store Notes (Catatan Kedai): a mobile-first dashboard to see the shop's sales, expenses, and profit, fix records sent through the Telegram bot, and download reports. It can be installed on a phone as a PWA.

For the whole project, see the [main README](../README.md). The API it talks to is documented in [server/README.md](../server/README.md).

## Features

- Login for Admin and Owner, with automatic logout when the token expires.
- Dashboard: this month's summary (sales, stock purchases, operating costs, profit), a daily chart, and the latest transactions.
- Transactions: filter by type and date, pagination, add, edit, and delete. Each record shows where it came from (Telegram or web).
- Reports: daily recap per month, with Excel and PDF download.
- Admin only: bot chat logs and adding new users.
- Rupiah input that formats itself while typing (`850000` → `850.000`).
- Dark mode, saved between visits.
- Installable PWA with its own icon and theme color.

## Pages

| Path | Page | Access |
|---|---|---|
| `/login` | Login | Public |
| `/dashboard` | Dashboard | Logged in |
| `/transactions` | Transaction list | Logged in |
| `/transactions/add` | Add transaction | Logged in |
| `/transactions/:id/edit` | Edit transaction | Logged in |
| `/reports` | Reports and export | Logged in |
| `/message-logs` | Bot chat logs | Admin |
| `/add-user` | Add user | Admin |

## Tech stack

React 19, Vite, React Router, axios, Tailwind CSS v4, Recharts (charts), lucide-react (icons), Toastify (notifications), vite-plugin-pwa. Linted with oxlint.

## Folder structure

```
src/
├── views/        one file per page, plus BaseLayout (navbar + protected routes)
├── components/   Navbar, TransactionForm, TransactionCard, SummaryCard, DailyChart, RupiahInput, Button, Loading
├── helpers/      api.js (axios + token), notification.js, rupiah.js, date.js
├── contexts/     dark mode (ThemeProvider)
└── constants/    baseUrl.js
```

## Running locally

Start the [server](../server/README.md) first, then:

```bash
npm install
cp env-template.txt .env      # VITE_BASE_URL=http://localhost:3000
npm run dev                   # http://localhost:5173
```

| Variable | Description |
|---|---|
| `VITE_BASE_URL` | Server address without a trailing slash. Defaults to `http://localhost:3000` |
| `VITE_DEMO_MODE` | `true` only on the demo deployment: shows demo account buttons on the login page and a demo banner |
| `VITE_DEMO_BOT_URL` | Demo bot link (for example `https://t.me/<demo_bot>`), shown on the login page in demo mode |

Demo accounts (from the server seeder): `admin@demo.com` / `admin12345` (Admin) and `ibu@demo.com` / `ibu123456` (Owner).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build in `dist/` (includes the service worker) |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run oxlint |

## Deployment

Deployed on Vercel with the root directory set to `client` and `VITE_BASE_URL` pointing to the server. `vercel.json` sends every path to `index.html`, so refreshing a page like `/transactions` doesn't return 404. Add the Vercel address to the server's `CLIENT_URL` so CORS allows it.
