process.env.NODE_ENV = 'test'
process.env.CRON_SECRET = 'test-cron-secret'

jest.mock('../services/telegramService', () => ({ sendMessage: jest.fn(), sendDocument: jest.fn() }))

const request = require('supertest')
const app = require('../app')
const { sequelize, Transaction, User } = require('../models')
const telegramService = require('../services/telegramService')
const { hash } = require('../helpers/bcrypt')
const { getToday } = require('../helpers/date')

const authHeader = `Bearer ${process.env.CRON_SECRET}`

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
    await User.update({ telegramId: '555001' }, { where: { id: 2 } })
})

beforeEach(() => {
    jest.clearAllMocks()
})

afterAll(async () => {
    await sequelize.close()
})

describe('POST /cron - keamanan', () => {
    test('403 - tanpa secret', async () => {
        const response = await request(app).post('/cron/reminder')

        expect(response.status).toBe(403)
        expect(telegramService.sendMessage).not.toHaveBeenCalled()
    })

    test('403 - secret salah', async () => {
        const response = await request(app)
            .post('/cron/reminder')
            .set('Authorization', 'Bearer salah')

        expect(response.status).toBe(403)
    })

    test('403 - secret berisi huruf non-ASCII dengan panjang yang sama', async () => {
        const response = await request(app)
            .post('/cron/reminder')
            .set('Authorization', `Bearer ${'é'.repeat(process.env.CRON_SECRET.length)}`)

        expect(response.status).toBe(403)
    })

    test('403 - CRON_SECRET server kosong → semua ditolak', async () => {
        process.env.CRON_SECRET = ''

        const response = await request(app)
            .post('/cron/reminder')
            .set('Authorization', 'Bearer ')

        expect(response.status).toBe(403)
        process.env.CRON_SECRET = 'test-cron-secret'
    })
})

describe('POST /cron/reminder', () => {
    test('200 - belum ada penjualan → pengingat terkirim ke Owner', async () => {
        const response = await request(app)
            .post('/cron/reminder')
            .set('Authorization', authHeader)

        expect(response.status).toBe(200)
        expect(response.body).toEqual({ message: 'Success send daily reminder', sentCount: 1 })
        expect(telegramService.sendMessage).toHaveBeenCalledWith('555001', expect.stringContaining('Pengingat'))
    })
})

describe('POST /cron/weekly-report dan /cron/monthly-report', () => {
    beforeAll(async () => {
        await Transaction.create({ date: getToday(), type: 'penjualan', total: 500000, source: 'web', userId: 2 })
    })

    test('200 - laporan mingguan terkirim', async () => {
        const response = await request(app)
            .post('/cron/weekly-report')
            .set('Authorization', authHeader)

        expect(response.status).toBe(200)
        expect(response.body.message).toBe('Success send weekly report')
        expect(response.body.sentCount).toBe(1)
        expect(telegramService.sendMessage).toHaveBeenCalledWith('555001', expect.stringContaining('Laporan minggu ini'))
    })

    test('200 - laporan bulanan: bulan lalu kosong → tidak dikirim', async () => {
        const response = await request(app)
            .post('/cron/monthly-report')
            .set('Authorization', authHeader)

        expect(response.status).toBe(200)
        expect(response.body).toEqual({ message: 'Success send monthly report', sentCount: 0 })
        expect(telegramService.sendDocument).not.toHaveBeenCalled()
    })
})
