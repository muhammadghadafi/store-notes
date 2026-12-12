// Versi demo untuk portofolio: aktif kalau DEMO_MODE=true (server ibu tidak mengisinya)
const isDemoMode = () => {
    return process.env.DEMO_MODE === 'true'
}

// Batas chat ke bot demo per orang per hari (menjaga kuota Gemini)
const demoDailyLimit = 20

module.exports = { isDemoMode, demoDailyLimit }
