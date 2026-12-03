import { useState, type FormEvent } from "react";
import { Pause, Play, Plus, RefreshCw, Trash2 } from "lucide-react";
import { CURRENCIES, formatMoney, formatShortDate } from "../lib/format";
import type { Category, RecurringRule } from "../types";

interface RecurringPanelProps {
  rules: RecurringRule[];
  categories: Category[];
  baseCurrency: string;
  onCreate: (payload: {
    pattern: string;
    amount: number;
    currency: string;
    categoryId?: string | null;
    description?: string;
    nextRun: string;
  }) => Promise<void>;
  onToggle: (id: string, active: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRunDue: () => Promise<number>;
}

export function RecurringPanel({
  rules,
  categories,
  baseCurrency,
  onCreate,
  onToggle,
  onDelete,
  onRunDue,
}: RecurringPanelProps) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(baseCurrency);
  const [pattern, setPattern] = useState("monthly:1");
  const [categoryId, setCategoryId] = useState("");
  const [nextRun, setNextRun] = useState(() => new Date().toISOString().slice(0, 10));
  const [statusMsg, setStatusMsg] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    await onCreate({
      pattern,
      amount: numeric,
      currency,
      categoryId: categoryId || null,
      description: description.trim() || undefined,
      nextRun,
    });
    setDescription("");
    setAmount("");
  }

  async function handleRunNow() {
    const processed = await onRunDue();
    setStatusMsg(`Processed ${processed} due recurring rule(s).`);
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="card">
        <h3 className="text-base font-semibold text-slate-900">Add Recurring Rule</h3>
        <p className="mb-4 text-xs text-slate-500">
          Automate rent, subscriptions, and bills.
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
            <input
              className="input"
              required
              placeholder="e.g. Apartment Rent, Netflix"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Amount</label>
              <input
                className="input"
                type="number"
                min="1"
                step="0.01"
                required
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
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Cadence</label>
              <select
                className="input"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
              >
                <option value="monthly:1">Monthly</option>
                <option value="weekly:1">Weekly</option>
                <option value="daily:1">Daily</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Next Run</label>
              <input
                className="input"
                type="date"
                required
                value={nextRun}
                onChange={(e) => setNextRun(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
            <select
              className="input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">None</option>
              {categories
                .filter((c) => c.type === "EXPENSE")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
          <button type="submit" className="btn-primary w-full">
            <Plus className="h-4 w-4" />
            Save Rule
          </button>
        </form>
      </div>

      <div className="card lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Scheduled Recurring Rules</h3>
            <p className="text-xs text-slate-500">Runs daily at 06:00 or on demand</p>
          </div>
          <button type="button" onClick={handleRunNow} className="btn-secondary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Run Due Rules
          </button>
        </div>

        {statusMsg && (
          <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            {statusMsg}
          </p>
        )}

        {rules.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">No recurring rules yet.</p>
        ) : (
          <div className="space-y-2.5">
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
              >
                <div>
                  <p className="font-medium text-slate-900">{r.description || "Recurring"}</p>
                  <p className="text-xs text-slate-500">
                    {formatMoney(r.amount, r.currency)} • {r.pattern} • Next:{" "}
                    {formatShortDate(r.nextRun)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggle(r.id, !r.active)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                      r.active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {r.active ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {r.active ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(r.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete rule"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
