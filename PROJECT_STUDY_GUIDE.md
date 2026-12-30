# AI Expense Tracker - Simple Study Guide

## What this project does

This is a full-stack expense tracker:

- React + Vite frontend: user interface on port 5173
- Express backend: API on port 5000
- MongoDB: stores expenses
- Ollama: converts natural-language sentences into expense JSON
- Postman: tests the API

## Project folders

```text
backend/   Express API, MongoDB model, controllers, routes
frontend/  React user interface
postman/   Postman collection
README.md  Setup instructions
```

## Main request flow

```text
React frontend
    -> HTTP request
Express backend
    -> validation/controller
MongoDB
    -> store/read/update/delete
Express response JSON
    -> React displays the result
```

## AI expense flow

```text
User types: "I spent 250 rupees on lunch today"
    -> POST /expenses/parse
Backend sends prompt to Ollama
    -> Ollama returns JSON
Backend validates the JSON
    -> frontend displays preview
User clicks Confirm & save
    -> POST /expenses
MongoDB stores the expense
```

`/expenses/parse` only previews. It does not save.

## Important backend files

### backend/server.js

The backend entry point. It:

- Creates Express
- Enables CORS
- Reads JSON request bodies
- Connects to MongoDB
- Starts port 5000
- Mounts `/expenses` routes

### backend/routes/expenseRoutes.js

Connects URLs and HTTP methods to controller functions.

```text
POST   /expenses/parse
POST   /expenses
GET    /expenses
GET    /expenses/:id
PUT    /expenses/:id
DELETE /expenses/:id
GET    /expenses/summary
```

### backend/controllers/expenseController.js

Contains the main backend logic:

- `parseExpense()` - Ollama parsing
- `createExpense()` - save expense
- `getExpenses()` - list/filter expenses
- `getExpenseById()` - get one expense
- `updateExpense()` - update expense
- `deleteExpense()` - delete expense
- `getSummary()` - monthly MongoDB aggregation

Study `req.body`, `req.query`, `req.params`, `res.json()`, `async`, `await`, `try`, and `catch`.

### backend/models/Expense.js

Defines the MongoDB expense schema:

```text
user_id
amount
category
description
date
createdAt
updatedAt
```

Allowed categories:

```text
Food
Travel
Study
Shopping
Other
```

## Important frontend files

### frontend/src/App.jsx

Main React component. It contains:

- API request helper
- AI parse form
- Manual expense form
- Expense list
- Edit modal
- Filters
- Dashboard totals
- 5-second refresh for Postman changes

Study:

- `useState()` - changing values
- `useEffect()` - run code when page/state changes
- `useMemo()` - calculated values
- `fetch()` - send HTTP requests
- `onSubmit`, `onChange`, `onClick`

### frontend/src/styles.css

Visual design and responsive mobile layout.

### frontend/vite.config.js

Runs Vite on port 5173 and proxies `/api` to port 5000.

## API examples

### Parse preview

```text
POST http://localhost:5000/expenses/parse
```

```json
{
  "user_id": "USER001",
  "sentence": "I spent 250 rupees on lunch today"
}
```

### Save expense

```text
POST http://localhost:5000/expenses
```

```json
{
  "user_id": "USER001",
  "amount": 250,
  "category": "Food",
  "description": "Lunch",
  "date": "2026-12-30"
}
```

### List expenses

```text
GET http://localhost:5000/expenses?user_id=USER001
```

Optional filters:

```text
&category=Food
&from=2026-12-01
&to=2026-12-31
```

### Update

```text
PUT http://localhost:5000/expenses/EXPENSE_ID
```

Send all valid expense fields in the JSON body.

### Delete

```text
DELETE http://localhost:5000/expenses/EXPENSE_ID
```

```json
{
  "user_id": "USER001"
}
```

### Monthly summary

```text
GET http://localhost:5000/expenses/summary?user_id=USER001&month=12&year=2026
```

## Postman and frontend sharing

Postman and the frontend use the same Express API and MongoDB database.

For them to see the same expenses:

```text
Postman user_id = USER001
Frontend Demo user = USER001
```

The frontend refreshes every 5 seconds, when the tab gains focus, and after frontend actions.

Postman create/update/delete changes appear in frontend within 5 seconds.

## Run project

### Backend

```powershell
cd C:\Users\ajayk\Downloads\ai-expense-tracker-ollama-local-mongodb\ai-expense-tracker\backend
npm install
npm run dev
```

### Frontend

```powershell
cd C:\Users\ajayk\Downloads\ai-expense-tracker-ollama-local-mongodb\ai-expense-tracker\frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

MongoDB must be running. Ollama must be running for AI parsing.

## Debugging basics

1. Check backend terminal errors.
2. Check browser console.
3. Check URL and HTTP method.
4. Check JSON body syntax.
5. Check `user_id` matches.
6. Check MongoDB is running.
7. Check port 5000 backend process.
8. Check port 5173 frontend process.
9. Test the request in Postman.

Status codes:

- `200` success
- `201` created
- `400` invalid request
- `404` route/expense not found
- `422` AI response invalid
- `500` backend error
- `502` Ollama/API error

## Concepts to study

- JavaScript objects and arrays
- Arrow functions
- `async` / `await`
- Promises
- HTTP methods
- REST APIs
- JSON
- Express routing and middleware
- Mongoose schemas
- MongoDB queries and aggregation
- React state and effects
- React forms
- `fetch()`
- CORS
- Environment variables

## Current security limitation

The project uses demo `user_id`, not login authentication.

For production, add:

- Registration/login
- Password hashing
- JWT or sessions
- Verified user ID from authentication token
- Authorization checks
- HTTPS
