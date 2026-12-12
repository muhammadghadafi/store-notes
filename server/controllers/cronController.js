const { sendReminder, sendWeeklyReport, sendMonthlyReport } = require('../services/reminderService')
const { resetDemoData } = require('../services/demoService')
const { isDemoMode } = require('../helpers/demo')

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

    // Khusus server demo: hapus semua data lalu isi ulang contoh (setiap malam)
    // Di server asli (tanpa DEMO_MODE) selalu ditolak, supaya data ibu tidak mungkin terhapus
    static async resetDemo(req, res, next) {
        try {
            if (!isDemoMode()) {
                throw { name: 'Forbidden' }
            }

            const transactionCount = await resetDemoData()

            res.status(200).json({
                message: 'Success reset demo data',
                transactionCount
            })
        } catch (err) {
            next(err)
        }
    }
}

module.exports = CronController
