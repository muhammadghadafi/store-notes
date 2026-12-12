process.env.NODE_ENV = 'test'

const request = require('supertest')
const app = require('../app')
const { sequelize } = require('../models')
const { hash } = require('../helpers/bcrypt')
const { signToken } = require('../helpers/jwt')

const transactionsData = require('../data/transactions.json')

let ownerToken

// Menghitung total per jenis dari data seed, sebagai pembanding
const sumByType = (type) => {
    return transactionsData
        .filter((el) => el.type === type)
        .reduce((sum, el) => sum + el.total, 0)
}

beforeAll(async () => {
    for (const table of ['TransactionItems', 'Transactions', 'Users']) {
        await sequelize.queryInterface.bulkDelete(table, null, {
            truncate: true,
            cascade: true,
            restartIdentity: true
        })
    }

    const now = new Date()
    const users = require('../data/users.json').map((el) => ({ ...el, password: hash(el.password), createdAt: now, updatedAt: now }))
    const transactions = transactionsData.map((el) => ({ ...el, createdAt: now, updatedAt: now }))

    await sequelize.queryInterface.bulkInsert('Users', users, {})
    await sequelize.queryInterface.bulkInsert('Transactions', transactions, {})

    ownerToken = signToken({ id: 2 })
})

afterAll(async () => {
    await sequelize.close()
})

describe('GET /reports/summary', () => {
    test('200 - ringkasan dan untung dihitung benar', async () => {
        const response = await request(app)
            .get('/reports/summary?startDate=2026-12-01&endDate=2026-12-31')
            .set('Authorization', `Bearer ${ownerToken}`)

        const penjualan = sumByType('penjualan')
        const modal = sumByType('modal')
        const operasional = sumByType('operasional')

        expect(response.status).toBe(200)
        expect(response.body.summary).toEqual({
            startDate: '2026-12-01',
            endDate: '2026-12-31',
            totalPenjualan: penjualan,
            totalModal: modal,
            totalOperasional: operasional,
            untung: penjualan - modal - operasional
        })
    })

    test('200 - rentang tanpa transaksi bernilai 0', async () => {
        const response = await request(app)
            .get('/reports/summary?startDate=2025-01-01&endDate=2025-01-31')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.summary.untung).toBe(0)
    })

    test('200 - tanpa query memakai bulan ini', async () => {
        const response = await request(app)
            .get('/reports/summary')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.summary.startDate).toMatch(/^\d{4}-\d{2}-01$/)
    })

    test('400 - format tanggal salah', async () => {
        const response = await request(app)
            .get('/reports/summary?startDate=01-12-2026&endDate=2026-12-31')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })

    test('400 - startDate setelah endDate', async () => {
        const response = await request(app)
            .get('/reports/summary?startDate=2026-12-31&endDate=2026-12-01')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })

    test('401 - tanpa token', async () => {
        const response = await request(app).get('/reports/summary')

        expect(response.status).toBe(401)
    })
})

describe('GET /reports/daily', () => {
    test('200 - rekap per hari satu bulan penuh', async () => {
        const response = await request(app)
            .get('/reports/daily?month=2026-12')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.days).toHaveLength(31)

        const firstDay = response.body.days[0]
        const expectedPenjualan = transactionsData.find((el) => el.date === '2026-12-01' && el.type === 'penjualan').total

        expect(firstDay.date).toBe('2026-12-01')
        expect(firstDay.penjualan).toBe(expectedPenjualan)
        expect(firstDay.untung).toBe(firstDay.penjualan - firstDay.modal - firstDay.operasional)
    })

    test('400 - format bulan salah', async () => {
        const response = await request(app)
            .get('/reports/daily?month=12-2026')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Month format must be YYYY-MM')
    })
})

describe('GET /reports/export', () => {
    test('200 - download Excel', async () => {
        const response = await request(app)
            .get('/reports/export?month=2026-12&format=excel')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.headers['content-type']).toContain('spreadsheetml')
        expect(response.headers['content-disposition']).toContain('laporan-2026-12.xlsx')
    })

    test('200 - download PDF', async () => {
        const response = await request(app)
            .get('/reports/export?month=2026-12&format=pdf')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.headers['content-type']).toContain('application/pdf')
    })

    test('400 - format tidak didukung', async () => {
        const response = await request(app)
            .get('/reports/export?month=2026-12&format=word')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })
})
