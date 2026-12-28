// Contoh: 850000 -> 'Rp850.000', -50000 -> '-Rp50.000'
const formatRupiah = (number) => {
    const value = Number(number)
    const formatted = 'Rp' + Math.abs(value).toLocaleString('id-ID')

    return value < 0 ? '-' + formatted : formatted
}

module.exports = { formatRupiah }
