process.env.NODE_ENV = 'test'

const request = require('supertest')
const app = require('../app')
const { sequelize, Transaction, TransactionItem } = require('../models')
const { hash } = require('../helpers/bcrypt')
const { signToken } = require('../helpers/jwt')

let ownerToken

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
    const transactions = require('../data/transactions.json').map((el) => ({ ...el, createdAt: now, updatedAt: now }))
    const transactionItems = require('../data/transactionItems.json').map((el) => ({ ...el, createdAt: now, updatedAt: now }))

    await sequelize.queryInterface.bulkInsert('Users', users, {})
    await sequelize.query(`SELECT setval('"Users_id_seq"', (SELECT MAX(id) FROM "Users"))`)
    await sequelize.queryInterface.bulkInsert('Transactions', transactions, {})
    await sequelize.queryInterface.bulkInsert('TransactionItems', transactionItems, {})
    await sequelize.query(`SELECT setval('"Transactions_id_seq"', (SELECT MAX(id) FROM "Transactions"))`)

    ownerToken = signToken({ id: 2 })
})

afterAll(async () => {
    await sequelize.close()
})

describe('GET /transactions', () => {
    test('200 - baca transaksi dengan pagination', async () => {
        const response = await request(app)
            .get('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.transactions).toHaveLength(10)
        expect(response.body).toHaveProperty('totalTransactions', 17)
        expect(response.body).toHaveProperty('totalPages', 2)
        expect(response.body.transactions[0].User).not.toHaveProperty('password')
    })

    test('200 - filter type dan tanggal', async () => {
        const response = await request(app)
            .get('/transactions?type=modal&startDate=2026-12-01&endDate=2026-12-05')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.transactions.length).toBe(3)
        response.body.transactions.forEach((transaction) => {
            expect(transaction.type).toBe('modal')
            expect(transaction.TransactionItems.length).toBeGreaterThan(0)
        })
    })

    test('400 - page tidak valid', async () => {
        const response = await request(app)
            .get('/transactions?page=-1')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })

    test('400 - type tidak valid', async () => {
        const response = await request(app)
            .get('/transactions?type=hutang')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })

    test('400 - format tanggal salah', async () => {
        const response = await request(app)
            .get('/transactions?startDate=kemarin')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })

    test('401 - tanpa token', async () => {
        const response = await request(app).get('/transactions')

        expect(response.status).toBe(401)
    })
})

describe('GET /transactions/:id', () => {
    test('200 - detail transaksi beserta barang', async () => {
        const response = await request(app)
            .get('/transactions/2')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.transaction).toHaveProperty('type', 'modal')
        expect(response.body.transaction.TransactionItems).toHaveLength(2)
    })

    test('404 - id tidak ada', async () => {
        const response = await request(app)
            .get('/transactions/9999')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(404)
    })

    test('400 - id bukan angka', async () => {
        const response = await request(app)
            .get('/transactions/abc')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })
})

describe('POST /transactions', () => {
    test('201 - catat penjualan, userId & source diambil dari server', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ date: '2026-12-11', type: 'penjualan', total: 900000, userId: 1, source: 'telegram' })

        expect(response.status).toBe(201)
        expect(response.body.transaction).toHaveProperty('total', 900000)
        expect(response.body.transaction).toHaveProperty('userId', 2)
        expect(response.body.transaction).toHaveProperty('source', 'web')
    })

    test('201 - catat modal dengan barang, total dihitung dari harga barang', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({
                type: 'modal',
                total: 1,
                items: [
                    { name: 'Beras 5 kg', quantity: 2, unit: 'karung', price: 130000 },
                    { name: 'Gula 1 kg', quantity: 5, unit: 'kg', price: 87500 }
                ]
            })

        expect(response.status).toBe(201)
        expect(response.body.transaction).toHaveProperty('total', 217500)
        expect(response.body.transaction.TransactionItems).toHaveLength(2)
        expect(response.body.transaction.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    test('400 - body kosong', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({})

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Validation error')
    })

    test('400 - request tanpa body', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
    })

    test('400 - tanggal bukan format YYYY-MM-DD', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'penjualan', total: 1000, date: { a: 1 } })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Date format must be YYYY-MM-DD')
    })

    test('400 - total negatif', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'penjualan', total: -5000 })

        expect(response.status).toBe(400)
    })

    test('400 - tanggal yang tidak ada di kalender', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'penjualan', total: 1000, date: '2026-02-31' })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Date format must be YYYY-MM-DD')
    })

    test('400 - total melebihi batas database, pesannya jelas', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'penjualan', total: 5000000000 })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Validation error')
        expect(response.body.errors[0].message).toBe('Total is too large (maximum 2147483647)')
    })

    test('413 - body terlalu besar', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'penjualan', total: 1000, note: 'x'.repeat(200 * 1024) })

        expect(response.status).toBe(413)
        expect(response.body.message).toBe('Request body is too large')
    })

    test('400 - items kosong', async () => {
        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'modal', items: [] })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Items must be a non-empty list')
    })

    test('400 - barang tanpa nama, tidak ada data yang tersimpan setengah', async () => {
        const before = await TransactionItem.count()

        const response = await request(app)
            .post('/transactions')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'modal', items: [{ name: 'Telur', price: 28000 }, { price: 10000 }] })

        expect(response.status).toBe(400)
        expect(await TransactionItem.count()).toBe(before)
    })
})

describe('PUT /transactions/:id', () => {
    test('200 - ubah total penjualan', async () => {
        const response = await request(app)
            .put('/transactions/1')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ total: 700000 })

        expect(response.status).toBe(200)
        expect(response.body.transaction).toHaveProperty('total', 700000)
        expect(response.body.transaction).toHaveProperty('type', 'penjualan')
    })

    test('200 - ganti daftar barang modal', async () => {
        const response = await request(app)
            .put('/transactions/2')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ items: [{ name: 'Minyak 2 L', quantity: 3, unit: 'pouch', price: 105000 }] })

        expect(response.status).toBe(200)
        expect(response.body.transaction.TransactionItems).toHaveLength(1)
        expect(response.body.transaction).toHaveProperty('total', 105000)
    })

    test('400 - barang tanpa nama, daftar barang lama tidak berubah', async () => {
        const before = await TransactionItem.findAll({ where: { transactionId: 2 }, raw: true })

        const response = await request(app)
            .put('/transactions/2')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ items: [{ name: '', price: 10000 }] })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Validation error')
        expect(response.body.errors[0]).toEqual({ field: 'name', message: 'Item name is required' })
        expect(await TransactionItem.findAll({ where: { transactionId: 2 }, raw: true })).toEqual(before)
    })

    test('400 - ubah total saja di transaksi yang punya barang', async () => {
        const response = await request(app)
            .put('/transactions/2')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ total: 1 })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Total is calculated from items, please send items')
    })

    test('200 - total yang nilainya sama boleh ikut dikirim saat mengubah catatan', async () => {
        const { total } = await Transaction.findByPk(2)

        const response = await request(app)
            .put('/transactions/2')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ note: 'Catatan baru', total })

        expect(response.status).toBe(200)
        expect(response.body.transaction).toHaveProperty('note', 'Catatan baru')
        expect(response.body.transaction.TransactionItems.length).toBeGreaterThan(0)
    })

    test('400 - type tidak valid', async () => {
        const response = await request(app)
            .put('/transactions/1')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ type: 'hutang' })

        expect(response.status).toBe(400)
    })

    test('404 - id tidak ada', async () => {
        const response = await request(app)
            .put('/transactions/9999')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send({ total: 1000 })

        expect(response.status).toBe(404)
    })
})

describe('DELETE /transactions/:id', () => {
    test('200 - hapus transaksi beserta barangnya', async () => {
        const response = await request(app)
            .delete('/transactions/2')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(await TransactionItem.count({ where: { transactionId: 2 } })).toBe(0)
    })

    test('404 - id tidak ada', async () => {
        const response = await request(app)
            .delete('/transactions/9999')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(404)
    })

    test('400 - URL rusak', async () => {
        const response = await request(app)
            .delete('/transactions/%E0%A4%A')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Invalid input')
    })

    test('401 - tanpa token', async () => {
        const response = await request(app).delete('/transactions/1')

        expect(response.status).toBe(401)
    })
})
