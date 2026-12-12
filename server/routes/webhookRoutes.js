const express = require('express')
const router = express.Router()

const WebhookController = require('../controllers/webhookController')

router.post('/telegram', WebhookController.receiveTelegram)

module.exports = router
