process.env.NODE_ENV = 'test'

const request = require('supertest')
const app = require('../app')
const { sequelize, User } = require('../models')
const { hash, compare } = require('../helpers/bcrypt')
const { signToken } = require('../helpers/jwt')

let adminToken
let ownerToken

beforeAll(async () => {
    await sequelize.queryInterface.bulkDelete('Users', null, {
        truncate: true,
        cascade: true,
        restartIdentity: true
    })

    const users = require('../data/users.json').map((el) => ({
        ...el,
        password: hash(el.password),
        createdAt: new Date(),
        updatedAt: new Date()
    }))

    await sequelize.queryInterface.bulkInsert('Users', users, {})
    await sequelize.query(`SELECT setval('"Users_id_seq"', (SELECT MAX(id) FROM "Users"))`)

    adminToken = signToken({ id: 1 })
    ownerToken = signToken({ id: 2 })
})

afterAll(async () => {
    await sequelize.close()
})

describe('POST /users/login', () => {
    test('200 - login berhasil', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({ email: 'admin@demo.com', password: 'admin12345' })

        expect(response.status).toBe(200)
        expect(response.body).toHaveProperty('access_token', expect.any(String))
        expect(response.body.user).toHaveProperty('role', 'Admin')
        expect(response.body.user).not.toHaveProperty('password')
    })

    test('400 - email atau password kosong', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({ email: 'admin@demo.com' })

        expect(response.status).toBe(400)
        expect(response.body).toHaveProperty('message', 'Email and password are required')
    })

    test('400 - request tanpa body', async () => {
        const response = await request(app).post('/users/login')

        expect(response.status).toBe(400)
    })

    test('400 - email berupa object', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({ email: { a: 1 }, password: 'admin12345' })

        expect(response.status).toBe(400)
    })

    test('400 - JSON rusak', async () => {
        const response = await request(app)
            .post('/users/login')
            .set('Content-Type', 'application/json')
            .send('{"email": "admin@demo.com",')

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Invalid JSON format')
    })

    test('401 - email tidak terdaftar', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({ email: 'salah@demo.com', password: 'admin12345' })

        expect(response.status).toBe(401)
        expect(response.body).toHaveProperty('message', 'Invalid email or password')
    })

    test('401 - password salah (pesan sama dengan email salah)', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({ email: 'admin@demo.com', password: 'salah12345' })

        expect(response.status).toBe(401)
        expect(response.body).toHaveProperty('message', 'Invalid email or password')
    })
})

describe('GET /users/me', () => {
    test('200 - baca profil tanpa password', async () => {
        const response = await request(app)
            .get('/users/me')
            .set('Authorization', `Bearer ${ownerToken}`)

        expect(response.status).toBe(200)
        expect(response.body.user).toHaveProperty('email', 'ibu@demo.com')
        expect(response.body.user).not.toHaveProperty('password')
    })

    test('401 - tanpa token', async () => {
        const response = await request(app).get('/users/me')

        expect(response.status).toBe(401)
        expect(response.body).toHaveProperty('message', 'Please login first')
    })

    test('401 - token asal', async () => {
        const response = await request(app)
            .get('/users/me')
            .set('Authorization', 'Bearer tokenasal')

        expect(response.status).toBe(401)
    })

    test('401 - token milik user yang sudah dihapus', async () => {
        const response = await request(app)
            .get('/users/me')
            .set('Authorization', `Bearer ${signToken({ id: 999 })}`)

        expect(response.status).toBe(401)
    })
})

describe('POST /users/add-user', () => {
    const newUser = {
        name: 'Kakak',
        email: 'kakak@demo.com',
        password: 'kakak12345',
        phoneNumber: '6281200000003'
    }

    test('201 - Admin tambah user, role selalu Owner walau body kirim Admin', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ ...newUser, role: 'Admin' })

        expect(response.status).toBe(201)
        expect(response.body.user).toHaveProperty('role', 'Owner')
        expect(response.body.user).not.toHaveProperty('password')

        const user = await User.findOne({ where: { email: newUser.email } })
        expect(user.password).not.toBe(newUser.password)
    })

    test('201 - password berupa angka tetap bisa dipakai login', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'Paman', email: 'paman@demo.com', password: 12345678, phoneNumber: '6281200000004' })

        expect(response.status).toBe(201)

        const user = await User.findOne({ where: { email: 'paman@demo.com' } })
        expect(compare('12345678', user.password)).toBe(true)
    })

    test('400 - email sudah dipakai', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ ...newUser, phoneNumber: '6281200000009' })

        expect(response.status).toBe(400)
        expect(response.body.errors[0]).toHaveProperty('message', 'Email already taken')
    })

    test('400 - nomor HP salah format', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ ...newUser, email: 'lain@demo.com', phoneNumber: '08123' })

        expect(response.status).toBe(400)
        expect(response.body.message).toBe('Validation error')
    })

    test('400 - body kosong', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({})

        expect(response.status).toBe(400)
        expect(response.body.errors.length).toBeGreaterThan(0)
    })

    test('403 - Owner tidak boleh tambah user', async () => {
        const response = await request(app)
            .post('/users/add-user')
            .set('Authorization', `Bearer ${ownerToken}`)
            .send(newUser)

        expect(response.status).toBe(403)
    })
})

describe('Keamanan header, CORS, dan batas login', () => {
    test('helmet menambahkan header keamanan', async () => {
        const response = await request(app).get('/users/me')

        expect(response.headers['x-content-type-options']).toBe('nosniff')
        expect(response.headers).not.toHaveProperty('x-powered-by')
    })

    test('CORS mengizinkan origin client', async () => {
        const response = await request(app)
            .options('/users/login')
            .set('Origin', 'http://localhost:5173')
            .set('Access-Control-Request-Method', 'POST')

        expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    })

    // Ditaruh paling akhir karena menghabiskan jatah login di file ini
    test('429 - terlalu banyak percobaan login', async () => {
        let response

        for (let i = 0; i < 11; i++) {
            response = await request(app)
                .post('/users/login')
                .send({ email: 'admin@demo.com', password: 'salah12345' })
        }

        expect(response.status).toBe(429)
        expect(response.body.message).toBe('Too many login attempts, please try again later')
    })
})
