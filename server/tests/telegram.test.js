process.env.NODE_ENV = 'test'
process.env.TELEGRAM_WEBHOOK_SECRET = 'test-telegram-secret'

jest.mock('../services/aiService', () => ({ parseMessage: jest.fn(), parseVoiceNote: jest.fn(), answerQuestion: jest.fn() }))
jest.mock('../services/telegramService', () => ({ sendMessage: jest.fn(), sendDocument: jest.fn(), sendContactRequest: jest.fn(), downloadFile: jest.fn(), setWebhook: jest.fn() }))

const { inspect } = require('util')
const request = require('supertest')
const app = require('../app')
const { sequelize, User, Transaction, TransactionItem, MessageLog } = require('../models')
const { parseMessage, parseVoiceNote, answerQuestion } = require('../services/aiService')
const telegramService = require('../services/telegramService')
const { hash } = require('../helpers/bcrypt')
const { signToken } = require('../helpers/jwt')
const { getToday } = require('../helpers/date')

const ownerTelegramId = 777001
const strangerTelegramId = 777999

// Isi body seperti yang dikirim Telegram
const createBody = (fromId, fields) => ({
    update_id: 1,
    message: {
        message_id: 1,
        from: { id: fromId, first_name: 'Ibu' },
        chat: { id: fromId, type: 'private' },
        date: 1796988762,
        ...fields
    }
})

// Kirim ke webhook dengan secret yang benar
const postTelegram = (body, secret = process.env.TELEGRAM_WEBHOOK_SECRET) => {
    return request(app)
        .post('/webhooks/telegram')
        .set('X-Telegram-Bot-Api-Secret-Token', secret)
        .send(body)
}

beforeAll(async () => {
    for (const table of ['MessageLogs', 'TransactionItems', 'Transactions', 'Users']) {
        await sequelize.queryInterface.bulkDelete(table, null, {
            truncate: true,
            cascade: true,
            restartIdentity: true
        })
    }

    const now = new Date()
    const users = require('../data/users.json').map((el) => ({ ...el, password: hash(el.password), createdAt: now, updatedAt: now }))

    await sequelize.queryInterface.bulkInsert('Users', users, {})
    await sequelize.query(`SELECT setval('"Users_id_seq"', (SELECT MAX(id) FROM "Users"))`)
})

beforeEach(() => {
    jest.clearAllMocks()
})

afterAll(async () => {
    await sequelize.close()
})

describe('POST /webhooks/telegram - keamanan', () => {
    test('403 - tanpa secret', async () => {
        const response = await request(app).post('/webhooks/telegram').send(createBody(ownerTelegramId, { text: 'halo' }))

        expect(response.status).toBe(403)
        expect(telegramService.sendMessage).not.toHaveBeenCalled()
    })

    test('403 - secret salah', async () => {
        const response = await postTelegram(createBody(ownerTelegramId, { text: 'halo' }), 'secret-palsu')

        expect(response.status).toBe(403)
    })

    test('403 - secret berisi huruf non-ASCII dengan panjang yang sama', async () => {
        // Satu huruf é dikirim sebagai 2 byte dan dibaca server sebagai 2 huruf
        const secret = 'é'.repeat(process.env.TELEGRAM_WEBHOOK_SECRET.length / 2)
        const response = await postTelegram(createBody(ownerTelegramId, { text: 'halo' }), secret)

        expect(response.status).toBe(403)
    })

    test('200 - chat grup tidak diproses', async () => {
        const body = createBody(ownerTelegramId, { text: 'halo' })
        body.message.chat = { id: -100, type: 'group' }

        const response = await postTelegram(body)

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('No message to process')
    })

    test('200 - update tanpa message', async () => {
        const response = await postTelegram({ update_id: 2 })

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('No message to process')
    })
})

describe('POST /webhooks/telegram - hubungkan akun', () => {
    test('akun belum terhubung → diminta bagikan nomor', async () => {
        const response = await postTelegram(createBody(ownerTelegramId, { text: '/start' }))

        expect(response.status).toBe(200)
        expect(telegramService.sendContactRequest).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Bagikan nomor HP'))
        expect(parseMessage).not.toHaveBeenCalled()
    })

    test('bagikan kontak orang lain → ditolak', async () => {
        const response = await postTelegram(createBody(ownerTelegramId, {
            contact: { phone_number: '6281200000002', first_name: 'Ibu', user_id: 123456 }
        }))

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Message ignored')

        const user = await User.findByPk(2)
        expect(user.telegramId).toBeNull()
    })

    test('nomor tidak terdaftar → diabaikan', async () => {
        const response = await postTelegram(createBody(strangerTelegramId, {
            contact: { phone_number: '+6289999999999', first_name: 'Orang', user_id: strangerTelegramId }
        }))

        expect(response.status).toBe(200)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(strangerTelegramId, expect.stringContaining('belum terdaftar'))

        const log = await MessageLog.findOne({ where: { phoneNumber: '6289999999999' } })
        expect(log.status).toBe('ignored')
    })

    test('nomor terdaftar (format +62) → akun terhubung', async () => {
        const response = await postTelegram(createBody(ownerTelegramId, {
            contact: { phone_number: '+62 812-0000-0002', first_name: 'Ibu', user_id: ownerTelegramId }
        }))

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Account connected')
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Akun terhubung'))

        const user = await User.findByPk(2)
        expect(user.telegramId).toBe(String(ownerTelegramId))
    })

    test('nomor format 08xx juga dikenali', async () => {
        await User.update({ telegramId: null }, { where: { id: 2 } })

        const response = await postTelegram(createBody(ownerTelegramId, {
            contact: { phone_number: '081200000002', first_name: 'Ibu', user_id: ownerTelegramId }
        }))

        expect(response.body.message).toBe('Account connected')
    })
})

describe('POST /webhooks/telegram - pindah akun', () => {
    test('Telegram yang sudah terhubung ke akun lain → pindah ke akun dengan nomor baru', async () => {
        await User.update({ telegramId: String(ownerTelegramId) }, { where: { id: 2 } })

        const response = await postTelegram(createBody(ownerTelegramId, {
            contact: { phone_number: '6281200000001', first_name: 'Admin', user_id: ownerTelegramId }
        }))

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Account connected')
        expect((await User.findByPk(1)).telegramId).toBe(String(ownerTelegramId))
        expect((await User.findByPk(2)).telegramId).toBeNull()

        await User.update({ telegramId: null }, { where: { id: 1 } })
        await User.update({ telegramId: String(ownerTelegramId) }, { where: { id: 2 } })
    })
})

describe('POST /webhooks/telegram - catat', () => {
    test('catat penjualan, source telegram', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan', total: 850000, note: 'Jualan hari ini' })

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'jualan hari ini 850rb' }))

        expect(response.status).toBe(200)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Rp850.000'))

        const transaction = await Transaction.findOne({ order: [['id', 'DESC']] })
        expect(transaction.source).toBe('telegram')
        expect(transaction.total).toBe(850000)

        const log = await MessageLog.findOne({ order: [['id', 'DESC']] })
        expect(log.message).toBe('[Telegram] jualan hari ini 850rb')
        expect(log.status).toBe('success')
        expect(log.userId).toBe(2)
    })

    test('batal hanya menghapus catatan Telegram', async () => {
        parseMessage.mockResolvedValue({ intent: 'batal' })

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'batal' }))

        expect(response.status).toBe(200)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Dibatalkan'))

        const count = await Transaction.count({ where: { source: 'telegram' } })
        expect(count).toBe(0)
    })

    test('perintah dengan garis miring (/laporan) dibaca tanpa garis miring', async () => {
        parseMessage.mockResolvedValue({ intent: 'laporan' })

        await postTelegram(createBody(ownerTelegramId, { text: '/laporan' }))

        expect(parseMessage).toHaveBeenCalledWith('laporan', expect.any(String))
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Laporan hari ini'))
    })

    test('tanya → dijawab dari catatan yang ada', async () => {
        parseMessage
            .mockResolvedValueOnce({ intent: 'catat', type: 'modal', total: 50000, note: 'Kulakan kecap', items: [{ name: 'kecap', quantity: 10, unit: 'botol', price: 50000 }] })
            .mockResolvedValueOnce({ intent: 'tanya' })
        answerQuestion.mockResolvedValue('Udah, tadi tercatat kecap 10 botol Rp50.000 👍')

        await postTelegram(createBody(ownerTelegramId, { text: 'kulakan kecap 10 botol 50rb' }))
        const response = await postTelegram(createBody(ownerTelegramId, { text: 'kecap udh di input?' }))

        expect(response.status).toBe(200)

        const [question, transactions, today, userName] = answerQuestion.mock.calls[0]
        expect(question).toBe('kecap udh di input?')
        expect(transactions).toContain('Modal Rp50.000')
        expect(transactions).toContain('kecap 10 botol Rp50.000')
        expect(transactions).toContain('oleh Ibu Kedai lewat telegram')
        expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(userName).toBe('Ibu Kedai')
        expect(telegramService.sendMessage).toHaveBeenLastCalledWith(ownerTelegramId, 'Udah, tadi tercatat kecap 10 botol Rp50.000 👍')
    })

    test('tanya lewat voice note → yang ditanyakan diambil dari transcript', async () => {
        telegramService.downloadFile.mockResolvedValue({ buffer: Buffer.from('audio'), mimeType: 'audio/ogg' })
        parseVoiceNote.mockResolvedValue({ intent: 'tanya', transcript: 'kemarin jualan dapat berapa' })
        answerQuestion.mockResolvedValue('Kemarin belum ada catatan jualan.')

        await postTelegram(createBody(ownerTelegramId, { voice: { file_id: 'voice-456', duration: 2, mime_type: 'audio/ogg' } }))

        expect(answerQuestion.mock.calls[0][0]).toBe('kemarin jualan dapat berapa')
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('🎤 "kemarin jualan dapat berapa"'))
    })

    test('tanya tapi Gemini error → balas gangguan, status failed', async () => {
        parseMessage.mockResolvedValue({ intent: 'tanya' })
        answerQuestion.mockRejectedValue(new Error('Gemini down'))
        jest.spyOn(console, 'log').mockImplementation(() => {})

        await postTelegram(createBody(ownerTelegramId, { text: 'minggu ini beli beras berapa kali?' }))

        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('gangguan'))
        const log = await MessageLog.findOne({ order: [['id', 'DESC']] })
        expect(log.status).toBe('failed')
        console.log.mockRestore()
    })

    test('laporan pdf → dikirim sebagai file PDF', async () => {
        parseMessage.mockResolvedValue({ intent: 'laporan_pdf' })

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'laporan pdf' }))

        expect(response.status).toBe(200)
        expect(telegramService.sendMessage).not.toHaveBeenCalled()

        const [chatId, buffer, fileName, caption] = telegramService.sendDocument.mock.calls[0]
        expect(chatId).toBe(ownerTelegramId)
        expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
        expect(fileName).toMatch(/^laporan-\d{4}-\d{2}\.pdf$/)
        expect(caption).toContain('Laporan bulan ini')
    })

    test('voice note dicatat, balasan menampilkan yang didengar', async () => {
        telegramService.downloadFile.mockResolvedValue({ buffer: Buffer.from('audio'), mimeType: 'audio/ogg' })
        parseVoiceNote.mockResolvedValue({
            intent: 'catat',
            type: 'penjualan',
            total: 750000,
            note: 'Jualan hari ini',
            transcript: 'tadi jualan tujuh ratus lima puluh ribu'
        })

        const response = await postTelegram(createBody(ownerTelegramId, { voice: { file_id: 'voice-123', duration: 3, mime_type: 'audio/ogg' } }))

        expect(response.status).toBe(200)
        expect(telegramService.downloadFile).toHaveBeenCalledWith('voice-123')
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('🎤 "tadi jualan'))

        const log = await MessageLog.findOne({ order: [['id', 'DESC']] })
        expect(log.message).toBe('[Telegram] [voice note]')
    })

    test('Telegram menolak pesan (bot diblokir) → tetap 200, token bot tidak tercetak di log', async () => {
        const createTelegramError = () => {
            const err = new Error('Request failed with status code 403')
            err.config = { url: 'https://api.telegram.org/botTOKEN-RAHASIA/sendMessage' }
            err.response = { data: { description: 'Forbidden: bot was blocked by the user' } }
            return err
        }
        telegramService.sendContactRequest.mockRejectedValueOnce(createTelegramError())
        telegramService.sendMessage.mockRejectedValueOnce(createTelegramError())
        telegramService.downloadFile.mockRejectedValueOnce(createTelegramError())
        const log = jest.spyOn(console, 'log').mockImplementation(() => {})

        const strangerResponse = await postTelegram(createBody(strangerTelegramId, { text: 'halo' }))
        const voiceResponse = await postTelegram(createBody(ownerTelegramId, { voice: { file_id: 'voice-1', duration: 1, mime_type: 'audio/ogg' } }))
        const logs = inspect(log.mock.calls, { depth: null })
        log.mockRestore()

        expect(strangerResponse.status).toBe(200)
        expect(voiceResponse.status).toBe(200)
        expect(logs).toContain('status code 403')
        expect(logs).not.toContain('TOKEN-RAHASIA')
    })

    test('stiker / foto tidak diproses AI', async () => {
        const response = await postTelegram(createBody(ownerTelegramId, { sticker: { file_id: 'sticker-1' } }))

        expect(response.status).toBe(200)
        expect(parseMessage).not.toHaveBeenCalled()
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('pesan teks'))
    })

    test('gagal kirim balasan → log jadi failed, tetap 200', async () => {
        parseMessage.mockResolvedValue({ intent: 'bantuan' })
        telegramService.sendMessage.mockRejectedValueOnce({ response: { data: { description: 'Forbidden: bot was blocked by the user' } } })
        jest.spyOn(console, 'log').mockImplementation(() => {})

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'halo' }))

        expect(response.status).toBe(200)

        const log = await MessageLog.findOne({ order: [['id', 'DESC']] })
        expect(log.status).toBe('failed')
        expect(log.reply).toContain('bot was blocked by the user')
        console.log.mockRestore()
    })
})

describe('POST /webhooks/telegram - aturan catat', () => {
    test('catat modal, total dihitung dari barang', async () => {
        parseMessage.mockResolvedValue({
            intent: 'catat',
            type: 'modal',
            total: 1,
            note: 'Belanja beras dan minyak',
            items: [
                { name: 'beras', quantity: 2, unit: 'karung', price: 600000 },
                { name: 'minyak', quantity: 1, unit: 'dus', price: 180000 }
            ]
        })

        await postTelegram(createBody(ownerTelegramId, { text: 'beli beras 2 karung 600rb, minyak 1 dus 180rb' }))

        const transaction = await Transaction.findOne({
            where: { type: 'modal', note: 'Belanja beras dan minyak' },
            include: TransactionItem
        })
        expect(transaction.total).toBe(780000)
        expect(transaction.TransactionItems).toHaveLength(2)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('beras 2 karung'))
    })

    test('catat operasional tanpa rincian barang jadi satu barang', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'operasional', total: 200000, note: 'Bayar listrik', items: [] })

        await postTelegram(createBody(ownerTelegramId, { text: 'bayar listrik 200rb' }))

        const transaction = await Transaction.findOne({
            where: { type: 'operasional' },
            include: TransactionItem
        })
        expect(transaction.total).toBe(200000)
        expect(transaction.TransactionItems[0].name).toBe('Bayar listrik')
    })

    test('uang masuk dan keluar di satu chat → tidak disimpan, diminta kirim satu-satu', async () => {
        parseMessage.mockResolvedValue({ intent: 'campur', type: 'penjualan', total: 0, items: [] })
        const countBefore = await Transaction.count()

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'jualan 850rb terus beli beras 600rb' }))

        expect(response.status).toBe(200)
        expect(await Transaction.count()).toBe(countBefore)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Kirim satu-satu'))
    })

    test('hasil AI tidak lengkap → tidak disimpan, balas cara pakai', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan' })
        const countBefore = await Transaction.count()

        await postTelegram(createBody(ownerTelegramId, { text: 'jualan banyak' }))

        expect(await Transaction.count()).toBe(countBefore)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('belum kebaca'))
    })

    test('tanggal masa depan dari AI diganti hari ini', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan', total: 100000, date: '2999-01-01' })

        await postTelegram(createBody(ownerTelegramId, { text: 'jualan 100rb' }))

        const transaction = await Transaction.findOne({ where: { total: 100000 } })
        expect(transaction.date).not.toBe('2999-01-01')
    })

    test('tanggal yang tidak ada di kalender dari AI diganti hari ini', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan', total: 110000, date: '2026-02-31' })

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'jualan 110rb' }))

        expect(response.status).toBe(200)
        expect(await Transaction.count({ where: { total: 110000 } })).toBe(1)
    })

    test('angka terlalu besar → tidak disimpan, tetap dibalas dan 200', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan', total: 5000000000, note: 'Jualan' })
        const countBefore = await Transaction.count()

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'jualan 5 miliar' }))

        expect(response.status).toBe(200)
        expect(await Transaction.count()).toBe(countBefore)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('terlalu besar'))
    })

    test('gagal menyimpan ke database → balas gangguan, status failed, tetap 200', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan', total: 120000, note: 'Jualan' })
        jest.spyOn(Transaction, 'create').mockRejectedValueOnce(new Error('Connection lost'))
        jest.spyOn(console, 'log').mockImplementation(() => {})

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'jualan 120rb' }))

        expect(response.status).toBe(200)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('gangguan'))

        const log = await MessageLog.findOne({ order: [['id', 'DESC']] })
        expect(log.status).toBe('failed')
        Transaction.create.mockRestore()
        console.log.mockRestore()
    })

    test('tanya saat catatan lebih dari 300 → catatan terbaru tetap ikut dibaca', async () => {
        const today = getToday()
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

        await Transaction.bulkCreate([
            ...Array.from({ length: 300 }, () => ({ date: yesterday, type: 'penjualan', total: 1000, source: 'web', userId: 2 })),
            { date: today, type: 'penjualan', total: 987654, source: 'web', userId: 2 }
        ])
        parseMessage.mockResolvedValue({ intent: 'tanya' })
        answerQuestion.mockResolvedValue('Hari ini Rp987.654')

        await postTelegram(createBody(ownerTelegramId, { text: 'hari ini dapat berapa?' }))

        const lines = answerQuestion.mock.calls[0][1].split('\n')
        expect(lines).toHaveLength(300)
        expect(lines.at(-1)).toContain('Rp987.654')
    })

    test('batal tanpa catatan 10 menit terakhir', async () => {
        await Transaction.destroy({ where: {} })
        parseMessage.mockResolvedValue({ intent: 'batal' })

        await postTelegram(createBody(ownerTelegramId, { text: 'batal' }))

        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Tidak ada catatan'))
    })

    test('bantuan', async () => {
        parseMessage.mockResolvedValue({ intent: 'bantuan' })

        await postTelegram(createBody(ownerTelegramId, { text: 'cara pakainya gimana?' }))

        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('Cara pakai'))
    })

    test('Gemini error → balas gangguan, status failed', async () => {
        parseMessage.mockRejectedValue(new Error('Gemini down'))
        jest.spyOn(console, 'log').mockImplementation(() => {})

        const response = await postTelegram(createBody(ownerTelegramId, { text: 'jualan 500rb' }))

        expect(response.status).toBe(200)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('gangguan'))

        const log = await MessageLog.findOne({ order: [['id', 'DESC']] })
        expect(log.status).toBe('failed')
        console.log.mockRestore()
    })

    test('gagal unduh voice note → balas gangguan', async () => {
        telegramService.downloadFile.mockRejectedValue(new Error('Download failed'))
        jest.spyOn(console, 'log').mockImplementation(() => {})

        const response = await postTelegram(createBody(ownerTelegramId, { voice: { file_id: 'voice-789', duration: 2, mime_type: 'audio/ogg' } }))

        expect(response.status).toBe(200)
        expect(parseVoiceNote).not.toHaveBeenCalled()
        expect(telegramService.sendMessage).toHaveBeenCalledWith(ownerTelegramId, expect.stringContaining('gangguan'))
        console.log.mockRestore()
    })
})

describe('GET /message-logs', () => {
    test('200 - Admin bisa lihat log chat', async () => {
        const response = await request(app)
            .get('/message-logs')
            .set('Authorization', `Bearer ${signToken({ id: 1 })}`)

        expect(response.status).toBe(200)
        expect(response.body.messageLogs.length).toBeGreaterThan(0)

        const log = response.body.messageLogs.find((el) => el.User)
        expect(log.User).not.toHaveProperty('password')
    })

    test('403 - Owner tidak boleh', async () => {
        const response = await request(app)
            .get('/message-logs')
            .set('Authorization', `Bearer ${signToken({ id: 2 })}`)

        expect(response.status).toBe(403)
    })

    test('401 - tanpa token', async () => {
        const response = await request(app).get('/message-logs')

        expect(response.status).toBe(401)
    })
})
