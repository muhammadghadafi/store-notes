const express = require('express')
const router = express.Router()

const TransactionController = require('../controllers/transactionController')

router.get('/', TransactionController.readTransaction)
router.post('/', TransactionController.createTransaction)
router.get('/:id', TransactionController.readTransactionById)
router.put('/:id', TransactionController.updateTransaction)
router.delete('/:id', TransactionController.deleteTransaction)

module.exports = router
