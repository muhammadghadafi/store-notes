const express = require('express')
const router = express.Router()
const { rateLimit } = require('express-rate-limit')

const UserController = require('../controllers/userController')
const authentication = require('../middlewares/authentication')
const authorization = require('../middlewares/authorization')

// Maksimal 10 percobaan login per 15 menit per IP (menahan tebak-tebakan password)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many login attempts, please try again later' }
})

router.post('/login', loginLimiter, UserController.login)

router.get('/me', authentication, UserController.readProfile)
router.post('/add-user', authentication, authorization, UserController.addUser)

module.exports = router
