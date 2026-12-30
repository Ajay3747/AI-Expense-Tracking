require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const expenseRoutes = require('./routes/expenseRoutes');

const app = express();
app.use(cors());
app.use(express.json({
  limit: '1mb',
  type: (req) => {
    if (req.method === 'GET' || req.method === 'HEAD') return false;
    return req.headers['content-type']?.includes('application/json');
  }
}));
app.get('/', (req, res) => res.json({ message: 'AI Expense Tracker API is running', ai: 'Ollama local', database: 'MongoDB local' }));
app.use('/expenses', expenseRoutes);
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

const PORT = Number(process.env.PORT) || 5000;
async function start() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ai_expense_tracker');
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
}
start();
