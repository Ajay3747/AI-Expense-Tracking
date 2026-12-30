const express = require('express');
const router = express.Router();
const controller = require('../controllers/expenseController');

router.post('/parse', controller.parseExpense);
router.get('/summary', controller.getSummary);
router.post('/', controller.createExpense);
router.get('/', controller.getExpenses);
router.get('/:id', controller.getExpenseById);
router.put('/:id', controller.updateExpense);
router.delete('/:id', controller.deleteExpense);

module.exports = router;
