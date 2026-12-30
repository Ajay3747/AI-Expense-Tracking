const mongoose = require('mongoose');

const CATEGORIES = ['Food', 'Travel', 'Study', 'Shopping', 'Other'];

const expenseSchema = new mongoose.Schema({
  user_id: { type: String, required: true, trim: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  category: { type: String, required: true, enum: CATEGORIES },
  description: { type: String, required: true, trim: true, maxlength: 250 },
  date: { type: Date, required: true }
}, { timestamps: true });

expenseSchema.index({ user_id: 1, date: -1 });
module.exports = mongoose.model('Expense', expenseSchema);
module.exports.CATEGORIES = CATEGORIES;
