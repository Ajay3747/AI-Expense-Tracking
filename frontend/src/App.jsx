import { useEffect, useMemo, useState } from "react";

const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const CATEGORIES = ["Food", "Travel", "Study", "Shopping", "Other"];
const CATEGORY_META = {
  Food: { icon: "F", color: "#f97316" },
  Travel: { icon: "T", color: "#0ea5e9" },
  Study: { icon: "S", color: "#8b5cf6" },
  Shopping: { icon: "P", color: "#ec4899" },
  Other: { icon: "O", color: "#64748b" }
};
const EMPTY_FORM = {
  amount: "",
  category: "Food",
  description: "",
  date: new Date().toISOString().slice(0, 10)
};

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value || 0);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(value));
}

function dateOnly(value) {
  return new Date(value).toISOString().slice(0, 10);
}

async function api(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || data.error || "Request failed");
  }
  return data;
}

function StatCard({ label, value, hint, accent }) {
  return (
    <article className="stat-card" style={{ "--accent": accent }}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-hint">{hint}</div>
    </article>
  );
}

function ExpenseForm({ form, setForm, onSubmit, submitLabel, busy, onCancel }) {
  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <form className="expense-form" onSubmit={onSubmit}>
      <div className="field-grid">
        <label>
          Amount (₹)
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={form.amount}
            onChange={(event) => update("amount", event.target.value)}
            required
          />
        </label>
        <label>
          Category
          <select value={form.category} onChange={(event) => update("category", event.target.value)}>
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>
          Date
          <input type="date" value={form.date} onChange={(event) => update("date", event.target.value)} required />
        </label>
        <label className="wide">
          Description
          <input
            type="text"
            maxLength="250"
            placeholder="What did you spend on?"
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            required
          />
        </label>
      </div>
      <div className="form-actions">
        {onCancel && <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>}
        <button className="button primary" disabled={busy}>{busy ? "Saving..." : submitLabel}</button>
      </div>
    </form>
  );
}

export default function App() {
  const [userId, setUserId] = useState(() => localStorage.getItem("expense-user") || "USER001");
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [sentence, setSentence] = useState("");
  const [parsed, setParsed] = useState(null);
  const [editing, setEditing] = useState(null);
  const [filters, setFilters] = useState({ category: "", from: "", to: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  async function loadData() {
    setError("");
    try {
      const query = new URLSearchParams({ user_id: userId });
      if (filters.category) query.set("category", filters.category);
      if (filters.from) query.set("from", filters.from);
      if (filters.to) query.set("to", filters.to);
      const [listData, summaryData] = await Promise.all([
        api(`/expenses?${query}`),
        api(`/expenses/summary?user_id=${encodeURIComponent(userId)}&month=${month}&year=${year}`)
      ]);
      setExpenses(listData.expenses);
      setSummary(summaryData);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    localStorage.setItem("expense-user", userId);
    loadData();
  }, [userId, filters.category, filters.from, filters.to]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") loadData();
    };
    const interval = window.setInterval(refresh, 5000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, filters.category, filters.from, filters.to]);

  function flash(message) {
    setNotice(message);
    setTimeout(() => setNotice(""), 2800);
  }

  async function createExpense(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/expenses", {
        method: "POST",
        body: JSON.stringify({ ...form, user_id: userId, amount: Number(form.amount) })
      });
      setForm(EMPTY_FORM);
      flash("Expense saved");
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function parseSentence(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setParsed(null);
    try {
      const data = await api("/expenses/parse", {
        method: "POST",
        body: JSON.stringify({ user_id: userId, sentence })
      });
      setParsed(data.parsed);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveParsed() {
    setBusy(true);
    setError("");
    try {
      await api("/expenses", {
        method: "POST",
        body: JSON.stringify({ ...parsed, user_id: userId, amount: Number(parsed.amount) })
      });
      setParsed(null);
      setSentence("");
      flash("AI expense saved");
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateExpense(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/expenses/${editing._id}`, {
        method: "PUT",
        body: JSON.stringify({ ...editing, user_id: userId, amount: Number(editing.amount) })
      });
      setEditing(null);
      flash("Expense updated");
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteExpense(expense) {
    if (!window.confirm(`Delete "${expense.description}"?`)) return;
    setError("");
    try {
      await api(`/expenses/${expense._id}`, {
        method: "DELETE",
        body: JSON.stringify({ user_id: userId })
      });
      flash("Expense deleted");
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const categoryRows = useMemo(() => {
    if (!summary) return [];
    return CATEGORIES.map((category) => ({
      category,
      total: summary.category_totals[category] || 0
    })).sort((a, b) => b.total - a.total);
  }, [summary]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">P</div>
          <div><strong>Pocket Ledger</strong><span>AI expense tracker</span></div>
        </div>
        <label className="user-switch">
          Demo user
          <input value={userId} onChange={(event) => setUserId(event.target.value || "USER001")} />
        </label>
      </header>

      <main>
        <section className="hero">
          <div>
            <p className="eyebrow">YOUR MONEY, MADE CLEAR</p>
            <h1>Know where every<br /><em>rupee</em> goes.</h1>
          </div>
          <p className="hero-copy">Type an expense naturally or enter it manually. Pocket Ledger keeps your spending organized and your monthly picture simple.</p>
        </section>

        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert success">{notice}</div>}

        <section className="stats-grid">
          <StatCard label="THIS MONTH" value={formatMoney(summary?.total)} hint={`${summary?.expense_count || 0} expenses recorded`} accent="#e55d32" />
          <StatCard label="TOP CATEGORY" value={categoryRows[0]?.total ? categoryRows[0].category : "—"} hint={categoryRows[0]?.total ? formatMoney(categoryRows[0].total) : "No spending yet"} accent="#0f766e" />
          <StatCard label="DAILY AVERAGE" value={formatMoney((summary?.total || 0) / now.getDate())} hint={`Across ${now.getDate()} days this month`} accent="#d8a31a" />
        </section>

        <section className="workspace-grid">
          <div className="panel ai-panel">
            <div className="panel-heading">
              <div><span className="step">01</span><h2>Add with AI</h2></div>
              <span className="badge">OLLAMA LOCAL</span>
            </div>
            <p>Describe a purchase in plain English. Review the result before it is saved.</p>
            <form onSubmit={parseSentence}>
              <textarea
                placeholder="I spent 250 rupees on lunch today..."
                value={sentence}
                onChange={(event) => setSentence(event.target.value)}
                required
              />
              <button className="button primary full" disabled={busy || !sentence.trim()}>{busy ? "Thinking..." : "Parse expense →"}</button>
            </form>
            {parsed && (
              <div className="preview">
                <div className="preview-title">Review parsed expense</div>
                <div className="preview-row"><strong>{formatMoney(parsed.amount)}</strong><span>{parsed.category}</span></div>
                <div className="preview-description">{parsed.description} · {formatDate(`${parsed.date}T00:00:00Z`)}</div>
                <div className="preview-actions">
                  <button className="button secondary" onClick={() => setParsed(null)}>Discard</button>
                  <button className="button primary" onClick={saveParsed} disabled={busy}>Confirm & save</button>
                </div>
              </div>
            )}
          </div>

          <div className="panel manual-panel">
            <div className="panel-heading">
              <div><span className="step">02</span><h2>Add manually</h2></div>
            </div>
            <p>Prefer precise control? Enter the expense details directly.</p>
            <ExpenseForm form={form} setForm={setForm} onSubmit={createExpense} submitLabel="Save expense" busy={busy} />
          </div>
        </section>

        <section className="panel ledger-panel">
          <div className="ledger-top">
            <div>
              <p className="eyebrow">EXPENSE LEDGER</p>
              <h2>Recent spending</h2>
            </div>
            <div className="filters">
              <select value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })}>
                <option value="">All categories</option>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
              <input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
              <input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
              {(filters.category || filters.from || filters.to) && <button className="clear" onClick={() => setFilters({ category: "", from: "", to: "" })}>Clear</button>}
            </div>
          </div>

          <div className="expense-list">
            {expenses.length === 0 ? (
              <div className="empty">No expenses match this view. Add one above to get started.</div>
            ) : expenses.map((expense) => {
              const meta = CATEGORY_META[expense.category];
              return (
                <article className="expense-row" key={expense._id}>
                  <div className="category-icon" style={{ background: meta.color }}>{meta.icon}</div>
                  <div className="expense-main">
                    <strong>{expense.description}</strong>
                    <span>{expense.category} · {formatDate(expense.date)}</span>
                  </div>
                  <div className="expense-amount">{formatMoney(expense.amount)}</div>
                  <div className="row-actions">
                    <button onClick={() => setEditing({ ...expense, amount: String(expense.amount), date: dateOnly(expense.date) })}>Edit</button>
                    <button className="danger" onClick={() => deleteExpense(expense)}>Delete</button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {editing && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}>
          <div className="modal">
            <h2>Edit expense</h2>
            <ExpenseForm form={editing} setForm={setEditing} onSubmit={updateExpense} submitLabel="Update expense" busy={busy} onCancel={() => setEditing(null)} />
          </div>
        </div>
      )}
      <footer>Local-first expense tracking · Express + MongoDB + Ollama</footer>
    </div>
  );
}
