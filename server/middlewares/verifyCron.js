const crypto = require('crypto')

// Memastikan request jadwal (pengingat, laporan) berasal dari cron-job.org, bukan orang lain
// Header yang dikirim: Authorization: Bearer <CRON_SECRET>
const verifyCron = (req, res, next) => {
    try {
        const { authorization } = req.headers
        const cronSecret = process.env.CRON_SECRET || ''
        const secret = authorization?.startsWith('Bearer ') ? authorization.split(' ')[1] : ''

        const isValid = cronSecret.length > 0 &&
            secret.length === cronSecret.length &&
            crypto.timingSafeEqual(Buffer.from(secret), Buffer.from(cronSecret))

        if (!isValid) {
            throw { name: 'Forbidden' }
        }

        next()
    } catch (err) {
        next(err)
    }
}

module.exports = verifyCron
