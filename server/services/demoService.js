const { User, Transaction, TransactionItem, MessageLog, sequelize } = require('../models')
const { getToday } = require('../helpers/date')

const demoDays = 30

// Barang kulakan contoh: [nama, satuan, harga per satuan]
const stockItems = [
    ['Beras 5 kg', 'karung', 65000],
    ['Minyak goreng 2 L', 'pouch', 36000],
    ['Gula pasir 1 kg', 'bungkus', 17500],
    ['Telur ayam', 'kg', 28000],
    ['Mie instan', 'dus', 115000],
    ['Kopi sachet', 'renceng', 12000],
    ['Air mineral galon', 'galon', 22000],
    ['Sabun cuci', 'pak', 24000],
    ['Kecap manis', 'botol', 15000],
    ['Teh celup', 'kotak', 9000]
]

const salesNotes = ['Uang masuk hari ini', 'Jualan hari ini', 'Total jualan']

// Angka acak antara min-max, dibulatkan ke kelipatan step
const randomAmount = (min, max, step) => {
    return Math.round((min + Math.random() * (max - min)) / step) * step
}

const randomPick = (list) => list[Math.floor(Math.random() * list.length)]

// Geser tanggal YYYY-MM-DD sebanyak n hari
const addDays = (date, days) => {
    const result = new Date(`${date}T00:00:00Z`)
    result.setUTCDate(result.getUTCDate() + days)
    return result.toISOString().slice(0, 10)
}

// Susun contoh transaksi 30 hari terakhir (sampai hari ini), dicatat oleh Owner demo (id 2) dan Admin demo (id 1)
const createDemoTransactions = (today = getToday()) => {
    const transactions = []

    for (let i = demoDays - 1; i >= 0; i--) {
        const date = addDays(today, -i)
        const dayOfMonth = Number(date.slice(8, 10))
        const source = Math.random() < 0.6 ? 'telegram' : 'web'

        // Jualan setiap hari, lebih ramai di akhir pekan
        const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay()
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6

        transactions.push({
            date,
            type: 'penjualan',
            total: isWeekend ? randomAmount(1000000, 1500000, 5000) : randomAmount(600000, 1100000, 5000),
            note: randomPick(salesNotes),
            source,
            userId: 2,
            TransactionItems: []
        })

        // Kulakan setiap 3 hari, 2-4 macam barang
        if (i % 3 === 0) {
            const shuffled = [...stockItems].sort(() => Math.random() - 0.5)
            const items = shuffled.slice(0, 2 + Math.floor(Math.random() * 3)).map(([name, unit, price]) => {
                const quantity = 1 + Math.floor(Math.random() * 5)
                return { name, quantity, unit, price: price * quantity }
            })

            transactions.push({
                date,
                type: 'modal',
                total: items.reduce((sum, item) => sum + item.price, 0),
                note: 'Belanja stok',
                source,
                userId: 2,
                TransactionItems: items
            })
        }

        // Biaya operasional: plastik tiap minggu, listrik sebulan sekali
        if (i % 7 === 2) {
            transactions.push({
                date,
                type: 'operasional',
                total: 35000,
                note: 'Beli kantong plastik',
                source: 'web',
                userId: 1,
                TransactionItems: [{ name: 'Kantong plastik', quantity: 2, unit: 'pak', price: 35000 }]
            })
        }

        if (dayOfMonth === 5) {
            transactions.push({
                date,
                type: 'operasional',
                total: 250000,
                note: 'Bayar listrik',
                source: 'telegram',
                userId: 2,
                TransactionItems: [{ name: 'Token listrik', quantity: null, unit: null, price: 250000 }]
            })
        }
    }

    return transactions
}

// Contoh log chat bot supaya halaman Log Chat (Admin) tidak kosong
const demoMessageLogs = [
    { message: '[Telegram] jualan hari ini 850rb', status: 'success', reply: '✅ Tercatat *Penjualan* Rp850.000' },
    { message: '[Telegram] beli beras 2 karung 130rb, minyak 2 pouch 72rb', status: 'success', reply: '✅ Tercatat *Modal* Rp202.000\n• beras 2 karung: Rp130.000\n• minyak 2 pouch: Rp72.000' },
    { message: '[Telegram] laporan', status: 'success', reply: '📊 *Laporan hari ini*' },
    { message: '[Telegram] jualan banyak', status: 'failed', reply: 'Maaf, catatannya belum kebaca dengan jelas 🙏' }
]

// Kosongkan semua data lalu isi ulang akun demo + contoh transaksi (dipanggil cron setiap malam)
// Mengembalikan jumlah transaksi contoh yang dibuat
const resetDemoData = async () => {
    const transactions = createDemoTransactions()

    await sequelize.transaction(async (t) => {
        await sequelize.query('TRUNCATE "MessageLogs", "TransactionItems", "Transactions", "Users" RESTART IDENTITY CASCADE', { transaction: t })

        // Password di-hash oleh hook beforeCreate, id jadi 1 (Admin) dan 2 (Owner)
        const users = require('../data/users.json')

        for (const { name, email, password, phoneNumber, role } of users) {
            await User.create({ name, email, password, phoneNumber, role }, { transaction: t })
        }

        // Barang disimpan sekaligus dengan bulkCreate (bukan include) supaya query di satu transaksi berjalan berurutan
        for (const { TransactionItems: items, ...data } of transactions) {
            const transaction = await Transaction.create(data, { transaction: t })

            if (items.length > 0) {
                await TransactionItem.bulkCreate(
                    items.map((item) => ({ ...item, transactionId: transaction.id })),
                    { transaction: t }
                )
            }
        }

        await MessageLog.bulkCreate(
            demoMessageLogs.map((log) => ({ ...log, phoneNumber: users[1].phoneNumber, userId: 2 })),
            { transaction: t }
        )
    })

    return transactions.length
}

module.exports = { resetDemoData, createDemoTransactions }
