// Contoh: 850000 -> 'Rp850.000'
const formatRupiah = (number) => {
    return 'Rp' + Number(number).toLocaleString('id-ID')
}

module.exports = { formatRupiah }
