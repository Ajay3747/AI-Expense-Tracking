# AI Expense Tracker (Ollama + Local MongoDB)

## Requirements
- Node.js 18+ (uses built-in fetch)
- MongoDB Community Server running locally
- Ollama installed and running

## 1. Install Ollama model
```bash
ollama pull llama3.2:3b
ollama serve
```
If Ollama already starts automatically, do not run a second `ollama serve` process.

## 2. Start MongoDB
Start the MongoDB service using Windows Services (MongoDB Server) or your operating system's service manager. Default connection: `mongodb://127.0.0.1:27017`.

## 3. Start API
```bash
cd backend
npm install
```
Copy `.env.example` to `.env`, then run:
```bash
npm run dev
```
API base URL: `http://localhost:5000`

## Postman requests
Use `Content-Type: application/json` for JSON bodies. Demo user ID: `USER001`.

### Health
GET `http://localhost:5000/`

### Parse only (does not save)
POST `http://localhost:5000/expenses/parse`
```json
{"user_id":"USER001","sentence":"I spent 250 rupees on lunch today"}
```
Expected response shape:
```json
{"message":"Expense parsed successfully. Review and confirm before saving.","parsed":{"amount":250,"category":"Food","date":"YYYY-MM-DD","description":"Lunch"},"saved":false}
```
The date is computed by Ollama using the current India date; it will vary by test day.

### Create (call only after user confirms)
POST `http://localhost:5000/expenses`
```json
{"user_id":"USER001","amount":250,"category":"Food","description":"Lunch","date":"2026-12-29"}
```
Copy the `_id` from this response for the following requests.

### List
GET `http://localhost:5000/expenses?user_id=USER001`
Optional filters: `&category=Food&from=2026-12-01&to=2026-12-31`.

### Get one
GET `http://localhost:5000/expenses/EXPENSE_ID?user_id=USER001`

### Update
PUT `http://localhost:5000/expenses/EXPENSE_ID`
```json
{"user_id":"USER001","amount":300,"category":"Food","description":"Lunch and snacks","date":"2026-12-29"}
```

### Monthly summary (calculated by MongoDB aggregation, not AI)
GET `http://localhost:5000/expenses/summary?user_id=USER001&month=12&year=2026`

### Delete
DELETE `http://localhost:5000/expenses/EXPENSE_ID`
```json
{"user_id":"USER001"}
```

## Notes
- Fixed categories: Food, Travel, Study, Shopping, Other.
- `/expenses/parse` only returns a preview. It never writes to MongoDB.
- `/expenses` POST is the explicit confirmation/save step.
- This starter uses a demo `user_id` field, not authentication. Add login/JWT and derive user_id from the verified token before deploying for real users.

## Frontend

The React + Vite frontend is in `frontend/`.

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to the Express API at `http://localhost:5000`. Copy `.env.example` to `.env` if you want to override `VITE_API_URL`.
