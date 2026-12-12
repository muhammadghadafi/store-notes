const errorHandler = (err, req, res, next) => {
    let status = 500
    let response = {
        message: 'Internal Server Error'
    }

    if (
        err.name === 'SequelizeValidationError' ||
        err.name === 'SequelizeUniqueConstraintError'
    ) {
        status = 400
        response = {
            message: 'Validation error',
            errors: err.errors.map((error) => ({
                field: error.path,
                message: error.message
            }))
        }
    }

    if (
        err.name === 'SequelizeDatabaseError' ||
        err.name === 'SequelizeForeignKeyConstraintError'
    ) {
        status = 400
        response = {
            message: 'Invalid input'
        }
    }

    // Body JSON rusak (misalnya kurang tanda kutip atau kurung)
    if (err.type === 'entity.parse.failed') {
        status = 400
        response = {
            message: 'Invalid JSON format'
        }
    }

    if (err.name === 'BadRequest') {
        status = 400
        response = {
            message: err.message || 'Invalid input'
        }
    }

    if (err.name === 'LoginError') {
        status = 401
        response = {
            message: 'Invalid email or password'
        }
    }

    if (
        err.name === 'Unauthorized' ||
        err.name === 'JsonWebTokenError' ||
        err.name === 'TokenExpiredError' ||
        err.name === 'NotBeforeError'
    ) {
        status = 401
        response = {
            message: 'Please login first'
        }
    }

    if (err.name === 'DemoLocked') {
        status = 403
        response = {
            message: 'This feature is disabled in demo mode'
        }
    }

    if (err.name === 'Forbidden') {
        status = 403
        response = {
            message: 'You dont have any access'
        }
    }

    if (err.name === 'NotFound') {
        status = 404
        response = {
            message: 'Data not found'
        }
    }

    if (status === 500) {
        console.log(err)
    }

    res.status(status).json(response)
}

module.exports = errorHandler
