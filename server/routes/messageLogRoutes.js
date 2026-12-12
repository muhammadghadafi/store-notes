const express = require('express')
const router = express.Router()

const MessageLogController = require('../controllers/messageLogController')
const authorization = require('../middlewares/authorization')

router.get('/', authorization, MessageLogController.readMessageLog)

module.exports = router
