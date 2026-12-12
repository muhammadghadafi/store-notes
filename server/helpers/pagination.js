const { Op } = require('sequelize')
const { isValidDate } = require('./date')

const getPagination = (query) => {
    const { type, startDate, endDate, page } = query

    const currentPage = page === undefined ? 1 : Number(page)
    const limit = 10
    const offset = (currentPage - 1) * limit

    if (!Number.isInteger(currentPage) || currentPage < 1) {
        throw { name: "BadRequest", message: 'Page must be a positive number' }
    }

    const where = {}

    if (type) {
        if (!['penjualan', 'modal', 'operasional'].includes(type)) {
            throw { name: "BadRequest", message: 'Type must be penjualan, modal, or operasional' }
        }

        where.type = type
    }

    if (startDate || endDate) {
        if ((startDate && !isValidDate(startDate)) || (endDate && !isValidDate(endDate))) {
            throw { name: "BadRequest", message: 'Date format must be YYYY-MM-DD' }
        }

        where.date = {}

        if (startDate) where.date[Op.gte] = startDate
        if (endDate) where.date[Op.lte] = endDate
    }

    return { where, limit, offset, currentPage }
}

module.exports = { getPagination }
