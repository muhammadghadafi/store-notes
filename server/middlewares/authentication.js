const { verifyToken } = require('../helpers/jwt')
const { User } = require('../models')

const authentication = async (req, res, next) => {
    try {
        const { authorization } = req.headers

        if (!authorization || !authorization.startsWith('Bearer ')) {
            throw { name: 'Unauthorized' }
        }

        const access_token = authorization.split(' ')[1]

        if (!access_token) {
            throw { name: 'Unauthorized' }
        }

        const payload = verifyToken(access_token)
        const user = await User.findByPk(payload.id)

        if (!user) {
            throw { name: 'Unauthorized' }
        }

        req.loginInfo = {
            userId: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        }

        next()
    } catch (err) {
        next(err)
    }
}

module.exports = authentication
