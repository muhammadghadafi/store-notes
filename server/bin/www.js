const app = require('../app')
const { startReminder } = require('../services/reminderService')
const { setWebhook } = require('../services/telegramService')
const port = process.env.PORT || 3000

// Variabel wajib. Kosong → server berhenti dengan pesan jelas, bukan error aneh belakangan
const requiredEnv = ['SECRET_KEY', 'GEMINI_API_KEY']

if (process.env.NODE_ENV === 'production') {
    requiredEnv.push('DATABASE_URL')
}

const missingEnv = requiredEnv.filter((name) => !process.env[name])

if (missingEnv.length > 0) {
    console.log(`Environment variable belum diisi: ${missingEnv.join(', ')}`)
    process.exit(1)
}

// Alamat publik server: dari .env, atau otomatis dari Render kalau dideploy di sana
const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL

app.listen(port, async () => {
    console.log(`http://localhost:${port}`)

    // Daftarkan webhook Telegram kalau token dan alamat server sudah ada
    if (process.env.TELEGRAM_BOT_TOKEN && webhookUrl) {
        try {
            await setWebhook(`${webhookUrl}/webhooks/telegram`)
            console.log('Webhook Telegram terdaftar')
        } catch (err) {
            console.log('Gagal daftar webhook Telegram:', err.response?.data || err.message)
        }
    }
})

startReminder()
