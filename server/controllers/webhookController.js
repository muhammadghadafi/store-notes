const crypto = require('crypto')
const { Op } = require('sequelize')
const { User, MessageLog } = require('../models')
const { isDemoMode, demoDailyLimit } = require('../helpers/demo')
const { getToday } = require('../helpers/date')
const { handleMessage } = require('../services/botService')
const telegramService = require('../services/telegramService')

const errorReply = 'Maaf, bot lagi gangguan. Coba kirim lagi sebentar ya 🙏'

class WebhookController {
    // Chat masuk dari Telegram. Selalu balas 200 supaya Telegram tidak mengirim ulang
    static async receiveTelegram(req, res, next) {
        try {
            // Pastikan request benar-benar dari Telegram (secret_token yang didaftarkan saat setWebhook)
            const secret = Buffer.from(req.headers['x-telegram-bot-api-secret-token'] || '')
            const webhookSecret = Buffer.from(process.env.TELEGRAM_WEBHOOK_SECRET || '')
            const isValid = webhookSecret.length > 0 &&
                secret.length === webhookSecret.length &&
                crypto.timingSafeEqual(secret, webhookSecret)

            if (!isValid) {
                throw { name: 'Forbidden' }
            }

            const message = req.body?.message

            // Hanya chat pribadi yang diproses (bukan grup / channel)
            if (!message?.from || message.chat?.type !== 'private') {
                return res.status(200).json({ message: 'No message to process' })
            }

            const chatId = message.chat.id
            const telegramId = String(message.from.id)

            // Ibu menekan tombol "Bagikan nomor HP" → hubungkan akun Telegram dengan user di database
            if (message.contact) {
                // Kontak harus milik pengirim sendiri, bukan kontak orang lain
                if (String(message.contact.user_id) !== telegramId) {
                    await telegramService.sendContactRequest(chatId, 'Tekan tombol di bawah untuk membagikan nomor HP kamu sendiri 🙏')
                    return res.status(200).json({ message: 'Message ignored' })
                }

                let phoneNumber = message.contact.phone_number.replace(/\D/g, '')

                if (phoneNumber.startsWith('0')) {
                    phoneNumber = '62' + phoneNumber.slice(1)
                }

                let contactUser = await User.findOne({ where: { phoneNumber } })

                // Versi demo: pengunjung yang pernah terhubung dikenali dari ID Telegram (nomor aslinya tidak disimpan)
                if (!contactUser && isDemoMode()) {
                    contactUser = await User.findOne({ where: { telegramId } })
                }

                // Versi demo: pengunjung baru otomatis dibuatkan akun Owner demo
                // Nomor HP asli tidak disimpan (diganti nomor palsu dari ID Telegram), supaya tidak terlihat di Log Chat
                if (!contactUser && isDemoMode()) {
                    contactUser = await User.create({
                        name: message.from.first_name || 'Pengunjung',
                        email: `tg${telegramId}@example.com`,
                        password: crypto.randomBytes(16).toString('hex'),
                        phoneNumber: `628${telegramId.padStart(7, '0').slice(-12)}`,
                        role: 'Owner'
                    })
                }

                if (!contactUser) {
                    await MessageLog.create({ phoneNumber, message: '[Telegram] bagikan nomor', status: 'ignored' })
                    await telegramService.sendMessage(chatId, 'Maaf, nomor ini belum terdaftar di Catatan Kedai. Minta admin menambahkan nomor kamu dulu ya 🙏')
                    return res.status(200).json({ message: 'Message ignored' })
                }

                // Satu Telegram hanya untuk satu akun, jadi lepas dulu dari akun lama (misalnya ganti nomor HP)
                await User.update({ telegramId: null }, { where: { telegramId, id: { [Op.ne]: contactUser.id } } })
                await contactUser.update({ telegramId })
                await telegramService.sendMessage(chatId, `✅ Akun terhubung, halo ${contactUser.name}!\n\nSekarang kirim catatan lewat chat atau voice note di sini. Ketik *bantuan* untuk cara pakai.`)

                return res.status(200).json({ message: 'Account connected' })
            }

            const user = await User.findOne({ where: { telegramId } })

            // Belum terhubung → minta bagikan nomor HP
            if (!user) {
                await telegramService.sendContactRequest(chatId, 'Halo! 👋 Supaya bisa mencatat, hubungkan dulu akun kamu dengan menekan tombol "Bagikan nomor HP" di bawah.')
                return res.status(200).json({ message: 'Message ignored' })
            }

            // Versi demo: batas chat per orang per hari, dicek sebelum memanggil Gemini
            if (isDemoMode()) {
                const todayCount = await MessageLog.count({
                    where: {
                        userId: user.id,
                        createdAt: { [Op.gte]: new Date(`${getToday()}T00:00:00+07:00`) }
                    }
                })

                if (todayCount >= demoDailyLimit) {
                    await telegramService.sendMessage(chatId, `Batas demo ${demoDailyLimit} chat per hari sudah tercapai. Coba lagi besok ya 🙏`)
                    return res.status(200).json({ message: 'Demo limit reached' })
                }
            }

            const isVoiceNote = Boolean(message.voice)
            const text = message.text ? message.text.replace(/^\//, '') : `[${isVoiceNote ? 'voice note' : 'pesan lain'}]`

            let result = {
                status: 'failed',
                reply: 'Maaf, bot baru bisa membaca pesan teks dan voice note 🙏'
            }

            // Gagal diproses (misalnya database menolak) → tetap dibalas dan dicatat di log
            try {
                if (message.text) {
                    result = await handleMessage(user, text)
                }

                if (isVoiceNote) {
                    result = await handleMessage(user, text, message.voice.file_id)
                }
            } catch (err) {
                console.log(err.stack || err)
                result = { status: 'failed', reply: errorReply }
            }

            const messageLog = await MessageLog.create({
                phoneNumber: user.phoneNumber,
                message: `[Telegram] ${text}`,
                status: result.status,
                reply: result.reply,
                userId: user.id
            })

            // Gagal kirim dicatat di log, catatan transaksi tetap tersimpan
            try {
                if (result.document) {
                    await telegramService.sendDocument(chatId, result.document.buffer, result.document.fileName, result.reply)
                } else {
                    await telegramService.sendMessage(chatId, result.reply)
                }
            } catch (err) {
                const description = err.response?.data?.description || err.message
                console.log('Gagal kirim pesan Telegram:', description)

                await messageLog.update({
                    status: 'failed',
                    reply: `${result.reply}\n\n[Balasan gagal terkirim: ${description}]`
                })
            }

            res.status(200).json({ message: 'Message processed' })
        } catch (err) {
            // Bukan dari Telegram → ditolak
            if (err.name === 'Forbidden') {
                return next(err)
            }

            // Error lain (misalnya database putus): beri tahu pengirim dan tetap balas 200,
            // supaya Telegram tidak mengirim ulang chat yang sama terus-menerus
            console.log(err.stack || err)

            try {
                await telegramService.sendMessage(req.body.message.chat.id, errorReply)
            } catch (err) {
                console.log('Gagal kirim pesan Telegram:', err.response?.data?.description || err.message)
            }

            res.status(200).json({ message: 'Message failed' })
        }
    }
}

module.exports = WebhookController
