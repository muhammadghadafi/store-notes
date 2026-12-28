const { Transaction, TransactionItem, User, sequelize } = require('../models')
const { getPagination } = require('../helpers/pagination')
const { getToday, isValidDate } = require('../helpers/date')

const transactionInclude = [
    {
        model: TransactionItem,
        attributes: ['id', 'name', 'quantity', 'unit', 'price']
    },
    {
        model: User,
        attributes: ['id', 'name']
    }
]

// Merapikan daftar barang dari body, dan menghitung total dari harga barang
const getItemsAndTotal = (type, items) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw { name: "BadRequest", message: 'Items must be a non-empty list' }
    }

    if (type === 'penjualan') {
        throw { name: "BadRequest", message: 'Penjualan does not use items' }
    }

    const transactionItems = items.map((item) => {
        if (!item || typeof item !== 'object') {
            throw { name: "BadRequest", message: 'Each item must have name and price' }
        }

        const { name, quantity, unit, price } = item
        return { name, quantity, unit, price }
    })
    const total = transactionItems.reduce((sum, item) => sum + Number(item.price), 0)

    return { transactionItems, total }
}

class TransactionController {
    static async readTransaction(req, res, next) {
        try {
            const { where, limit, offset, currentPage } = getPagination(req.query)

            const { count, rows: transactions } = await Transaction.findAndCountAll({
                where,
                attributes: {
                    exclude: ['createdAt', 'updatedAt']
                },
                include: transactionInclude,
                order: [['date', 'DESC'], ['id', 'DESC']],
                limit,
                offset,
                distinct: true
            })

            res.status(200).json({
                message: 'Success read transactions',
                totalTransactions: count,
                totalPages: Math.ceil(count / limit),
                currentPage,
                transactions
            })
        } catch (err) {
            next(err)
        }
    }

    static async readTransactionById(req, res, next) {
        try {
            const { id } = req.params

            const transaction = await Transaction.findByPk(id, {
                attributes: {
                    exclude: ['createdAt', 'updatedAt']
                },
                include: transactionInclude
            })

            if (!transaction) {
                throw { name: "NotFound" }
            }

            res.status(200).json({
                message: `Success read transaction with id ${id}`,
                transaction
            })
        } catch (err) {
            next(err)
        }
    }

    static async createTransaction(req, res, next) {
        try {
            const { userId } = req.loginInfo
            const { date, type, total, note, items } = req.body || {}

            if (date !== undefined && !isValidDate(date)) {
                throw { name: "BadRequest", message: 'Date format must be YYYY-MM-DD' }
            }

            let finalTotal = total
            let transactionItems = []

            if (items !== undefined) {
                const result = getItemsAndTotal(type, items)
                transactionItems = result.transactionItems
                finalTotal = result.total
            }

            const newTransaction = await sequelize.transaction(async (t) => {
                return await Transaction.create({
                    date: date || getToday(),
                    type,
                    total: finalTotal,
                    note,
                    source: 'web',
                    userId,
                    TransactionItems: transactionItems
                }, {
                    include: TransactionItem,
                    transaction: t
                })
            })

            const transaction = await Transaction.findByPk(newTransaction.id, {
                attributes: {
                    exclude: ['createdAt', 'updatedAt']
                },
                include: transactionInclude
            })

            res.status(201).json({
                message: 'Success create new transaction',
                transaction
            })
        } catch (err) {
            next(err)
        }
    }

    static async updateTransaction(req, res, next) {
        try {
            const { id } = req.params
            const transaction = await Transaction.findByPk(id)

            if (!transaction) {
                throw { name: "NotFound" }
            }

            const { date, type, total, note, items } = req.body || {}

            if (date !== undefined && !isValidDate(date)) {
                throw { name: "BadRequest", message: 'Date format must be YYYY-MM-DD' }
            }
            const finalType = type || transaction.type

            // Total transaksi yang punya barang selalu dihitung dari harga barangnya, tidak bisa diganti sendiri
            if (total !== undefined && Number(total) !== transaction.total && items === undefined && finalType !== 'penjualan') {
                const itemCount = await TransactionItem.count({ where: { transactionId: id } })

                if (itemCount > 0) {
                    throw { name: "BadRequest", message: 'Total is calculated from items, please send items' }
                }
            }

            let finalTotal = total
            let transactionItems = null

            if (items !== undefined) {
                const result = getItemsAndTotal(finalType, items)
                transactionItems = result.transactionItems
                finalTotal = result.total
            }

            await sequelize.transaction(async (t) => {
                await transaction.update({
                    date,
                    type,
                    total: finalTotal,
                    note
                }, { transaction: t })

                if (finalType === 'penjualan') {
                    await TransactionItem.destroy({ where: { transactionId: id }, transaction: t })
                }

                if (transactionItems) {
                    await TransactionItem.destroy({ where: { transactionId: id }, transaction: t })

                    // Satu per satu (bukan bulkCreate) supaya error validasinya sama seperti saat membuat transaksi
                    for (const item of transactionItems) {
                        await TransactionItem.create({ ...item, transactionId: id }, { transaction: t })
                    }
                }
            })

            const updatedTransaction = await Transaction.findByPk(id, {
                attributes: {
                    exclude: ['createdAt', 'updatedAt']
                },
                include: transactionInclude
            })

            res.status(200).json({
                message: `Success edit transaction with id ${id}`,
                transaction: updatedTransaction
            })
        } catch (err) {
            next(err)
        }
    }

    static async deleteTransaction(req, res, next) {
        try {
            const { id } = req.params
            const transaction = await Transaction.findByPk(id)

            if (!transaction) {
                throw { name: "NotFound" }
            }

            await transaction.destroy()

            res.status(200).json({
                message: `Success delete transaction with id ${id}`
            })
        } catch (err) {
            next(err)
        }
    }
}

module.exports = TransactionController
