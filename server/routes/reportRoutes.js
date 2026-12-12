const express = require('express')
const router = express.Router()

const ReportController = require('../controllers/reportController')

router.get('/summary', ReportController.readSummary)
router.get('/daily', ReportController.readDaily)
router.get('/export', ReportController.exportReport)

module.exports = router
