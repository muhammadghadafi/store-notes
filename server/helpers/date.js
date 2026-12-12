// Tanggal hari ini (WIB) dengan format YYYY-MM-DD
const getToday = () => {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

// Rentang tanggal awal-akhir bulan, contoh '2026-12' -> { startDate: '2026-12-01', endDate: '2026-12-31' }
const getMonthRange = (month) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        throw { name: "BadRequest", message: 'Month format must be YYYY-MM' }
    }

    const [year, monthNumber] = month.split('-').map(Number)
    const lastDay = new Date(year, monthNumber, 0).getDate()

    return {
        startDate: `${month}-01`,
        endDate: `${month}-${String(lastDay).padStart(2, '0')}`
    }
}

const isValidDate = (date) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(new Date(date).getTime())
}

module.exports = { getToday, getMonthRange, isValidDate }
