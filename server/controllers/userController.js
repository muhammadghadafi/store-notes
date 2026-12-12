const { User } = require('../models')
const { compare } = require('../helpers/bcrypt')
const { signToken } = require('../helpers/jwt')
const { isDemoMode } = require('../helpers/demo')

class UserController {
    static async login(req, res, next) {
        try {
            const { email, password } = req.body || {}

            if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
                throw { name: "BadRequest", message: 'Email and password are required' }
            }

            const user = await User.findOne({
                where: { email }
            })

            if (!user || !compare(password, user.password)) {
                throw { name: "LoginError" }
            }

            const access_token = signToken({ id: user.id })

            res.status(200).json({
                access_token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            })
        } catch (err) {
            next(err)
        }
    }

    static async readProfile(req, res, next) {
        try {
            const { userId } = req.loginInfo

            const user = await User.findByPk(userId, {
                attributes: {
                    exclude: ['password', 'createdAt', 'updatedAt']
                }
            })

            res.status(200).json({
                message: 'Success read profile',
                user
            })
        } catch (err) {
            next(err)
        }
    }

    static async addUser(req, res, next) {
        try {
            // Versi demo: pengunjung tidak boleh menambah akun
            if (isDemoMode()) {
                throw { name: 'DemoLocked' }
            }

            const { name, email, password, phoneNumber } = req.body || {}

            const user = await User.create({
                name,
                email,
                password,
                phoneNumber,
                role: 'Owner'
            })

            res.status(201).json({
                message: 'Success add new user',
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    phoneNumber: user.phoneNumber,
                    role: user.role
                }
            })
        } catch (err) {
            next(err)
        }
    }
}

module.exports = UserController
