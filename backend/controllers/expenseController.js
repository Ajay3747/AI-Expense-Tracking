
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const { CATEGORIES } = require("../models/Expense");

// Validate YYYY-MM-DD date
function validDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const d = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === value;
}

// Validate expense details
function validateExpense(data) {
  const errors = [];

  if (!data.user_id || typeof data.user_id !== "string") {
    errors.push("user_id is required");
  }

  if (
    typeof data.amount !== "number" ||
    !Number.isFinite(data.amount) ||
    data.amount <= 0
  ) {
    errors.push("amount must be a number greater than 0");
  }

  if (!CATEGORIES.includes(data.category)) {
    errors.push("Invalid category");
  }

  if (
    typeof data.description !== "string" ||
    !data.description.trim()
  ) {
    errors.push("description is required");
  }

  if (!validDateOnly(data.date)) {
    errors.push("Invalid date format");
  }

  return errors;
}

// 1. AI EXPENSE PARSING
// Does NOT save to MongoDB
async function parseExpense(req, res) {
  try {
    const { sentence, user_id } = req.body;

    if (!user_id || !sentence || typeof sentence !== "string") {
      return res.status(400).json({
        message: "user_id and sentence are required"
      });
    }

    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata"
    });

    const prompt = `
You are an expense parsing assistant.

Today's date: ${today}

Extract expense details from this sentence.

Allowed categories:
Food, Travel, Study, Shopping, Other.

Rules:
1. Amount must be a JSON number, NOT a string.
2. Do not put quotation marks around amount.
3. Category must be one of the allowed categories.
4. Use today's date if no date is mentioned.
5. Resolve yesterday and tomorrow using today's date.
6. Description must be short.
7. If amount is missing, return null.

Return only valid JSON:

{
  "amount": 250,
  "category": "Food",
  "date": "${today}",
  "description": "Lunch"
}

User sentence: ${sentence}
`;

    const response = await fetch(
      `${process.env.OLLAMA_URL || "http://127.0.0.1:11434"}/api/chat`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || "llama3.2:3b",
          stream: false,
          format: "json",
          messages: [
            {
              role: "system",
              content: "Return valid JSON only. Never invent an amount."
            },
            {
              role: "user",
              content: prompt
            }
          ],
          options: {
            temperature: 0
          }
        })
      }
    );

    if (!response.ok) {
      const detail = await response.text();

      return res.status(502).json({
        message: "Ollama API error",
        detail
      });
    }

    const result = await response.json();

    let parsed;

    try {
      parsed = JSON.parse(result.message.content);
    } catch (error) {
      return res.status(502).json({
        message: "AI returned invalid JSON"
      });
    }

    // IMPORTANT FIX:
    // Convert string amount into number
    if (
      typeof parsed.amount === "string" &&
      parsed.amount.trim() !== ""
    ) {
      parsed.amount = Number(parsed.amount);
    }

    // Validate AI response
    const errors = [];

    if (
      typeof parsed.amount !== "number" ||
      !Number.isFinite(parsed.amount) ||
      parsed.amount <= 0
    ) {
      errors.push("AI could not identify a valid amount");
    }

    if (!CATEGORIES.includes(parsed.category)) {
      errors.push("AI returned an invalid category");
    }

    if (!validDateOnly(parsed.date)) {
      errors.push("AI returned an invalid date");
    }

    if (
      typeof parsed.description !== "string" ||
      !parsed.description.trim()
    ) {
      errors.push("AI returned an invalid description");
    }

    if (errors.length > 0) {
      return res.status(422).json({
        message: "Please edit the parsed details before saving.",
        errors,
        parsed
      });
    }

    // Return parsed details WITHOUT saving
    return res.status(200).json({
      message: "Expense parsed successfully. Review and confirm before saving.",
      parsed: {
        amount: parsed.amount,
        category: parsed.category,
        date: parsed.date,
        description: parsed.description.trim()
      },
      saved: false
    });

  } catch (error) {
    console.error("Parse Expense Error:", error);

    return res.status(500).json({
      message: "Could not connect to Ollama",
      error: error.message
    });
  }
}


// 2. CREATE EXPENSE
async function createExpense(req, res) {
  try {
    const errors = validateExpense(req.body);

    if (errors.length) {
      return res.status(400).json({
        message: "Validation failed",
        errors
      });
    }

    const expense = await Expense.create({
      ...req.body,
      date: new Date(`${req.body.date}T00:00:00.000Z`)
    });

    return res.status(201).json({
      message: "Expense saved successfully",
      expense
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to save expense",
      error: error.message
    });
  }
}


// 3. GET ALL EXPENSES
async function getExpenses(req, res) {
  try {
    const { user_id, category, from, to } = req.query;

    if (!user_id) {
      return res.status(400).json({
        message: "user_id is required"
      });
    }

    const filter = { user_id };

    if (category) {
      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({
          message: "Invalid category"
        });
      }

      filter.category = category;
    }

    if (from || to) {
      filter.date = {};

      if (from) {
        if (!validDateOnly(from)) {
          return res.status(400).json({
            message: "Invalid from date"
          });
        }

        filter.date.$gte = new Date(`${from}T00:00:00.000Z`);
      }

      if (to) {
        if (!validDateOnly(to)) {
          return res.status(400).json({
            message: "Invalid to date"
          });
        }

        filter.date.$lt = new Date(
          new Date(`${to}T00:00:00.000Z`).getTime() +
          86400000
        );
      }
    }

    const expenses = await Expense.find(filter)
      .sort({ date: -1, createdAt: -1 });

    return res.json({
      count: expenses.length,
      expenses
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch expenses",
      error: error.message
    });
  }
}


// 4. GET ONE EXPENSE
async function getExpenseById(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid expense ID"
      });
    }

    const expense = await Expense.findOne({
      _id: req.params.id,
      user_id: req.query.user_id
    });

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    return res.json({ expense });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch expense",
      error: error.message
    });
  }
}


// 5. UPDATE EXPENSE
async function updateExpense(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid expense ID"
      });
    }

    const {
      user_id,
      amount,
      category,
      description,
      date
    } = req.body;

    const errors = validateExpense({
      user_id,
      amount,
      category,
      description,
      date
    });

    if (errors.length) {
      return res.status(400).json({
        message: "Provide all valid expense fields",
        errors
      });
    }

    const expense = await Expense.findOneAndUpdate(
      {
        _id: req.params.id,
        user_id
      },
      {
        amount,
        category,
        description: description.trim(),
        date: new Date(`${date}T00:00:00.000Z`)
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    return res.json({
      message: "Expense updated successfully",
      expense
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to update expense",
      error: error.message
    });
  }
}


// 6. DELETE EXPENSE
async function deleteExpense(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid expense ID"
      });
    }

    const { user_id } = req.body;

    if (!user_id) {
      return res.status(400).json({
        message: "user_id is required"
      });
    }

    const expense = await Expense.findOneAndDelete({
      _id: req.params.id,
      user_id
    });

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found"
      });
    }

    return res.json({
      message: "Expense deleted successfully",
      expense
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete expense",
      error: error.message
    });
  }
}


// 7. MONTHLY SUMMARY
// Calculations are performed by MongoDB
async function getSummary(req, res) {
  try {
    const { user_id, month, year } = req.query;

    if (!user_id) {
      return res.status(400).json({
        message: "user_id is required"
      });
    }

    const now = new Date();

    const y = year === undefined
      ? now.getFullYear()
      : Number(year);

    const m = month === undefined
      ? now.getMonth() + 1
      : Number(month);

    if (
      !Number.isInteger(y) ||
      y < 2000 ||
      y > 2100 ||
      !Number.isInteger(m) ||
      m < 1 ||
      m > 12
    ) {
      return res.status(400).json({
        message: "Invalid month or year"
      });
    }

    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 1));

    const rows = await Expense.aggregate([
      {
        $match: {
          user_id,
          date: {
            $gte: start,
            $lt: end
          }
        }
      },
      {
        $group: {
          _id: "$category",
          total: { $sum: "$amount" },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { total: -1 }
      }
    ]);

    const category_totals = Object.fromEntries(
      CATEGORIES.map(category => [category, 0])
    );

    let total = 0;
    let expense_count = 0;

    for (const row of rows) {
      category_totals[row._id] = row.total;
      total += row.total;
      expense_count += row.count;
    }

    return res.json({
      user_id,
      month: m,
      year: y,
      total,
      expense_count,
      category_totals
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to calculate summary",
      error: error.message
    });
  }
}


module.exports = {
  parseExpense,
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
  getSummary
};
