# Store Notes (Catatan Kedai)

[![CI](https://github.com/muhammadghadafi/store-notes/actions/workflows/ci.yml/badge.svg?branch=development)](https://github.com/muhammadghadafi/store-notes/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

A bookkeeping app for a small grocery shop (*warung sembako*). The owner records sales and expenses by chatting with a Telegram bot in everyday Indonesian, by text or voice note. Gemini AI turns each message into a transaction, and a mobile-first web app shows charts, reports, and lets you fix any record.

> **Live demo:** [store-notes-demo.vercel.app](https://store-notes-demo.vercel.app) · Demo bot: [@catatankedai_demo_bot](https://t.me/catatankedai_demo_bot)
>
> Log in as **Admin** (`admin@demo.com` / `admin12345`) or **Owner** (`ibu@demo.com` / `ibu123456`), or tap "Share phone number" in the demo bot to get your own Owner account. Demo data resets every night, and the bot allows 20 messages per person per day.

## How it works

```
Owner (Telegram chat / voice note)
        │  "beli beras 2 karung 600rb"
        ▼
Telegram webhook ──► Express server ──► Gemini reads the message
                          │                  (intent, amount, items, date)
                          ▼
                    PostgreSQL ◄──── React web app (charts, reports, edits)
                          │
                          ▼
               Bot replies: "✅ Tercatat Modal Rp600.000"
```

Profit (estimate) = sales − stock purchases − operating costs. Sales are recorded as the total money received per day, not per item.

## Features

**Telegram bot**
- Record transactions in free-form Indonesian: understands "rb", "jt", "kemarin" (yesterday), and several items in one message.
- Voice notes: Gemini listens to the audio and the reply shows what it heard.
- Ask about your records ("kecap udah diinput?", "kemarin jualan dapet berapa?"), answered from the last 31 days of data without making numbers up.
- Commands: `laporan` (today and this month), `laporan pdf` (monthly PDF file), `batal` (undo the last record within 10 minutes).
- Daily reminder at 20:00 WIB when no sales were recorded that day, a weekly report every Sunday, and a monthly report with a PDF on the 1st.
- Accounts are linked by tapping "Share phone number". Unregistered numbers are ignored.

**Web app (installable PWA)**
- Dashboard with a monthly summary, a daily chart, and recent transactions.
- Transaction list with filters and pagination; add, edit, and delete.
- Reports per day with Excel and PDF export.
- Admin pages: bot chat logs and adding users.
- Dark mode and automatic rupiah formatting in inputs.

**Roles**
- **Admin**: full access, adds users, reads the bot chat logs.
- **Owner**: records and edits transactions, reads reports.

## Example bot messages

| Message | Result |
|---|---|
| `jualan hari ini 850rb` | Sales of Rp850,000 today |
| `beli beras 2 karung 600rb, minyak 1 dus 180rb` | Stock purchase of Rp780,000 with 2 items |
| `kemarin bayar listrik 200rb` | Operating cost dated yesterday |
| `laporan` | Summary for today and this month |
| `batal` | Undo the last bot record (within 10 minutes) |

## Tech stack

| Part | Stack |
|---|---|
| Server | Node.js 24, Express 5, Sequelize 6, PostgreSQL |
| Auth & security | JWT, bcryptjs, helmet, express-rate-limit, CORS |
| AI | Gemini (`@google/genai`) for text, voice notes, and questions |
| Bot | Telegram Bot API (webhook) |
| Jobs | node-cron locally, cron-job.org hitting `/cron/*` endpoints in production |
| Export | exceljs, pdfkit |
| Client | React 19, Vite, React Router, Tailwind CSS v4, Recharts, lucide-react, vite-plugin-pwa |
| Testing | Jest, Supertest (110 tests, Telegram and Gemini mocked) |

## Project structure

```
store-notes/
├── server/   REST API, Telegram webhook, Gemini, scheduled jobs
└── client/   React web app (PWA)
```

The full API documentation, database diagram, and environment variables are in [server/README.md](server/README.md) (in Indonesian).

## Running locally

You need Node.js 24 and PostgreSQL.

**Server**

```bash
cd server
npm install
cp env-template.txt .env      # fill in the values

npx sequelize-cli db:create
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all

npm start                     # http://localhost:3000
```

**Client**

```bash
cd client
npm install
cp env-template.txt .env      # VITE_BASE_URL=http://localhost:3000
npm run dev
```

Demo accounts from the seeder:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `admin12345` |
| Owner | `ibu@demo.com` | `ibu123456` |

To try the bot locally, create a bot with @BotFather, expose the server with a tunnel (for example `cloudflared tunnel --url http://localhost:3000`), and set `TELEGRAM_WEBHOOK_URL` to the tunnel address. See [server/README.md](server/README.md) for details.

**Tests**

```bash
cd server
npm run dbTest
npm run migrateTest
npm test
```

## Deployment

- **Server:** Vercel serverless function (root directory `server`, Express detected from `app.js`). The Telegram webhook is registered once with `npm run setWebhook -- https://<server>.vercel.app`.
- **Scheduled jobs:** cron-job.org calls `POST /cron/reminder`, `/cron/weekly-report`, and `/cron/monthly-report` with a `CRON_SECRET` bearer token, since serverless functions can't run `node-cron`.
- **Database:** Neon PostgreSQL through `DATABASE_URL`. Migrations run with `npx sequelize-cli db:migrate --env production`.
- **Client:** Vercel (root directory `client`, `VITE_BASE_URL` set to the server address).
- **First admin:** `npm run createAdmin -- "Name" email password 628xxxxxxxxxx`, run once against the production database.
- **Demo:** the same code deployed again with its own database and bot, plus `DEMO_MODE=true` (server) and `VITE_DEMO_MODE=true` (client). Demo data resets nightly through `POST /cron/reset-demo`, bot visitors get an Owner account automatically (their real phone number is not stored), chats are limited to 20 per person per day, and adding users is locked.
