import { useState, type FormEvent } from "react";
import { Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { CURRENCIES, formatMoney, formatShortDate } from "../lib/format";
import type { Category, Transaction } from "../types";

interface TransactionsPanelProps {
  transactions: Transaction[];
  total: number;
  page: number;
  pageSize: number;
  categories: Category[];
  baseCurrency: string;
  onPageChange: (nextPage: number) => void;
  onFilterChange: (filters: { search: string; type: string }) => void;
  onCreate: (payload: {
    amount: number;
    type: "EXPENSE" | "INCOME";
    currency: string;
    date: string;
    description?: string;
    categoryId?: string | null;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function TransactionsPanel({
  transactions,
  total,
  page,
  pageSize,
  categories,
  baseCurrency,
  onPageChange,
  onFilterChange,
  onCreate,
  onDelete,
}: TransactionsPanelProps) {
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [currency, setCurrency] = useState(baseCurrency);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid positive amount.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await onCreate({
        amount: numericAmount,
        type,
        currency,
        date,
        description: description.trim() || undefined,
        categoryId: categoryId || null,
      });
      setAmount("");
      setDescription("");
      setCategoryId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction");
    } finally {
      setSubmitting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const filteredCategories = categories.filter((c) => c.type === type);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="card">
        <h3 className="text-base font-semibold text-slate-900">Add Transaction</h3>
        <p className="mb-4 flex items-center gap-1 text-xs text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
          Leave category blank to auto-categorize from description
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
            {(["EXPENSE", "INCOME"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setType(opt);
                  setCategoryId("");
                }}
                className={`rounded-md py-1.5 text-xs font-semibold transition ${
                  type === opt
                    ? opt === "EXPENSE"
                      ? "bg-white text-rose-600 shadow-sm"
                      : "bg-white text-emerald-600 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                {opt === "EXPENSE" ? "Expense" : "Income"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Amount</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Currency</label>
              <select
                className="input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
            <input
              className="input"
              placeholder="e.g. Uber airport ride, Zomato lunch"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
            <select
              className="input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Auto-detect</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
            <input
              className="input"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <Plus className="h-4 w-4" />
            {submitting ? "Saving..." : "Save Transaction"}
          </button>
        </form>
      </div>

      <div className="card lg:col-span-2">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Transactions</h3>
            <p className="text-xs text-slate-500">{total} total records</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                className="input pl-8 sm:w-48"
                placeholder="Search memo..."
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  onFilterChange({ search: val, type: typeFilter });
                }}
              />
            </div>
            <select
              className="input w-auto"
              value={typeFilter}
              onChange={(e) => {
                const val = e.target.value;
                setTypeFilter(val);
                onFilterChange({ search, type: val });
              }}
            >
              <option value="">All Types</option>
              <option value="EXPENSE">Expenses</option>
              <option value="INCOME">Income</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Description</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 text-right">Amount</th>
                <th className="py-2 pl-2 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    No transactions found.
                  </td>
                </tr>
              ) : (
                transactions.map((t) => {
                  const isIncome = t.amountBase >= 0;
                  return (
                    <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-slate-500">
                        {formatShortDate(t.date)}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {t.description || "Untitled"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {t.category?.name || "Uncategorized"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs uppercase text-slate-400">{t.source}</td>
                      <td
                        className={`whitespace-nowrap py-2.5 text-right font-semibold ${
                          isIncome ? "text-emerald-600" : "text-slate-900"
                        }`}
                      >
                        <div>{formatMoney(t.amount, t.currency)}</div>
                        {t.currency !== baseCurrency && (
                          <div className="text-[11px] font-normal text-slate-400">
                            ≈ {formatMoney(t.amountBase, baseCurrency)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          aria-label="Delete transaction"
                          onClick={() => onDelete(t.id)}
                          className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary py-1 text-xs"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn-secondary py-1 text-xs"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
