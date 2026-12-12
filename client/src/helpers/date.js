// Tanggal hari ini (WIB) dengan format YYYY-MM-DD
export function getToday() {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

// Bulan ini (WIB) dengan format YYYY-MM
export function getThisMonth() {
    return getToday().slice(0, 7);
}

// Contoh: "2026-12-09" -> "Rab, 9 Des 2026"
export function formatDate(date, options = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", options);
}
