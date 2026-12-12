const express = require('express')
const router = express.Router()

const CronController = require('../controllers/cronController')
const verifyCron = require('../middlewares/verifyCron')

router.use(verifyCron)

router.post('/reminder', CronController.sendReminder)
router.post('/weekly-report', CronController.sendWeeklyReport)
router.post('/monthly-report', CronController.sendMonthlyReport)
router.post('/reset-demo', CronController.resetDemo)

module.exports = router
