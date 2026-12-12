const express = require('express')
const router = express.Router()

const userRoutes = require('./userRoutes')
const transactionRoutes = require('./transactionRoutes')
const reportRoutes = require('./reportRoutes')
const webhookRoutes = require('./webhookRoutes')
const messageLogRoutes = require('./messageLogRoutes')
const cronRoutes = require('./cronRoutes')

const authentication = require('../middlewares/authentication')

// Cek server hidup
router.get('/', (req, res) => {
    res.status(200).json({ message: 'Catatan Kedai API is running' })
})

router.use('/users', userRoutes)
router.use('/webhooks', webhookRoutes)
router.use('/cron', cronRoutes)

router.use(authentication)

router.use('/transactions', transactionRoutes)
router.use('/reports', reportRoutes)
router.use('/message-logs', messageLogRoutes)

module.exports = router
