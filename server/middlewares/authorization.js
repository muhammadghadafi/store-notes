// Khusus Admin (kelola user, lihat log chat bot)
const authorization = (req, res, next) => {
    try {
        const { role } = req.loginInfo

        if (role !== 'Admin') {
            throw { name: 'Forbidden' }
        }

        next()
    } catch (err) {
        next(err)
    }
}

module.exports = authorization
