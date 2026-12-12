require('dotenv').config()

const { setWebhook } = require('../services/telegramService')

// Mendaftarkan alamat webhook bot ke Telegram (dijalankan sekali setelah deploy / ganti alamat server)
// Contoh: npm run setWebhook -- https://store-notes-api.vercel.app
const registerWebhook = async () => {
    const [serverUrl] = process.argv.slice(2)

    try {
        if (!serverUrl || !serverUrl.startsWith('https://')) {
            console.log('Cara pakai: npm run setWebhook -- https://alamat-server-kamu')
            process.exitCode = 1
            return
        }

        if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_WEBHOOK_SECRET) {
            console.log('TELEGRAM_BOT_TOKEN dan TELEGRAM_WEBHOOK_SECRET harus diisi (sama dengan di server)')
            process.exitCode = 1
            return
        }

        const webhookUrl = `${serverUrl.replace(/\/$/, '')}/webhooks/telegram`
        await setWebhook(webhookUrl)

        console.log(`Webhook Telegram terdaftar: ${webhookUrl}`)
    } catch (err) {
        console.log('Gagal daftar webhook Telegram:', err.response?.data || err.message)
        process.exitCode = 1
    }
}

registerWebhook()
