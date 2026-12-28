process.env.NODE_ENV = 'test'

jest.mock('../services/telegramService', () => ({ sendMessage: jest.fn(), sendDocument: jest.fn() }))

const { sequelize, Transaction, User } = require('../models')
const telegramService = require('../services/telegramService')
const { sendReminder, sendWeeklyReport, sendMonthlyReport } = require('../services/reminderService')
const { hash } = require('../helpers/bcrypt')
const { getToday } = require('../helpers/date')

beforeAll(async () => {
    for (const table of ['MessageLogs', 'TransactionItems', 'Transactions', 'Users']) {
        await sequelize.queryInterface.bulkDelete(table, null, {
            truncate: true,
            cascade: true,
            restartIdentity: true
        })
    }

    const now = new Date()
    const users = require('../data/users.json').map((el) => ({ ...el, password: hash(el.password), createdAt: now, updatedAt: now }))

    await sequelize.queryInterface.bulkInsert('Users', users, {})
})

beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
    console.log.mockRestore()
})

afterAll(async () => {
    await sequelize.close()
})

describe('sendReminder', () => {
    test('belum ada penjualan hari ini → kirim ke Owner yang terhubung Telegram', async () => {
        await User.update({ telegramId: '555001' }, { where: { id: 2 } })
        await User.update({ telegramId: '555000' }, { where: { id: 1 } })

        const sentCount = await sendReminder()

        expect(sentCount).toBe(1)
        expect(telegramService.sendMessage).toHaveBeenCalledTimes(1)
        expect(telegramService.sendMessage).toHaveBeenCalledWith('555001', expect.stringContaining('Pengingat'))

        await User.update({ telegramId: null }, { where: {} })
    })

    test('Owner belum terhubung Telegram → dilewati', async () => {
        const sentCount = await sendReminder()

        expect(sentCount).toBe(0)
        expect(telegramService.sendMessage).not.toHaveBeenCalled()
    })

    test('gagal kirim tidak membuat error', async () => {
        await User.update({ telegramId: '555001' }, { where: { id: 2 } })
        telegramService.sendMessage.mockRejectedValueOnce(new Error('Bot was blocked'))

        const sentCount = await sendReminder()

        expect(sentCount).toBe(0)

        await User.update({ telegramId: null }, { where: { id: 2 } })
    })

    test('sudah ada penjualan hari ini → tidak dikirim', async () => {
        await User.update({ telegramId: '555001' }, { where: { id: 2 } })
        await Transaction.create({ date: getToday(), type: 'penjualan', total: 500000, source: 'web', userId: 2 })

        const sentCount = await sendReminder()

        expect(sentCount).toBe(0)
        expect(telegramService.sendMessage).not.toHaveBeenCalled()

        await User.update({ telegramId: null }, { where: { id: 2 } })
    })
})

describe('laporan otomatis', () => {
    beforeAll(async () => {
        await Transaction.destroy({ where: {} })
        await User.update({ telegramId: '555001' }, { where: { id: 2 } })

        await Transaction.bulkCreate([
            { date: '2026-11-03', type: 'penjualan', total: 900000, source: 'web', userId: 2 },
            { date: '2026-11-10', type: 'modal', total: 400000, source: 'web', userId: 2 },
            { date: '2026-12-07', type: 'penjualan', total: 700000, source: 'telegram', userId: 2 },
            { date: '2026-12-10', type: 'penjualan', total: 1000000, source: 'telegram', userId: 2 },
            { date: '2026-12-11', type: 'modal', total: 300000, source: 'telegram', userId: 2 },
            { date: '2026-12-06', type: 'penjualan', total: 5000000, source: 'web', userId: 2 }
        ])
    })

    afterAll(async () => {
        await User.update({ telegramId: null }, { where: { id: 2 } })
    })

    test('mingguan: 7 hari terakhir, hanya ke user yang terhubung Telegram', async () => {
        const sentCount = await sendWeeklyReport('2026-12-13')

        expect(sentCount).toBe(1)
        expect(telegramService.sendDocument).not.toHaveBeenCalled()
        const text = telegramService.sendMessage.mock.calls[0][1]
        expect(telegramService.sendMessage.mock.calls[0][0]).toBe('555001')
        expect(text).toContain('Laporan minggu ini')
        expect(text).toContain('Penjualan: Rp1.700.000')
        expect(text).toContain('Modal: Rp300.000')
        expect(text).toContain('Untung: Rp1.400.000')
        expect(text).toContain('Jualan paling ramai: Kamis, 10 Des')
    })

    test('mingguan yang melewati pergantian bulan → hari paling ramai tetap benar', async () => {
        await Transaction.bulkCreate([
            { date: '2026-12-30', type: 'penjualan', total: 1200000, source: 'web', userId: 2 },
            { date: '2027-01-02', type: 'penjualan', total: 800000, source: 'web', userId: 2 }
        ])

        await sendWeeklyReport('2027-01-03')

        const text = telegramService.sendMessage.mock.calls[0][1]
        expect(text).toContain('Penjualan: Rp2.000.000')
        expect(text).toContain('Jualan paling ramai: Rabu, 30 Des (Rp1.200.000)')

        await Transaction.destroy({ where: { date: ['2026-12-30', '2027-01-02'] } })
    })

    test('mingguan rugi → tanda minus di depan Rp', async () => {
        await Transaction.create({ date: '2026-10-07', type: 'modal', total: 50000, source: 'web', userId: 2 })

        await sendWeeklyReport('2026-10-11')

        expect(telegramService.sendMessage.mock.calls[0][1]).toContain('Rugi: -Rp50.000')

        await Transaction.destroy({ where: { date: '2026-10-07' } })
    })

    test('bulanan: rekap bulan lalu', async () => {
        const sentCount = await sendMonthlyReport('2026-12-01')

        expect(sentCount).toBe(1)
        const text = telegramService.sendMessage.mock.calls[0][1]
        expect(text).toContain('Laporan bulan November 2026')
        expect(text).toContain('Penjualan: Rp900.000')
        expect(text).toContain('Untung: Rp500.000')

        const [chatId, buffer, fileName] = telegramService.sendDocument.mock.calls[0]
        expect(chatId).toBe('555001')
        expect(fileName).toBe('laporan-2026-11.pdf')
        expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
    })

    test('bulanan di bulan Januari → rekap Desember tahun lalu', async () => {
        await sendMonthlyReport('2027-01-01')

        expect(telegramService.sendMessage.mock.calls[0][1]).toContain('Laporan bulan Desember 2026')
    })

    test('tidak ada catatan sama sekali → tidak dikirim', async () => {
        const sentCount = await sendWeeklyReport('2026-10-31')

        expect(sentCount).toBe(0)
        expect(telegramService.sendMessage).not.toHaveBeenCalled()
    })

    test('gagal kirim tidak membuat error', async () => {
        telegramService.sendMessage.mockRejectedValueOnce(new Error('bot was blocked'))

        const sentCount = await sendWeeklyReport('2026-12-13')

        expect(sentCount).toBe(0)
    })
})
