const { sendReminder, sendWeeklyReport, sendMonthlyReport } = require('../services/reminderService')

// Dipanggil cron-job.org sesuai jadwal (di server Vercel tidak ada node-cron)
// Jadwal WIB: pengingat setiap hari 20.00, laporan mingguan Minggu 20.15, laporan bulanan tanggal 1 jam 08.00
class CronController {
    static async sendReminder(req, res, next) {
        try {
            const sentCount = await sendReminder()

            res.status(200).json({
                message: 'Success send daily reminder',
                sentCount
            })
        } catch (err) {
            next(err)
        }
    }

    static async sendWeeklyReport(req, res, next) {
        try {
            const sentCount = await sendWeeklyReport()

            res.status(200).json({
                message: 'Success send weekly report',
                sentCount
            })
        } catch (err) {
            next(err)
        }
    }

    static async sendMonthlyReport(req, res, next) {
        try {
            const sentCount = await sendMonthlyReport()

            res.status(200).json({
                message: 'Success send monthly report',
                sentCount
            })
        } catch (err) {
            next(err)
        }
    }
}

module.exports = CronController
