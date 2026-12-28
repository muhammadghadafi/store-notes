const { Op, fn, col } = require('sequelize')
const ExcelJS = require('exceljs')
const PDFDocument = require('pdfkit')
const { Transaction } = require('../models')
const { formatRupiah } = require('../helpers/rupiah')

// Ringkasan modal, operasional, penjualan, dan untung dalam rentang tanggal
const getSummary = async (startDate, endDate) => {
    const rows = await Transaction.findAll({
        attributes: ['type', [fn('SUM', col('total')), 'total']],
        where: {
            date: { [Op.between]: [startDate, endDate] }
        },
        group: ['type'],
        raw: true
    })

    const summary = {
        startDate,
        endDate,
        totalPenjualan: 0,
        totalModal: 0,
        totalOperasional: 0,
        untung: 0
    }

    rows.forEach((row) => {
        if (row.type === 'penjualan') summary.totalPenjualan = Number(row.total)
        if (row.type === 'modal') summary.totalModal = Number(row.total)
        if (row.type === 'operasional') summary.totalOperasional = Number(row.total)
    })

    summary.untung = summary.totalPenjualan - summary.totalModal - summary.totalOperasional

    return summary
}

// Rekap per hari dari startDate sampai endDate (untuk grafik, export, dan laporan mingguan)
const getDailyReport = async (startDate, endDate) => {
    const rows = await Transaction.findAll({
        attributes: ['date', 'type', [fn('SUM', col('total')), 'total']],
        where: {
            date: { [Op.between]: [startDate, endDate] }
        },
        group: ['date', 'type'],
        raw: true
    })

    const days = []
    const currentDate = new Date(`${startDate}T00:00:00Z`)
    const lastDate = new Date(`${endDate}T00:00:00Z`)

    // Maju satu hari setiap putaran, jadi aman kalau rentangnya melewati pergantian bulan
    while (currentDate <= lastDate) {
        const date = currentDate.toISOString().slice(0, 10)
        const dayRows = rows.filter((row) => row.date === date)

        const report = { date, penjualan: 0, modal: 0, operasional: 0 }

        dayRows.forEach((row) => {
            report[row.type] = Number(row.total)
        })

        report.untung = report.penjualan - report.modal - report.operasional
        days.push(report)
        currentDate.setUTCDate(currentDate.getUTCDate() + 1)
    }

    return days
}

// Membuat file Excel laporan bulanan
const createExcel = async (month, summary, days) => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet(`Laporan ${month}`)

    sheet.columns = [
        { header: 'Tanggal', key: 'date', width: 14 },
        { header: 'Penjualan', key: 'penjualan', width: 16 },
        { header: 'Modal', key: 'modal', width: 16 },
        { header: 'Operasional', key: 'operasional', width: 16 },
        { header: 'Untung', key: 'untung', width: 16 }
    ]

    sheet.getRow(1).font = { bold: true }
    days.forEach((day) => sheet.addRow(day))

    sheet.addRow({})
    const totalRow = sheet.addRow({
        date: 'TOTAL',
        penjualan: summary.totalPenjualan,
        modal: summary.totalModal,
        operasional: summary.totalOperasional,
        untung: summary.untung
    })
    totalRow.font = { bold: true }

    ;['penjualan', 'modal', 'operasional', 'untung'].forEach((key) => {
        sheet.getColumn(key).numFmt = '"Rp"#,##0'
    })

    return await workbook.xlsx.writeBuffer()
}

// Membuat file PDF laporan bulanan
const createPdf = (month, summary, days) => {
    return new Promise((resolve) => {
        const doc = new PDFDocument({ margin: 40, size: 'A4' })
        const chunks = []

        doc.on('data', (chunk) => chunks.push(chunk))
        doc.on('end', () => resolve(Buffer.concat(chunks)))

        doc.fontSize(18).text(`Laporan Kedai Bulan ${month}`, { align: 'center' })
        doc.moveDown()

        doc.fontSize(11)
        doc.text(`Total penjualan   : ${formatRupiah(summary.totalPenjualan)}`)
        doc.text(`Total modal       : ${formatRupiah(summary.totalModal)}`)
        doc.text(`Total operasional : ${formatRupiah(summary.totalOperasional)}`)
        doc.font('Helvetica-Bold').text(`Untung (perkiraan): ${formatRupiah(summary.untung)}`).font('Helvetica')
        doc.moveDown()

        const columns = [40, 130, 240, 350, 460]
        const headers = ['Tanggal', 'Penjualan', 'Modal', 'Operasional', 'Untung']

        doc.font('Helvetica-Bold')
        headers.forEach((header, idx) => doc.text(header, columns[idx], doc.y, { continued: false, lineBreak: false }))
        doc.font('Helvetica').moveDown()

        days
            .filter((day) => day.penjualan || day.modal || day.operasional)
            .forEach((day) => {
                const y = doc.y
                const values = [day.date, formatRupiah(day.penjualan), formatRupiah(day.modal), formatRupiah(day.operasional), formatRupiah(day.untung)]

                values.forEach((value, idx) => doc.text(value, columns[idx], y, { lineBreak: false }))
                doc.moveDown()
            })

        doc.end()
    })
}

module.exports = { getSummary, getDailyReport, createExcel, createPdf }
