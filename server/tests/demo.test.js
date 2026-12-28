process.env.NODE_ENV = 'test'
process.env.CRON_SECRET = 'test-cron-secret'
process.env.TELEGRAM_WEBHOOK_SECRET = 'test-telegram-secret'

jest.mock('../services/aiService', () => ({ parseMessage: jest.fn(), parseVoiceNote: jest.fn(), answerQuestion: jest.fn() }))
jest.mock('../services/telegramService', () => ({ sendMessage: jest.fn(), sendDocument: jest.fn(), sendContactRequest: jest.fn(), downloadFile: jest.fn(), setWebhook: jest.fn() }))

const request = require('supertest')
const app = require('../app')
const { sequelize, User, Transaction, TransactionItem, MessageLog } = require('../models')
const { parseMessage } = require('../services/aiService')
const telegramService = require('../services/telegramService')
const { createDemoTransactions } = require('../services/demoService')
const { signToken } = require('../helpers/jwt')
const { getToday } = require('../helpers/date')
const { demoDailyLimit } = require('../helpers/demo')

const visitorTelegramId = 987654321

const postTelegram = (fields) => {
    return request(app)
        .post('/webhooks/telegram')
        .set('X-Telegram-Bot-Api-Secret-Token', process.env.TELEGRAM_WEBHOOK_SECRET)
        .send({
            update_id: 1,
            message: {
                message_id: 1,
                from: { id: visitorTelegramId, first_name: 'Budi' },
                chat: { id: visitorTelegramId, type: 'private' },
                date: 1796988762,
                ...fields
            }
        })
}

const resetDemo = () => {
    return request(app)
        .post('/cron/reset-demo')
        .set('Authorization', `Bearer ${process.env.CRON_SECRET}`)
}

beforeEach(() => {
    jest.clearAllMocks()
    process.env.DEMO_MODE = 'true'
})

afterAll(async () => {
    delete process.env.DEMO_MODE
    await sequelize.close()
})

describe('createDemoTransactions', () => {
    test('contoh transaksi 30 hari terakhir, tanggal mengikuti hari ini', () => {
        const transactions = createDemoTransactions('2026-12-12')
        const dates = transactions.map((el) => el.date)

        expect(dates).toContain('2026-11-13')
        expect(dates).toContain('2026-12-12')
        expect(dates.every((date) => date >= '2026-11-13' && date <= '2026-12-12')).toBe(true)

        const sales = transactions.filter((el) => el.type === 'penjualan')
        expect(sales).toHaveLength(30)

        // Total modal = jumlah harga barangnya
        transactions
            .filter((el) => el.type === 'modal')
            .forEach((el) => {
                expect(el.total).toBe(el.TransactionItems.reduce((sum, item) => sum + item.price, 0))
            })
    })
})

describe('POST /cron/reset-demo', () => {
    test('403 - server asli (tanpa DEMO_MODE) selalu menolak, data tidak dihapus', async () => {
        delete process.env.DEMO_MODE

        const response = await resetDemo()

        expect(response.status).toBe(403)
    })

    test('403 - tanpa CRON_SECRET', async () => {
        const response = await request(app).post('/cron/reset-demo')

        expect(response.status).toBe(403)
    })

    test('200 - data diisi ulang: 2 akun demo, transaksi 30 hari, log chat contoh', async () => {
        const response = await resetDemo()

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Success reset demo data')
        expect(response.body.transactionCount).toBeGreaterThan(30)

        const users = await User.findAll({ order: [['id', 'ASC']] })
        expect(users.map((el) => el.email)).toEqual(['admin@demo.com', 'ibu@demo.com'])
        expect(users[0].password).not.toBe('admin12345')

        expect(await Transaction.count()).toBe(response.body.transactionCount)
        expect(await Transaction.count({ where: { date: getToday() } })).toBeGreaterThan(0)
        expect(await TransactionItem.count()).toBeGreaterThan(0)
        expect(await MessageLog.count()).toBeGreaterThan(0)
    })

    test('akun demo bisa login setelah reset', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({ email: 'ibu@demo.com', password: 'ibu123456' })

        expect(response.status).toBe(200)
        expect(response.body).toHaveProperty('access_token')
    })

    test('reset kedua menghapus data tambahan pengunjung', async () => {
        await Transaction.create({ date: getToday(), type: 'penjualan', total: 123456, source: 'web', userId: 2 })

        await resetDemo()

        expect(await Transaction.count({ where: { total: 123456 } })).toBe(0)
    })
})

describe('POST /users/add-user - demo', () => {
    test('403 - Tambah User dikunci di versi demo', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${signToken({ id: 1 })}`)
            .send({ name: 'Coba', email: 'coba@mail.com', password: 'rahasia123', phoneNumber: '6281299999999' })

        expect(response.status).toBe(403)
        expect(response.body.message).toBe('This feature is disabled in demo mode')
        expect(await User.count({ where: { email: 'coba@mail.com' } })).toBe(0)
    })
})

describe('POST /webhooks/telegram - demo', () => {
    test('pengunjung bagikan nomor → dibuatkan akun Owner, nomor asli tidak disimpan', async () => {
        const response = await postTelegram({ contact: { phone_number: '+6285711112222', user_id: visitorTelegramId } })

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Account connected')

        const visitor = await User.findOne({ where: { telegramId: String(visitorTelegramId) } })
        expect(visitor.name).toBe('Budi')
        expect(visitor.role).toBe('Owner')
        expect(visitor.phoneNumber).toBe(`628${visitorTelegramId}`)
        expect(await User.count({ where: { phoneNumber: '6285711112222' } })).toBe(0)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(visitorTelegramId, expect.stringContaining('Akun terhubung'))
    })

    test('pengunjung bagikan nomor lagi → tetap akun yang sama, tidak error', async () => {
        const response = await postTelegram({ contact: { phone_number: '+6285711112222', user_id: visitorTelegramId } })

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Account connected')
        expect(await User.count({ where: { telegramId: String(visitorTelegramId) } })).toBe(1)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(visitorTelegramId, expect.stringContaining('Akun terhubung'))
    })

    test('pengunjung bisa mencatat setelah terhubung', async () => {
        parseMessage.mockResolvedValue({ intent: 'catat', type: 'penjualan', total: 777000, note: 'Jualan hari ini' })

        await postTelegram({ text: 'jualan hari ini 777rb' })

        expect(await Transaction.count({ where: { total: 777000, source: 'telegram' } })).toBe(1)
    })

    test(`batas ${demoDailyLimit} chat per hari → Gemini tidak dipanggil`, async () => {
        const visitor = await User.findOne({ where: { telegramId: String(visitorTelegramId) } })
        const used = await MessageLog.count({ where: { userId: visitor.id } })

        await MessageLog.bulkCreate(Array.from({ length: demoDailyLimit - used }, () => ({
            phoneNumber: visitor.phoneNumber,
            message: '[Telegram] halo',
            status: 'success',
            userId: visitor.id
        })))

        const response = await postTelegram({ text: 'jualan 100rb' })

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Demo limit reached')
        expect(parseMessage).not.toHaveBeenCalled()
        expect(telegramService.sendMessage).toHaveBeenCalledWith(visitorTelegramId, expect.stringContaining('Batas demo'))
    })

    test('server asli: nomor tidak terdaftar tetap diabaikan (tidak dibuatkan akun)', async () => {
        delete process.env.DEMO_MODE

        await postTelegram({ from: { id: 111222333, first_name: 'Asing' }, chat: { id: 111222333, type: 'private' }, contact: { phone_number: '6285733334444', user_id: 111222333 } })

        expect(await User.count({ where: { telegramId: '111222333' } })).toBe(0)
        expect(telegramService.sendMessage).toHaveBeenCalledWith(111222333, expect.stringContaining('belum terdaftar'))
    })
})
