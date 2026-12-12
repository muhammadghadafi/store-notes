require('dotenv').config()

const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const app = express()

const router = require('./routes')
const errorHandler = require('./middlewares/errorHandler')

// Server berjalan di belakang 1 proxy (tunnel / hosting), supaya IP asli pengunjung terbaca
app.set('trust proxy', 1)

app.use(helmet())
app.use(cors({
    // Production: hanya web client yang boleh akses. Kosong (development): semua origin boleh
    origin: process.env.CLIENT_URL || true
}))
app.use(express.urlencoded({ extended: true }))
app.use(express.json())

app.use(router)

app.use(errorHandler)

module.exports = app
