// Contoh: 850000 -> "Rp850.000", -50000 -> "-Rp50.000"
export function formatRupiah(number) {
    const value = Number(number) || 0;
    const formatted = "Rp" + Math.abs(value).toLocaleString("id-ID");

    return value < 0 ? "-" + formatted : formatted;
}
