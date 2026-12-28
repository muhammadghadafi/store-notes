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

// Format harus YYYY-MM-DD dan tanggalnya benar-benar ada di kalender (2026-02-31 ditolak)
const isValidDate = (date) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false
    }

    // JavaScript menggeser 2026-02-31 jadi 2026-03-03, jadi hasilnya dibandingkan lagi dengan aslinya
    const result = new Date(`${date}T00:00:00Z`)

    return !isNaN(result.getTime()) && result.toISOString().slice(0, 10) === date
}

module.exports = { getToday, getMonthRange, isValidDate }
