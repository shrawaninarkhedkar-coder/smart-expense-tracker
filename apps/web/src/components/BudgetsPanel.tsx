import { useState, type FormEvent } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { CURRENCIES, formatMoney } from "../lib/format";
import type { BudgetStatus, Category } from "../types";

interface BudgetsPanelProps {
  budgets: BudgetStatus[];
  categories: Category[];
  baseCurrency: string;
  onCreate: (payload: {
    categoryId?: string | null;
    period: "monthly" | "weekly";
    amount: number;
    currency: string;
    startOn: string;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function BudgetsPanel({
  budgets,
  categories,
  baseCurrency,
  onCreate,
  onDelete,
}: BudgetsPanelProps) {
  const [categoryId, setCategoryId] = useState("");
  const [period, setPeriod] = useState<"monthly" | "weekly">("monthly");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(baseCurrency);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    setSaving(true);
    try {
      await onCreate({
        categoryId: categoryId || null,
        period,
        amount: numeric,
        currency,
        startOn: new Date().toISOString().slice(0, 10),
      });
      setAmount("");
      setCategoryId("");
    } finally {
      setSaving(false);
    }
  }

  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="card">
        <h3 className="text-base font-semibold text-slate-900">Create Budget</h3>
        <p className="mb-4 text-xs text-slate-500">
          Automatic alerts trigger when burn reaches 80%.
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
            <select
              className="input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Overall Spending</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Limit</label>
              <input
                className="input"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="10000"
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
            <label className="mb-1 block text-xs font-medium text-slate-600">Period</label>
            <select
              className="input"
              value={period}
              onChange={(e) => setPeriod(e.target.value as "monthly" | "weekly")}
            >
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full">
            <Plus className="h-4 w-4" />
            {saving ? "Saving..." : "Set Budget"}
          </button>
        </form>
      </div>

      <div className="card lg:col-span-2">
        <h3 className="mb-4 text-base font-semibold text-slate-900">Active Budgets & Burn</h3>
        {budgets.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No budgets configured yet. Create one to monitor spend limits.
          </p>
        ) : (
          <div className="space-y-4">
            {budgets.map((b) => {
              const pct = Math.min(100, b.utilization);
              const isOver = b.utilization >= 100;
              const isWarn = b.utilization >= 80 && !isOver;
              return (
                <div key={b.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {b.category?.name || "Overall Spending"}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium uppercase text-slate-500">
                          {b.period}
                        </span>
                        {(isWarn || isOver) && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isOver
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {isOver ? "Exceeded" : "Near limit"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatMoney(b.spent, b.currency)} spent of{" "}
                        {formatMoney(b.amount, b.currency)} ({b.utilization}%)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(b.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete budget"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? "bg-rose-500" : isWarn ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
