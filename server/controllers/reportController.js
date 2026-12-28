const { getSummary, getDailyReport, createExcel, createPdf } = require('../services/reportService')
const { getToday, getMonthRange, isValidDate } = require('../helpers/date')

class ReportController {
    static async readSummary(req, res, next) {
        try {
            const thisMonth = getMonthRange(getToday().slice(0, 7))
            const { startDate = thisMonth.startDate, endDate = thisMonth.endDate } = req.query

            if (!isValidDate(startDate) || !isValidDate(endDate)) {
                throw { name: "BadRequest", message: 'Date format must be YYYY-MM-DD' }
            }

            if (startDate > endDate) {
                throw { name: "BadRequest", message: 'startDate must be before endDate' }
            }

            const summary = await getSummary(startDate, endDate)

            res.status(200).json({
                message: 'Success read summary',
                summary
            })
        } catch (err) {
            next(err)
        }
    }

    static async readDaily(req, res, next) {
        try {
            const { month = getToday().slice(0, 7) } = req.query
            const { startDate, endDate } = getMonthRange(month)

            const days = await getDailyReport(startDate, endDate)

            res.status(200).json({
                message: `Success read daily report for ${month}`,
                month,
                days
            })
        } catch (err) {
            next(err)
        }
    }

    static async exportReport(req, res, next) {
        try {
            const { month = getToday().slice(0, 7), format = 'excel' } = req.query
            const { startDate, endDate } = getMonthRange(month)

            if (!['excel', 'pdf'].includes(format)) {
                throw { name: "BadRequest", message: 'Format must be excel or pdf' }
            }

            const summary = await getSummary(startDate, endDate)
            const days = await getDailyReport(startDate, endDate)

            if (format === 'excel') {
                const file = await createExcel(month, summary, days)

                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
                res.setHeader('Content-Disposition', `attachment; filename="laporan-${month}.xlsx"`)
                return res.status(200).send(Buffer.from(file))
            }

            const file = await createPdf(month, summary, days)

            // Nama file .pdf sengaja tidak dikirim di header (Content-Disposition), karena aplikasi IDM
            // membajak jawabannya dan download di web jadi gagal. Nama file diatur di client
            res.setHeader('Content-Type', 'application/pdf')
            res.status(200).send(file)
        } catch (err) {
            next(err)
        }
    }
}

module.exports = ReportController
