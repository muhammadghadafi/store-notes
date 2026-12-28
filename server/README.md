# Catatan Kedai — Server

REST API untuk mencatat modal dan keuntungan kedai sembako. Pemilik kedai cukup chat atau kirim voice note ke bot Telegram dengan bahasa sehari-hari ("beli beras 2 karung 600rb", "jualan hari ini 850rb"). Gemini AI mengubah chat menjadi data transaksi, lalu bot membalas konfirmasi. Web client dipakai untuk melihat grafik, riwayat, laporan, dan memperbaiki catatan.

> Demo: belum dideploy.

## Fitur

- **Bot Telegram** (Telegram Bot API): catat transaksi, minta laporan, batalkan catatan terakhir (maksimal 10 menit), dan bantuan. Akun Telegram dihubungkan dengan menekan tombol "Bagikan nomor HP".
- **AI baca chat bebas** dengan Gemini: mengenali "rb", "jt", "kemarin", serta memisahkan beberapa barang dalam satu chat.
- **Voice note**: Gemini mendengarkan audio, balasan bot menampilkan ucapan yang didengar.
- **Ngobrol dan tanya catatan**: pertanyaan bebas seperti "kecap udah diinput?" atau "kemarin jualan dapet berapa?" dijawab Gemini berdasarkan catatan 31 hari terakhir (tidak mengarang angka).
- **Pengingat harian** jam 20.00 WIB kalau hari itu belum ada catatan penjualan (Owner yang sudah terhubung Telegram).
- **Laporan otomatis lewat Telegram**: mingguan setiap Minggu 20.15 WIB (7 hari terakhir) dan bulanan setiap tanggal 1 jam 08.00 WIB (bulan lalu), berisi penjualan, modal, operasional, untung, dan hari paling ramai. Tidak dikirim kalau tidak ada catatan. Laporan bulanan dilampiri file PDF rincian per hari.
- **Laporan PDF kapan saja** lewat Telegram: chat "laporan pdf", bot mengirim file PDF bulan berjalan.
- **Laporan**: ringkasan untung, rekap per hari (untuk grafik), export Excel dan PDF.
- **CRUD transaksi** dengan filter jenis, tanggal, dan pagination.
- **Role** Admin dan Owner, log chat bot khusus Admin.

Untung (perkiraan) = penjualan − modal − operasional. Penjualan dicatat sebagai total uang masuk per hari, bukan per barang.

## Tech Stack

| Bagian | Library |
|---|---|
| Server | Node.js 24, Express 5 |
| Database | PostgreSQL, Sequelize 6 |
| Auth | jsonwebtoken, bcryptjs |
| AI | @google/genai (Gemini) |
| Bot | Telegram Bot API lewat axios |
| Jadwal | node-cron (lokal), cron-job.org memanggil endpoint `/cron/*` (production di Vercel) |
| Export | exceljs, pdfkit |
| Keamanan | helmet, express-rate-limit, cors |
| Testing | Jest, Supertest |

## ERD

```mermaid
erDiagram
    User ||--o{ Transaction : mencatat
    User ||--o{ MessageLog : mengirim
    Transaction ||--o{ TransactionItem : berisi

    User {
        int id PK
        string name
        string email UK
        string password
        string phoneNumber UK "628xxx"
        string role "Admin / Owner"
    }
    Transaction {
        int id PK
        date date
        string type "penjualan / modal / operasional"
        int total
        text note
        string source "telegram / web"
        int userId FK
    }
    TransactionItem {
        int id PK
        int transactionId FK
        string name
        float quantity
        string unit
        int price "harga total barang"
    }
    MessageLog {
        int id PK
        string phoneNumber
        text message
        string status "success / failed / ignored"
        text reply
        int userId FK
    }
```

## Menjalankan di Lokal

Butuh Node.js 24 dan PostgreSQL.

```bash
cd server
npm install
cp env-template.txt .env      # lalu isi nilainya (lihat tabel di bawah)

npx sequelize-cli db:create
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all

npm start                     # http://localhost:3000
```

Username dan password database ada di `config/config.json` (default `postgres` / `postgres`).

### Akun demo

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `admin12345` |
| Owner | `ibu@demo.com` | `ibu123456` |

Nomor HP akun demo adalah nomor palsu. Supaya akun Telegram asli bisa dihubungkan, ubah `phoneNumber` user langsung di database (jangan di `data/users.json`, karena file itu masuk repo).

### Environment variable

| Nama | Keterangan |
|---|---|
| `PORT` | Port server, default `3000` |
| `CLIENT_URL` | Alamat web client. Kosongkan saat development (semua origin boleh) |
| `SECRET_KEY` | Kunci tanda tangan JWT, isi string acak yang panjang |
| `GEMINI_API_KEY` | Dari [Google AI Studio](https://aistudio.google.com) |
| `TELEGRAM_BOT_TOKEN` | Token bot dari @BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Teks acak (huruf, angka, `_`, `-`) untuk memastikan webhook dari Telegram |
| `TELEGRAM_WEBHOOK_URL` | Alamat publik server tanpa path, misalnya `https://xxx.trycloudflare.com`. Webhook didaftarkan otomatis saat server lokal start. Kosongkan setelah deploy |
| `DEMO_MODE` | Isi `true` hanya di server demo. Mengaktifkan reset data, akun otomatis untuk pengunjung bot, batas 20 chat/hari, dan mengunci Tambah User |
| `CRON_SECRET` | Teks acak untuk mengamankan endpoint `/cron/*`. Dikirim cron-job.org lewat header `Authorization: Bearer <CRON_SECRET>` |

### Menghubungkan bot Telegram

1. Di Telegram, chat **@BotFather** → `/newbot` → isi nama dan username bot, lalu salin token ke `TELEGRAM_BOT_TOKEN`.
2. Isi `TELEGRAM_WEBHOOK_SECRET` dengan teks acak.
3. Buka server ke internet (misalnya `cloudflared tunnel --url http://localhost:3000`), isi `TELEGRAM_WEBHOOK_URL` dengan alamat tunnel, lalu start server. Muncul log "Webhook Telegram terdaftar".
4. User membuka bot, tekan **Start**, lalu **Bagikan nomor HP**. Nomor harus sudah terdaftar di tabel `Users`.

## Deploy (Vercel + Neon)

Server berjalan sebagai serverless function di Vercel (Express terdeteksi otomatis dari `app.js`). `bin/www.js` dan `node-cron` hanya dipakai di lokal, jadi jadwal di production dipanggil dari luar oleh cron-job.org.

1. **Database (Neon):** buat project, lalu dari laptop jalankan migrasi dan buat Admin pertama dengan `NODE_ENV=production` dan `DATABASE_URL` berisi connection string Neon:
   ```bash
   npx sequelize-cli db:migrate --env production
   npm run createAdmin -- "Nama" email password 628xxxxxxxxxx
   ```
2. **Server (Vercel):** import repo, Root Directory `server`. Env: `NODE_ENV=production`, `DATABASE_URL` (connection string Neon versi pooled), `SECRET_KEY`, `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET`, `CLIENT_URL`.
3. **Webhook Telegram:** sekali dari laptop: `npm run setWebhook -- https://<alamat-server>.vercel.app`.
4. **Jadwal (cron-job.org, zona waktu Asia/Jakarta):** semua `POST` dengan header `Authorization: Bearer <CRON_SECRET>`.

| Endpoint | Jadwal |
|---|---|
| `/cron/reminder` | Setiap hari 20.00 |
| `/cron/weekly-report` | Minggu 20.15 |
| `/cron/monthly-report` | Tanggal 1, 08.00 |

### Versi demo

Kode yang sama dideploy kedua kali dengan database (Neon) dan bot Telegram sendiri, plus `DEMO_MODE=true`. Bedanya dengan versi asli:

- `POST /cron/reset-demo` (setiap malam) mengosongkan semua data lalu mengisi ulang akun `admin@demo.com` / `ibu@demo.com` dan contoh transaksi 30 hari terakhir. Di server tanpa `DEMO_MODE` endpoint ini selalu 403.
- Pengunjung bot yang menekan "Bagikan nomor HP" otomatis dibuatkan akun Owner. Nomor HP asli tidak disimpan (diganti `628` + ID Telegram).
- Maksimal 20 chat per orang per hari (Gemini tidak dipanggil setelah batas).
- `POST /users/add-user` dikunci (403).

Pakai API key Gemini terpisah untuk demo supaya kuota versi asli tidak ikut terpakai. Saat mendaftarkan webhook bot demo dari laptop, timpa token di `.env` supaya bot asli tidak ikut pindah:

```bash
TELEGRAM_BOT_TOKEN=<token bot demo> TELEGRAM_WEBHOOK_SECRET=<secret demo> npm run setWebhook -- https://<server-demo>.vercel.app
```

## Testing

```bash
npm run dbTest        # buat database test
npm run migrateTest   # migrasi database test
npm test
```

Telegram dan Gemini di-mock, jadi test tidak mengirim pesan atau memanggil AI sungguhan.

## Perintah Bot

| Chat / voice note | Hasil |
|---|---|
| `jualan hari ini 850rb` | Catat penjualan Rp850.000 |
| `beli beras 2 karung 600rb, minyak 1 dus 180rb` | Catat modal Rp780.000 dengan 2 barang |
| `kemarin bayar listrik 200rb` | Catat operasional dengan tanggal kemarin |
| `jualan 850rb terus beli beras 600rb` | Tidak dicatat, diminta kirim satu-satu (uang masuk dan keluar tidak dijumlahkan) |
| `laporan` / `untung bulan ini berapa` | Ringkasan hari ini dan bulan ini |
| `batal` | Hapus catatan bot terakhir (maksimal 10 menit) |
| `halo` | Cara pakai |

Chat dari nomor yang tidak terdaftar diabaikan.

## API Docs

Base URL lokal: `http://localhost:3000`

Endpoint yang butuh login memakai header:

```
Authorization: Bearer <access_token>
```

### Daftar endpoint

| Method | Path | Akses |
|---|---|---|
| POST | `/users/login` | Public |
| GET | `/users/me` | Login |
| POST | `/users/add-user` | Admin |
| GET | `/transactions` | Login |
| GET | `/transactions/:id` | Login |
| POST | `/transactions` | Login |
| PUT | `/transactions/:id` | Login |
| DELETE | `/transactions/:id` | Login |
| GET | `/reports/summary` | Login |
| GET | `/reports/daily` | Login |
| GET | `/reports/export` | Login |
| GET | `/message-logs` | Admin |
| POST | `/webhooks/telegram` | Telegram (secret token) |
| POST | `/cron/reminder` | cron-job.org (`CRON_SECRET`) |
| POST | `/cron/weekly-report` | cron-job.org (`CRON_SECRET`) |
| POST | `/cron/monthly-report` | cron-job.org (`CRON_SECRET`) |
| POST | `/cron/reset-demo` | cron-job.org (`CRON_SECRET`), hanya server demo |

### Error umum

| Status | Response | Penyebab |
|---|---|---|
| 400 | `{ "message": "Validation error", "errors": [{ "field": "email", "message": "Email already taken" }] }` | Validasi model gagal |
| 400 | `{ "message": "<pesan spesifik>" }` | Input atau query tidak valid |
| 400 | `{ "message": "Invalid JSON format" }` | Body JSON rusak |
| 401 | `{ "message": "Please login first" }` | Token tidak ada, salah, atau kedaluwarsa |
| 403 | `{ "message": "You dont have any access" }` | Role tidak diizinkan |
| 404 | `{ "message": "Data not found" }` | Id tidak ditemukan |
| 429 | `{ "message": "Too many login attempts, please try again later" }` | Lebih dari 10 kali login dalam 15 menit |
| 500 | `{ "message": "Internal Server Error" }` | Kesalahan server |

---

### POST /users/login

Body:

```json
{
  "email": "ibu@demo.com",
  "password": "ibu123456"
}
```

Response 200:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": 2, "name": "Ibu Kedai", "email": "ibu@demo.com", "role": "Owner" }
}
```

Error: 400 `Email and password are required`, 401 `Invalid email or password`, 429.

Token berlaku 1 hari.

---

### GET /users/me

Response 200:

```json
{
  "message": "Success read profile",
  "user": { "id": 2, "name": "Ibu Kedai", "email": "ibu@demo.com", "phoneNumber": "6281200000002", "role": "Owner" }
}
```

Error: 401.

---

### POST /users/add-user

Khusus Admin. User baru selalu berrole `Owner`; `role` dari body diabaikan.

Body:

```json
{
  "name": "Bapak Kedai",
  "email": "bapak@demo.com",
  "password": "rahasia123",
  "phoneNumber": "6281200000003"
}
```

`phoneNumber` wajib diawali `628`. Password minimal 8 karakter.

Response 201:

```json
{
  "message": "Success add new user",
  "user": { "id": 3, "name": "Bapak Kedai", "email": "bapak@demo.com", "phoneNumber": "6281200000003", "role": "Owner" }
}
```

Error: 400 (validasi, email/nomor sudah dipakai), 401, 403.

---

### GET /transactions

Query (semua opsional):

| Nama | Contoh | Keterangan |
|---|---|---|
| `type` | `modal` | `penjualan`, `modal`, atau `operasional` |
| `startDate` | `2026-12-01` | Format `YYYY-MM-DD` |
| `endDate` | `2026-12-31` | Format `YYYY-MM-DD` |
| `page` | `1` | 10 data per halaman |

Response 200 (`/transactions?type=modal`):

```json
{
  "message": "Success read transactions",
  "totalTransactions": 5,
  "totalPages": 1,
  "currentPage": 1,
  "transactions": [
    {
      "id": 16,
      "date": "2026-12-09",
      "type": "modal",
      "total": 283000,
      "note": "Belanja stok",
      "source": "telegram",
      "userId": 2,
      "TransactionItems": [
        { "id": 10, "name": "Air mineral galon", "quantity": 4, "unit": "galon", "price": 88000 },
        { "id": 9, "name": "Beras 5 kg", "quantity": 3, "unit": "karung", "price": 195000 }
      ],
      "User": { "id": 2, "name": "Ibu Kedai" }
    }
  ]
}
```

Urutan: tanggal terbaru dulu.

Error: 400 `Page must be a positive number`, `Type must be penjualan, modal, or operasional`, `Date format must be YYYY-MM-DD`; 401.

---

### GET /transactions/:id

Response 200:

```json
{
  "message": "Success read transaction with id 16",
  "transaction": { "id": 16, "date": "2026-12-09", "type": "modal", "total": 283000, "...": "sama seperti di atas" }
}
```

Error: 400 (id bukan angka), 401, 404.

---

### POST /transactions

`userId` diambil dari token dan `source` selalu `web`; keduanya tidak bisa diisi dari body.

Penjualan (tanpa barang):

```json
{
  "date": "2026-12-11",
  "type": "penjualan",
  "total": 850000,
  "note": "Jualan hari ini"
}
```

Modal atau operasional (dengan barang). `total` dihitung otomatis dari jumlah `price`, dan `price` adalah harga total barang itu:

```json
{
  "type": "modal",
  "note": "Belanja stok",
  "items": [
    { "name": "Beras", "quantity": 2, "unit": "karung", "price": 600000 },
    { "name": "Minyak", "quantity": 1, "unit": "dus", "price": 180000 }
  ]
}
```

`date` opsional (default hari ini, WIB).

Response 201:

```json
{
  "message": "Success create new transaction",
  "transaction": { "id": 18, "date": "2026-12-11", "type": "modal", "total": 780000, "...": "beserta TransactionItems dan User" }
}
```

Error: 400 (validasi, `Items must be a non-empty list`, `Penjualan does not use items`, `Date format must be YYYY-MM-DD`, `Total is too large (maximum 2147483647)`), 401, 413 (body lebih dari 100 KB).

Transaksi dan barangnya disimpan dalam satu database transaction: kalau satu barang gagal, tidak ada yang tersimpan.

---

### PUT /transactions/:id

Body sama seperti POST, semua field opsional. Kalau `items` dikirim, daftar barang lama diganti seluruhnya dan `total` dihitung ulang. Kalau `type` diubah menjadi `penjualan`, barang dihapus. Kalau transaksinya punya barang, `total` tidak bisa diganti dengan nilai lain tanpa mengirim `items` (400 `Total is calculated from items, please send items`).

Response 200:

```json
{
  "message": "Success edit transaction with id 18",
  "transaction": { "id": 18, "...": "data terbaru" }
}
```

Error: 400, 401, 404.

---

### DELETE /transactions/:id

Response 200:

```json
{ "message": "Success delete transaction with id 18" }
```

Error: 400, 401, 404.

---

### GET /reports/summary

Query: `startDate`, `endDate` (`YYYY-MM-DD`). Default: awal sampai akhir bulan ini.

Response 200 (`?startDate=2026-12-01&endDate=2026-12-10`):

```json
{
  "message": "Success read summary",
  "summary": {
    "startDate": "2026-12-01",
    "endDate": "2026-12-10",
    "totalPenjualan": 8210000,
    "totalModal": 1508000,
    "totalOperasional": 175000,
    "untung": 6527000
  }
}
```

Error: 400 `Date format must be YYYY-MM-DD`, `startDate must be before endDate`; 401.

---

### GET /reports/daily

Query: `month` (`YYYY-MM`, default bulan ini). Mengembalikan satu baris per hari dalam bulan itu, termasuk hari tanpa transaksi (nilainya 0).

Response 200 (`?month=2026-12`, dipotong):

```json
{
  "message": "Success read daily report for 2026-12",
  "month": "2026-12",
  "days": [
    { "date": "2026-12-01", "penjualan": 740000, "modal": 470000, "operasional": 0, "untung": 270000 },
    { "date": "2026-12-02", "penjualan": 830000, "modal": 0, "operasional": 0, "untung": 830000 }
  ]
}
```

Error: 400 `Month format must be YYYY-MM`, 401.

---

### GET /reports/export

Query: `month` (`YYYY-MM`, default bulan ini), `format` (`excel` atau `pdf`, default `excel`).

Response 200: file Excel (`laporan-2026-12.xlsx`) atau PDF. Nama file PDF tidak dikirim di header `Content-Disposition` karena aplikasi Internet Download Manager membajak response yang memuat nama file `.pdf`; namanya diatur di client.

Error: 400 `Month format must be YYYY-MM`, `Format must be excel or pdf`; 401.

---

### GET /message-logs

Khusus Admin. 50 chat bot terakhir.

Response 200:

```json
{
  "message": "Success read message logs",
  "messageLogs": [
    {
      "id": 4,
      "phoneNumber": "6281200000002",
      "message": "laporan",
      "status": "success",
      "reply": "📊 *Laporan hari ini (2026-12-11)* ...",
      "userId": 2,
      "createdAt": "2026-12-11T06:45:02.269Z",
      "User": { "id": 2, "name": "Ibu Kedai" }
    }
  ]
}
```

`status`: `success`, `failed` (AI gagal atau chat tidak terbaca), `ignored` (nomor tidak terdaftar). Voice note dicatat sebagai `[voice note]`.

Error: 401, 403.

---

### POST /webhooks/telegram

Menerima chat dari Telegram. Request wajib membawa header `X-Telegram-Bot-Api-Secret-Token` yang sama dengan `TELEGRAM_WEBHOOK_SECRET`; tanpa itu 403. Hanya chat pribadi yang diproses. Akun yang belum terhubung diminta membagikan nomor HP (kontak harus milik pengirim sendiri). Request yang lolos selalu dibalas 200, termasuk saat ada error (pengirim dibalas "bot lagi gangguan"), supaya Telegram tidak mengirim ulang chat yang sama terus-menerus.

### POST /cron/reminder, /cron/weekly-report, /cron/monthly-report

Menjalankan pengingat harian, laporan mingguan, atau laporan bulanan lewat Telegram. Wajib header `Authorization: Bearer <CRON_SECRET>`; tanpa itu atau salah → 403.

Response (200):

```json
{ "message": "Success send daily reminder", "sentCount": 1 }
```

`sentCount` adalah jumlah user yang berhasil dikirimi. Pengingat tidak dikirim (0) kalau hari itu sudah ada penjualan; laporan tidak dikirim (0) kalau periodenya kosong.

### POST /cron/reset-demo

Khusus server demo (`DEMO_MODE=true`), header sama seperti di atas. Response (200): `{ "message": "Success reset demo data", "transactionCount": 48 }`. Tanpa `DEMO_MODE` → 403.

## Keamanan

- Password di-hash dengan bcrypt dan tidak pernah muncul di response.
- JWT berlaku 1 hari; token milik user yang sudah dihapus ditolak.
- `userId`, `source`, dan `role` tidak bisa diisi dari body.
- Webhook Telegram dicek dengan secret token (`X-Telegram-Bot-Api-Secret-Token`).
- Hasil AI dicek ulang sebelum disimpan (jenis transaksi, nominal, tanggal tidak boleh di masa depan).
- helmet, batas 10 percobaan login per 15 menit, dan CORS dibatasi ke `CLIENT_URL`.
