const { Op } = require('sequelize')
const { Transaction, TransactionItem, User, sequelize } = require('../models')
const { parseMessage, parseVoiceNote, answerQuestion } = require('./aiService')
const { downloadFile } = require('./telegramService')
const { getSummary, getDailyReport, createPdf } = require('./reportService')
const { getToday, getMonthRange, isValidDate } = require('../helpers/date')
const { formatRupiah } = require('../helpers/rupiah')

const typeLabels = {
    penjualan: 'Penjualan',
    modal: 'Modal',
    operasional: 'Operasional'
}

const cancelLimit = 10 * 60 * 1000

// Angka terbesar yang bisa disimpan di kolom total dan price (INTEGER)
const maxTotal = 2147483647

const helpText = `Cara pakai bot catatan kedai:
• Jualan: _jualan hari ini 850rb_
• Belanja modal: _beli beras 2 karung 600rb, minyak 1 dus 180rb_
• Biaya lain: _bayar listrik 200rb_
• Lihat untung: _laporan_
• Laporan bulan ini dalam file PDF: _laporan pdf_
• Salah catat: _batal_ (maksimal 10 menit)`

// Ubah catatan transaksi jadi teks ringkas untuk dibaca Gemini, satu baris satu catatan
// Contoh: 2026-12-11 jam 22.10 | Modal Rp50.000 | kecap 10 botol Rp50.000 | catatan: kulakan kecap | oleh Ibu Kedai lewat telegram
const formatTransactions = (transactions) => {
    return transactions.map((transaction) => {
        const time = new Date(transaction.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
        const items = transaction.TransactionItems
            .map((item) => `${item.name}${item.quantity ? ' ' + Number(item.quantity) + (item.unit ? ' ' + item.unit : '') : ''} ${formatRupiah(item.price)}`)
            .join(', ')

        return [
            `${transaction.date} jam ${time}`,
            `${typeLabels[transaction.type]} ${formatRupiah(transaction.total)}`,
            items,
            transaction.note ? `catatan: ${transaction.note}` : '',
            `oleh ${transaction.User?.name || '-'} lewat ${transaction.source}`
        ].filter(Boolean).join(' | ')
    }).join('\n')
}

// Membaca chat ibu, menjalankan perintahnya, lalu menyusun balasan
// Mengembalikan { status, reply } untuk dikirim ke Telegram dan disimpan di MessageLog
// mediaId diisi kalau chat berupa voice note
const handleMessage = async (user, message, mediaId) => {
    const source = 'telegram'
    const today = getToday()

    let result
    let heard = ''

    try {
        if (mediaId) {
            const { buffer, mimeType } = await downloadFile(mediaId)
            result = await parseVoiceNote(buffer, mimeType, today)

            // Tampilkan yang didengar bot, supaya ibu bisa cek kalau salah dengar
            if (result.transcript) {
                heard = `🎤 "${result.transcript}"\n\n`
            }
        } else {
            result = await parseMessage(message, today)
        }
    } catch (err) {
        // Hanya stack yang dicatat, karena error dari Telegram membawa alamat API yang berisi token bot
        console.log(err.stack || err)
        return {
            status: 'failed',
            reply: 'Maaf, bot lagi gangguan. Coba kirim lagi sebentar ya 🙏'
        }
    }

    // Perintah: laporan hari ini dan bulan ini
    if (result.intent === 'laporan') {
        const daily = await getSummary(today, today)
        const { startDate, endDate } = getMonthRange(today.slice(0, 7))
        const monthly = await getSummary(startDate, endDate)

        return {
            status: 'success',
            reply: `${heard}📊 *Laporan hari ini (${today})*
Penjualan: ${formatRupiah(daily.totalPenjualan)}
Modal: ${formatRupiah(daily.totalModal)}
Operasional: ${formatRupiah(daily.totalOperasional)}
*Untung: ${formatRupiah(daily.untung)}*

📅 *Bulan ini*
Penjualan: ${formatRupiah(monthly.totalPenjualan)}
Modal: ${formatRupiah(monthly.totalModal)}
Operasional: ${formatRupiah(monthly.totalOperasional)}
*Untung: ${formatRupiah(monthly.untung)}*`
        }
    }

    // Perintah: laporan bulan ini dalam bentuk file PDF
    // Mengembalikan document { buffer, fileName } untuk dikirim sebagai file
    if (result.intent === 'laporan_pdf') {
        const month = today.slice(0, 7)
        const { startDate, endDate } = getMonthRange(month)
        const summary = await getSummary(startDate, endDate)
        const days = await getDailyReport(startDate, endDate)
        const buffer = await createPdf(month, summary, days)

        return {
            status: 'success',
            reply: `${heard}📄 Laporan bulan ini (${month}). Untung sementara: ${formatRupiah(summary.untung)}`,
            document: { buffer, fileName: `laporan-${month}.pdf` }
        }
    }

    // Perintah: batalkan catatan bot terakhir milik pengirim (maksimal 10 menit)
    if (result.intent === 'batal') {
        const transaction = await Transaction.findOne({
            where: {
                userId: user.id,
                source,
                createdAt: { [Op.gte]: new Date(Date.now() - cancelLimit) }
            },
            order: [['createdAt', 'DESC'], ['id', 'DESC']]
        })

        if (!transaction) {
            return {
                status: 'failed',
                reply: `${heard}Tidak ada catatan dalam 10 menit terakhir yang bisa dibatalkan. Kalau mau ubah catatan lama, lewat web ya.`
            }
        }

        await transaction.destroy()

        return {
            status: 'success',
            reply: `${heard}🗑️ Dibatalkan: ${typeLabels[transaction.type]} ${formatRupiah(transaction.total)} (${transaction.date})`
        }
    }

    // Pertanyaan atau obrolan biasa → dijawab Gemini berdasarkan catatan 31 hari terakhir
    if (result.intent === 'tanya') {
        const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

        try {
            // Ambil 300 catatan terbaru, lalu dibalik supaya urut dari yang paling lama
            const transactions = await Transaction.findAll({
                where: { date: { [Op.gte]: startDate } },
                include: [
                    { model: TransactionItem, attributes: ['name', 'quantity', 'unit', 'price'] },
                    { model: User, attributes: ['name'] }
                ],
                order: [['date', 'DESC'], ['id', 'DESC']],
                limit: 300
            })
            transactions.reverse()

            const answer = await answerQuestion(result.transcript || message, formatTransactions(transactions), today, user.name)

            return { status: 'success', reply: `${heard}${answer}` }
        } catch (err) {
            console.log(err.stack || err)
            return {
                status: 'failed',
                reply: `${heard}Maaf, bot lagi gangguan. Coba tanya lagi sebentar ya 🙏`
            }
        }
    }

    // Satu catatan hanya untuk satu jenis. Kalau uang masuk dan keluar dijumlahkan, untungnya jadi salah
    if (result.intent === 'campur') {
        return {
            status: 'failed',
            reply: `${heard}Maaf, ada uang masuk dan uang keluar di satu chat, jadi belum dicatat 🙏 Kirim satu-satu ya, contoh:\n• _jualan hari ini 850rb_\n• _beli beras 2 karung 600rb_`
        }
    }

    // Selain catat (bantuan / tidak jelas) → kirim cara pakai
    if (result.intent !== 'catat') {
        return {
            status: 'success',
            reply: `${heard}Halo ${user.name} 👋\n\n${helpText}`
        }
    }

    // Perintah: catat transaksi. Hasil AI dicek ulang, jangan langsung dipercaya
    const failedReply = {
        status: 'failed',
        reply: `${heard}Maaf, catatannya belum kebaca dengan jelas 🙏\n\n${helpText}`
    }

    if (!typeLabels[result.type]) {
        return failedReply
    }

    let items = []
    let total = Math.round(Number(result.total))

    if (result.type !== 'penjualan') {
        items = (Array.isArray(result.items) ? result.items : [])
            .filter((item) => item && item.name && Number(item.price) > 0)
            .map((item) => ({
                name: item.name,
                quantity: Number(item.quantity) > 0 ? Number(item.quantity) : null,
                unit: item.unit || null,
                price: Math.round(Number(item.price))
            }))

        // AI tidak memisahkan barang → jadikan satu barang dari total
        if (items.length === 0 && total > 0) {
            items = [{ name: result.note || typeLabels[result.type], quantity: null, unit: null, price: total }]
        }

        total = items.reduce((sum, item) => sum + item.price, 0)
    }

    if (!(total > 0)) {
        return failedReply
    }

    if (total > maxTotal) {
        return {
            status: 'failed',
            reply: `${heard}Maaf, angkanya terlalu besar untuk dicatat 🙏 Coba cek lagi jumlahnya ya.`
        }
    }

    const date = isValidDate(result.date) && result.date <= today ? result.date : today

    await sequelize.transaction(async (t) => {
        await Transaction.create({
            date,
            type: result.type,
            total,
            note: result.note || message,
            source,
            userId: user.id,
            TransactionItems: items
        }, {
            include: TransactionItem,
            transaction: t
        })
    })

    let reply = `${heard}✅ Tercatat *${typeLabels[result.type]}* ${formatRupiah(total)}`

    if (date !== today) {
        reply += ` (tanggal ${date})`
    }

    items.forEach((item) => {
        const quantity = item.quantity ? ` ${item.quantity}${item.unit ? ' ' + item.unit : ''}` : ''
        reply += `\n• ${item.name}${quantity}: ${formatRupiah(item.price)}`
    })

    reply += '\n\nSalah catat? Ketik *batal* (maksimal 10 menit).'

    return { status: 'success', reply }
}

module.exports = { handleMessage }
