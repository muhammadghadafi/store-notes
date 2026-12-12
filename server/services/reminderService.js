const cron = require('node-cron')
const { Op } = require('sequelize')
const { Transaction, User } = require('../models')
const telegramService = require('./telegramService')
const { getSummary, getDailyReport, createPdf } = require('./reportService')
const { getToday, getMonthRange } = require('../helpers/date')
const { formatRupiah } = require('../helpers/rupiah')

const reminderText = `🔔 *Pengingat catatan kedai*

Hari ini belum ada catatan penjualan. Kirim jualan hari ini ya, contoh: _jualan hari ini 850rb_`

// Kirim pengingat ke semua Owner kalau hari ini belum ada catatan penjualan
// Hanya Owner yang sudah terhubung Telegram
// Mengembalikan jumlah pengingat yang berhasil terkirim
const sendReminder = async () => {
    const sale = await Transaction.findOne({
        where: { type: 'penjualan', date: getToday() }
    })

    if (sale) {
        return 0
    }

    const owners = await User.findAll({ where: { role: 'Owner', telegramId: { [Op.ne]: null } } })
    let sentCount = 0

    for (const owner of owners) {
        try {
            await telegramService.sendMessage(owner.telegramId, reminderText)
            sentCount++
        } catch (err) {
            console.log(`Gagal kirim pengingat ke ${owner.name}:`, err.response?.data || err.message)
        }
    }

    return sentCount
}

// Geser tanggal YYYY-MM-DD sebanyak n hari, contoh ('2026-12-13', -6) -> '2026-12-07'
const addDays = (date, days) => {
    const result = new Date(`${date}T00:00:00Z`)
    result.setUTCDate(result.getUTCDate() + days)
    return result.toISOString().slice(0, 10)
}

// Contoh: '2026-12-10' -> 'Kamis, 10 Des'
const formatDay = (date) => {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

// Susun teks laporan, mengembalikan null kalau tidak ada catatan sama sekali
const createReportText = async (title, period, startDate, endDate) => {
    const summary = await getSummary(startDate, endDate)

    if (!summary.totalPenjualan && !summary.totalModal && !summary.totalOperasional) {
        return null
    }

    let text = `📊 *${title}*
_${period}_

Penjualan: ${formatRupiah(summary.totalPenjualan)}
Modal: ${formatRupiah(summary.totalModal)}
Operasional: ${formatRupiah(summary.totalOperasional)}
*${summary.untung >= 0 ? 'Untung' : 'Rugi'}: ${formatRupiah(summary.untung)}*`

    // Hari dengan penjualan paling besar
    const days = await getDailyReport(startDate, endDate)
    const bestDay = days
        .filter((day) => day.date >= startDate && day.date <= endDate)
        .reduce((best, day) => (day.penjualan > (best?.penjualan || 0) ? day : best), null)

    if (bestDay) {
        text += `\n\n🏆 Jualan paling ramai: ${formatDay(bestDay.date)} (${formatRupiah(bestDay.penjualan)})`
    }

    return text
}

// Kirim teks ke semua user yang sudah terhubung Telegram, mengembalikan jumlah yang terkirim
// document { buffer, fileName } dikirim setelah teks kalau ada (laporan PDF)
const sendToTelegramUsers = async (text, document) => {
    const users = await User.findAll({ where: { telegramId: { [Op.ne]: null } } })
    let sentCount = 0

    for (const user of users) {
        try {
            await telegramService.sendMessage(user.telegramId, text)

            if (document) {
                await telegramService.sendDocument(user.telegramId, document.buffer, document.fileName, '📄 Rincian per hari ada di file ini')
            }

            sentCount++
        } catch (err) {
            console.log(`Gagal kirim laporan ke ${user.name}:`, err.response?.data || err.message)
        }
    }

    return sentCount
}

// Laporan 7 hari terakhir (dikirim Minggu malam: Senin-Minggu)
const sendWeeklyReport = async (today = getToday()) => {
    const startDate = addDays(today, -6)
    const text = await createReportText('Laporan minggu ini', `${formatDay(startDate)} - ${formatDay(today)}`, startDate, today)

    if (!text) {
        return 0
    }

    return await sendToTelegramUsers(text)
}

// Laporan bulan lalu (dikirim tanggal 1)
const sendMonthlyReport = async (today = getToday()) => {
    const lastMonth = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)
    const { startDate, endDate } = getMonthRange(lastMonth)
    const monthName = new Date(`${startDate}T00:00:00Z`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    const text = await createReportText(`Laporan bulan ${monthName}`, `${formatDay(startDate)} - ${formatDay(endDate)}`, startDate, endDate)

    if (!text) {
        return 0
    }

    // Lampirkan PDF rincian per hari, sama seperti download PDF di web
    const summary = await getSummary(startDate, endDate)
    const days = await getDailyReport(startDate, endDate)
    const buffer = await createPdf(lastMonth, summary, days)

    return await sendToTelegramUsers(text, { buffer, fileName: `laporan-${lastMonth}.pdf` })
}

// Jalankan satu tugas terjadwal dan catat hasilnya di log server
const runJob = async (name, job) => {
    try {
        const sentCount = await job()
        console.log(`${name}: terkirim ke ${sentCount} user`)
    } catch (err) {
        console.log(`${name} gagal:`, err)
    }
}

// Jadwal: pengingat setiap hari 20.00, laporan mingguan Minggu 20.15, laporan bulanan tanggal 1 jam 08.00 (WIB)
const startReminder = () => {
    const options = { timezone: 'Asia/Jakarta' }

    cron.schedule('0 20 * * *', () => runJob('Pengingat harian', sendReminder), options)
    cron.schedule('15 20 * * 0', () => runJob('Laporan mingguan', sendWeeklyReport), options)
    cron.schedule('0 8 1 * *', () => runJob('Laporan bulanan', sendMonthlyReport), options)
}

module.exports = { startReminder, sendReminder, sendWeeklyReport, sendMonthlyReport }
