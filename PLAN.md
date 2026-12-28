# PLAN: catatan-kedai

## Ide

Aplikasi catatan modal & keuntungan untuk kedai sembako ibu. Ibu cukup chat ke bot Telegram dengan bahasa biasa ("belanja beras 2 karung 600rb", "jualan hari ini 850rb"). AI (Gemini) membaca chat jadi data, bot membalas konfirmasi. Web dipakai untuk melihat grafik, riwayat, laporan, dan memperbaiki catatan.

- Penjualan dicatat sebagai **total uang masuk per hari** (bukan per barang).
- Untung (perkiraan) = penjualan − modal − operasional.
- Client: web responsif (bisa dipasang di HP sebagai PWA), dibuat setelah server selesai.

## Struktur

```
catatan-kedai/
├── PLAN.md
├── server/
└── client/   (nanti)
```

Database: `catatan_kedai_db`, `catatan_kedai_db_test`

## Cara kerja bot

1. Ibu chat atau kirim voice note ke bot Telegram `@catatankedai_bot`.
2. Telegram mengirim pesan ke webhook server; server cek header secret token.
3. Akun belum terhubung → bot minta tekan "Bagikan nomor HP", dicocokkan dengan `phoneNumber` lalu disimpan di `telegramId`.
4. Voice note diunduh dari Telegram lalu didengarkan Gemini (balasan diawali 🎤 isi ucapan). Gemini menentukan maksud: `catat` / `campur` (uang masuk dan keluar di satu chat, diminta kirim terpisah) / `laporan` / `laporan_pdf` / `batal` / `tanya` / `bantuan`.
5. Data disimpan, bot membalas konfirmasi atau ringkasan.
6. "batal" → hapus transaksi bot terakhir milik pengirim (maksimal 10 menit).
7. Pengingat jam 20.00 kalau hari itu belum ada penjualan, laporan mingguan dan bulanan otomatis.

## Tabel

| Tabel | Kolom |
|---|---|
| `User` | `name`, `email`, `password`, `phoneNumber` (628xx, unik), `role` (`Admin` / `Owner`), `telegramId` |
| `Transaction` | `date`, `type` (`penjualan` / `modal` / `operasional`), `total`, `note`, `source` (`telegram` / `web`), `userId` |
| `TransactionItem` | `transactionId`, `name`, `quantity`, `unit`, `price` |
| `MessageLog` | `phoneNumber`, `message`, `status` (`success` / `failed` / `ignored`), `reply`, `userId` |

Relasi: `User` hasMany `Transaction`, `Transaction` hasMany `TransactionItem`, `User` hasMany `MessageLog`.

## Role

- **Admin** (anak): semua akses, tambah user, lihat log chat bot.
- **Owner** (ibu): CRUD transaksi, lihat laporan. Satu warung, transaksi dipakai bersama.

## Endpoint

| Method | Path | Akses |
|---|---|---|
| POST | `/users/login` | public |
| POST | `/webhooks/telegram` | public + secret token Telegram |
| GET | `/users/me` | login |
| POST | `/users/add-user` | Admin |
| GET | `/transactions?type&startDate&endDate&page` | login |
| GET | `/transactions/:id` | login |
| POST | `/transactions` | login |
| PUT | `/transactions/:id` | login |
| DELETE | `/transactions/:id` | login |
| GET | `/reports/summary?startDate&endDate` | login |
| GET | `/reports/daily?month=YYYY-MM` | login |
| GET | `/reports/export?month=YYYY-MM&format=excel\|pdf` | login |
| GET | `/message-logs` | Admin |

## Fitur opsional yang dipilih

- [x] AI baca chat bebas (Gemini)
- [x] Perintah "laporan" di bot
- [x] Pengingat harian jam 20.00
- [x] Export Excel/PDF
- [x] Voice note (Gemini mendengarkan audio)

## Library tambahan

`@google/genai` (Gemini), `axios` (kirim pesan Telegram), `node-cron` (pengingat), `exceljs` + `pdfkit@0.15` (export; versi terbaru tidak bisa dimuat Jest), `helmet` (header keamanan), `express-rate-limit` (batas percobaan login).

## File khusus project

- `controllers/`: `userController.js`, `transactionController.js`, `reportController.js`, `webhookController.js`, `messageLogController.js`
- `routes/`: `index.js`, `userRoutes.js`, `transactionRoutes.js`, `reportRoutes.js`, `webhookRoutes.js`, `messageLogRoutes.js`
- `services/`: `aiService.js` (`parseMessage`, `parseVoiceNote`, model `gemini-3.5-flash-lite`), `telegramService.js` (`sendMessage`, `sendDocument`, `sendContactRequest`, `downloadFile`, `setWebhook`), `botService.js` (`handleMessage`), `reportService.js` (`getSummary`, `getDailyReport`, `createExcel`, `createPdf`), `reminderService.js` (`startReminder`, `sendReminder`, `sendWeeklyReport`, `sendMonthlyReport`)
- `utils/`: `gemini.js`
- `helpers/`: `bcrypt.js`, `jwt.js`, `rupiah.js` (`formatRupiah`), `pagination.js` (`getPagination`), `date.js` (`getToday`, `getMonthRange`, `isValidDate`)
- `middlewares/`: `authentication.js`, `authorization.js`, `errorHandler.js`

## Catatan

- Bot WhatsApp sempat dibuat, tapi dihapus 12 Des 2026 karena akun WhatsApp Business terkunci (error 131031) sebelum verifikasi pembayaran Meta selesai. Sekarang hanya Telegram.
- Server harus selalu nyala untuk webhook & pengingat. Dipertimbangkan saat deploy.
- Nomor HP asli tidak ditulis di `data/users.json` (masuk repo); dimasukkan langsung ke database.

## Urutan kerja (server)

- [x] Init project & dependency, `config.json`, `env-template.txt`
- [x] Model, migration, seeder (akun Admin & Owner, contoh transaksi)
- [x] Helpers, middlewares, login
- [x] CRUD transaksi + test
- [x] Laporan (summary, daily, export) + test
- [x] Webhook + Gemini + balasan bot + test (Gemini di-mock)
- [x] Pengingat harian (`node-cron` 20.00 WIB, hanya ke Owner, hanya kalau belum ada penjualan) + test
- [x] Voice note + test
- [x] Cek keamanan otomatis: npm test (78 lulus), npm audit, 37 request nakal (4 bug diperbaiki)
- [ ] Tes manual oleh user (Postman/Thunder Client)
- [x] helmet, express-rate-limit di login (10x / 15 menit), cors dibatasi `CLIENT_URL` + test (81 lulus)
- [x] README & API docs (`server/README.md`)

## Urutan kerja (client)

Satu client (`client/`) untuk Admin dan Owner, mobile-first. Desain: nuansa warung hangat (hijau daun + kuning kunyit), font Plus Jakarta Sans, teks dan tombol besar.

| Path | View | Akses |
|---|---|---|
| `/login` | `Login.jsx` | public |
| `/dashboard` | `Dashboard.jsx` (ringkasan bulan ini, grafik harian, transaksi terbaru) | login |
| `/transactions` | `Transactions.jsx` (filter, pagination, edit, hapus) | login |
| `/transactions/add` | `AddTransaction.jsx` | login |
| `/transactions/:id/edit` | `EditTransaction.jsx` | login |
| `/reports` | `Reports.jsx` (rekap harian, download Excel/PDF) | login |
| `/message-logs` | `MessageLogs.jsx` | Admin |
| `/add-user` | `AddUser.jsx` | Admin |

- `components/`: `Navbar.jsx`, `TransactionForm.jsx`, `SummaryCard.jsx`, `DailyChart.jsx`, `TransactionCard.jsx`, `Loading.jsx`, `Button.jsx`, `RupiahInput.jsx`
- `helpers/`: `api.js`, `notification.js` (`showNotification`), `rupiah.js` (`formatRupiah`), `date.js` (`getToday`, `getThisMonth`)
- `contexts/`: `initialContext.js` (`themeContext`), `ThemeProvider.jsx`
- `constants/baseUrl.js`
- Library: react-router, axios, tailwindcss v4, toastify-js, recharts (grafik), lucide-react (ikon), vite-plugin-pwa

Fitur: PWA, grafik harian, mode gelap, input rupiah otomatis.

- [x] Init Vite + Tailwind + struktur dasar (api, notification, baseUrl, BaseLayout, AdminRoute)
- [x] Login + Navbar + mode gelap
- [x] Dashboard (ringkasan + grafik)
- [x] Transaksi (daftar, tambah, ubah, hapus) + input rupiah
- [x] Laporan + export
- [x] Halaman Admin (log chat, tambah user)
- [x] PWA
- [x] Cek keamanan & test akhir oleh AI (lint 0 error, build, audit 0, 23 alur API lulus)
- [ ] Tes manual client oleh user (tampilan HP + laptop, mode gelap, pasang PWA)

## Bot Telegram

Ditambahkan 11 Des 2026 menggantikan WhatsApp. Telegram gratis, tanpa kartu dan verifikasi.

- Akun dihubungkan dengan tombol "Bagikan nomor HP" → dicocokkan dengan `phoneNumber`, disimpan di `Users.telegramId`
- `POST /webhooks/telegram` dicek header secret; webhook didaftarkan otomatis saat server start (`TELEGRAM_WEBHOOK_URL`)
- Pengingat 20.00 lewat Telegram untuk Owner yang sudah terhubung (tanpa template)
- Log chat Telegram diberi awalan `[Telegram]`, transaksi `source: 'telegram'`
- Production: server di Vercel, webhook didaftarkan sekali dengan `npm run setWebhook -- <alamat server>` (lihat bagian Deploy)

- [x] Migration `telegramId`, `telegramService.js`, `receiveTelegram`, pengingat, client label + test (99 lulus)
- [x] Buat bot di @BotFather (`@catatankedai_bot`), isi `TELEGRAM_BOT_TOKEN` di `.env`
- [x] Tes dengan tunnel: Start bot, bagikan nomor, chat + voice note (berhasil)
- [x] Pengingat dipindah ke 20.00 WIB
- [x] Laporan otomatis Telegram: mingguan (Minggu 20.15) + bulanan (tanggal 1, 08.00) + test (104 lulus)
- [x] Hapus data demo & tes (22 transaksi, 9 log); user tetap
- [x] Laporan bulanan + PDF terlampir, perintah "laporan pdf" kapan saja (Telegram) + test (106 lulus)
- [x] Kirim ulang sekali kalau koneksi ke Telegram putus (`postToTelegram`)
- [x] Bot bisa diajak ngobrol: intent `tanya`, `answerQuestion` menjawab dari catatan 31 hari terakhir + test (109 lulus)
- [ ] Ganti akun demo "Ibu Kedai" dengan data & nomor ibu asli, hubungkan Telegram ibu
- [ ] Pasang Telegram di HP ibu, hubungkan nomor ibu (nomor ibu harus terdaftar dulu lewat halaman Tambah User)
- [x] Hapus semua kode, env, test, dan dokumentasi WhatsApp (12 Des 2026), test server 93 lulus

## Deploy versi asli (gratis)

Server dan client di Vercel (Hobby, tanpa kartu), database Neon. Render batal karena akun baru diminta verifikasi kartu. Di Vercel server serverless, jadi node-cron diganti cron-job.org yang memanggil endpoint `/cron/*`. Versi demo untuk portofolio dibuat terpisah (lihat bagian Versi demo).

- [x] Siapkan kode: `GET /` cek server, cek env wajib di `bin/www.js`, `scripts/createAdmin.js`, `client/vercel.json`
- [x] Upload ke GitHub (repo `store-notes`, branch `development`)
- [x] Neon: buat database (Singapore), migrate dari laptop, buat akun Admin
- [x] Kode untuk Vercel: `/cron/reminder`, `/cron/weekly-report`, `/cron/monthly-report` (`verifyCron`, `CRON_SECRET`), `scripts/setWebhook.js`, `pg` di models, pool 2 + test (99 lulus)
- [x] Push perubahan ke GitHub (user)
- [x] Vercel server `store-notes-api.vercel.app`: Root Directory `server`, env (DATABASE_URL versi pooled), Branch Tracking `development`
- [x] Daftarkan webhook: `npm run setWebhook -- https://store-notes-api.vercel.app`
- [x] Vercel client `store-notes-phi.vercel.app`: Root Directory `client`, `VITE_BASE_URL`, Branch Tracking `development`; `CLIENT_URL` di server
- [x] cron-job.org: 3 job (20.00 harian, Minggu 20.15, tanggal 1 08.00 WIB) dengan header `Authorization: Bearer <CRON_SECRET>`
- [x] Kosongkan `TELEGRAM_WEBHOOK_URL` di `.env` laptop (supaya server lokal tidak merebut webhook)
- [x] Tes: login web Admin, bot membalas lewat Vercel
- [ ] Tambah akun ibu (Owner) lewat halaman Tambah User, hubungkan Telegram ibu

## Versi demo (portofolio)

Kode sama, deploy kedua: database `demodb` (project Neon yang sama), bot demo baru, API key Gemini terpisah, 2 project Vercel. Server `DEMO_MODE=true`, client `VITE_DEMO_MODE=true` + `VITE_DEMO_BOT_URL`. Akun demo: `admin@demo.com` / `admin12345`, `ibu@demo.com` / `ibu123456`.

- [x] Kode: `helpers/demo.js`, `services/demoService.js` (`resetDemoData`, data 30 hari terakhir), `POST /cron/reset-demo` (hanya demo), Tambah User dikunci, pengunjung bot otomatis jadi Owner (nomor asli tidak disimpan), batas 20 chat/hari + test (110 lulus)
- [x] Client: kotak akun demo + link bot di Login, pita "Versi demo" di BaseLayout
- [x] Push (user)
- [x] Neon: database `demodb`, migrate dari laptop
- [x] Bot demo di @BotFather, API key Gemini baru
- [x] Vercel server demo `store-notes-demo-api.vercel.app` (env + `DEMO_MODE=true`), Branch Tracking `development`
- [x] Webhook bot demo (timpa token di perintah, jangan pakai token bot ibu)
- [x] Isi data awal: panggil `/cron/reset-demo`
- [ ] Vercel client demo `store-notes-demo.vercel.app` (`VITE_DEMO_MODE`, `VITE_DEMO_BOT_URL`) sudah deploy; tinggal `CLIENT_URL` di server demo + Branch Tracking client demo
- [x] cron-job.org: reset demo setiap hari 03.00
- [x] Link demo di README

## Siap public (portofolio)

- [x] Cek riwayat git: tidak ada .env, token, password, atau nomor HP asli
- [x] Rapikan teks usang & catatan pribadi di dokumentasi
- [x] GitHub Actions: test server (PostgreSQL) + lint & build client, badge di README (hijau)
- [x] LICENSE (MIT)
- [ ] Screenshot dari versi demo di `docs/screenshots/` + pasang di README
- [x] Ubah repo jadi public (user)

## Perbaikan bug (28 Des 2026)

- [x] Bot: chat campuran tidak lagi dijumlahkan jadi penjualan, laporan mingguan benar saat ganti bulan, pertanyaan membaca 300 catatan terbaru, webhook selalu dibalas 200, bagikan nomor dua kali / pindah akun, token bot tidak tercetak di log
- [x] API: tanggal yang tidak ada di kalender, angka melebihi batas database, dan request rusak dibalas 400/413 (bukan 500)
- [x] Client: tampilan gagal + tombol "Coba lagi" (dulu layar putih saat offline), filter dan bulan yang diganti cepat, download PDF saat IDM aktif, "Rp" menimpa angka, angka kartu terpotong, label grafik terpotong, tombol halaman di HP, menu atas di tablet, notifikasi yang menghalangi tombol kirim
- [x] Test server 131 lulus, alur web dicek di Chrome (HP + laptop), kalimat bot dicek dengan Gemini asli
- [ ] Web demo ada di `store-notes-2ov7.vercel.app` (masih kode lama), sedangkan alamat di README `store-notes-demo.vercel.app` belum terpasang (404). Di Vercel: pasang domainnya ke project itu, set Branch Tracking production ke `development`, lalu isi `CLIENT_URL` di server demo (user)
- [ ] Reset data demo tiap malam tidak jalan sejak 12 Des 2026: cek riwayat job di cron-job.org (user)
- [x] `npm audit` server: 0 high. `unzipper` dan `uuid` di dalam `exceljs` dipaksa ke versi aman lewat `overrides` di `server/package.json` (boleh dihapus kalau `exceljs` sudah merilis versi baru yang aman). Export Excel dites ulang: isi file sama seperti sebelumnya, terbuka di Microsoft Excel, jalan di Node 24. Sisa moderate dari `uuid` di `sequelize`: fungsi yang bermasalah (v3/v5/v6) tidak dipakai Sequelize
