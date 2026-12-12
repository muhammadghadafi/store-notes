const { MessageLog, User } = require('../models')

class MessageLogController {
    static async readMessageLog(req, res, next) {
        try {
            const messageLogs = await MessageLog.findAll({
                attributes: {
                    exclude: ['updatedAt']
                },
                include: {
                    model: User,
                    attributes: ['id', 'name']
                },
                order: [['createdAt', 'DESC'], ['id', 'DESC']],
                limit: 50
            })

            res.status(200).json({
                message: 'Success read message logs',
                messageLogs
            })
        } catch (err) {
            next(err)
        }
    }
}

module.exports = MessageLogController
