import { useCallback, useEffect, useMemo, useState } from "react";
import { LogOut, Wallet, WifiOff } from "lucide-react";
import { AuthScreen } from "./components/AuthScreen";
import { BudgetsPanel } from "./components/BudgetsPanel";
import { ChartsPanel } from "./components/ChartsPanel";
import { ImportPanel } from "./components/ImportPanel";
import { KpiCards } from "./components/KpiCards";
import { NotificationsBell } from "./components/NotificationsBell";
import { RecurringPanel } from "./components/RecurringPanel";
import { TransactionsPanel } from "./components/TransactionsPanel";
import { createApiClient } from "./lib/api";
import { CURRENCIES } from "./lib/format";
import type {
  AppNotification,
  BudgetStatus,
  Category,
  RecurringRule,
  ReportSummary,
  Transaction,
  User,
} from "./types";

type TabId = "overview" | "transactions" | "budgets" | "import";

const EMPTY_SUMMARY: ReportSummary = {
  period: "month",
  currency: "INR",
  monthIncome: 0,
  monthSpend: 0,
  net: 0,
  savingsRate: 0,
  categoryBreakdown: [],
  dailyCashflow: [],
  budgetBurn: [],
};

export default function App() {
  const [token, setToken] = useState<string>(() => localStorage.getItem("expense_token") || "");
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<TabId>("overview");
  const [period, setPeriod] = useState<"week" | "month" | "year">("month");
  const [summary, setSummary] = useState<ReportSummary>(EMPTY_SUMMARY);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txnTotal, setTxnTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: "", type: "" });
  const [budgets, setBudgets] = useState<BudgetStatus[]>([]);
  const [recurring, setRecurring] = useState<RecurringRule[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [errorBanner, setErrorBanner] = useState("");

  const api = useMemo(() => createApiClient(token), [token]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    try {
      setErrorBanner("");
      const [meRes, catRes, txnRes, repRes, budRes, recRes, notifRes] = await Promise.all([
        api.getMe(),
        api.getCategories(),
        api.getTransactions({ page, size: 10, search: filters.search, type: filters.type }),
        api.getReportSummary(period),
        api.getBudgets(),
        api.getRecurring(),
        api.getNotifications(),
      ]);
      setUser(meRes.user);
      setCategories(catRes);
      setTransactions(txnRes.items);
      setTxnTotal(txnRes.total);
      setSummary(repRes);
      setBudgets(budRes);
      setRecurring(recRes);
      setNotifications(notifRes);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load data");
    }
  }, [api, filters.search, filters.type, page, period, token]);

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [refreshAll, token]);

  function handleAuthSuccess(nextToken: string) {
    localStorage.setItem("expense_token", nextToken);
    setToken(nextToken);
  }

  function handleLogout() {
    localStorage.removeItem("expense_token");
    setToken("");
    setUser(null);
  }

  if (!token) {
    return (
      <AuthScreen
        onAuthSuccess={handleAuthSuccess}
        loginFn={api.login}
        registerFn={api.register}
      />
    );
  }

  const baseCurrency = user?.currency || "INR";

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Smart Expense Tracker</h1>
              <p className="text-xs text-slate-500">{user?.name || user?.email}</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: "overview", label: "Overview" },
                { id: "transactions", label: "Transactions" },
                { id: "budgets", label: "Budgets & Recurring" },
                { id: "import", label: "CSV & OCR" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === item.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {!online && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </span>
            )}
            <select
              aria-label="Base Currency"
              className="input w-auto py-1.5 text-xs font-semibold"
              value={baseCurrency}
              onChange={async (e) => {
                await api.updateMe({ currency: e.target.value });
                await refreshAll();
              }}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  Base: {c}
                </option>
              ))}
            </select>
            <NotificationsBell
              notifications={notifications}
              onMarkRead={async (id) => {
                await api.markNotificationRead(id);
                await refreshAll();
              }}
            />
            <button
              type="button"
              onClick={handleLogout}
              className="btn-secondary py-1.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {errorBanner && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorBanner}
          </div>
        )}

        {tab === "overview" && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Financial Snapshot</h2>
              <div className="flex rounded-lg bg-white p-1 shadow-sm ring-1 ring-slate-200">
                {(["week", "month", "year"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                      period === p ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <KpiCards summary={summary} />
            <ChartsPanel summary={summary} />
            <TransactionsPanel
              transactions={transactions}
              total={txnTotal}
              page={page}
              pageSize={10}
              categories={categories}
              baseCurrency={baseCurrency}
              onPageChange={setPage}
              onFilterChange={(f) => {
                setPage(1);
                setFilters(f);
              }}
              onCreate={async (payload) => {
                await api.createTransaction(payload);
                await refreshAll();
              }}
              onDelete={async (id) => {
                await api.deleteTransaction(id);
                await refreshAll();
              }}
            />
          </>
        )}

        {tab === "transactions" && (
          <TransactionsPanel
            transactions={transactions}
            total={txnTotal}
            page={page}
            pageSize={10}
            categories={categories}
            baseCurrency={baseCurrency}
            onPageChange={setPage}
            onFilterChange={(f) => {
              setPage(1);
              setFilters(f);
            }}
            onCreate={async (payload) => {
              await api.createTransaction(payload);
              await refreshAll();
            }}
            onDelete={async (id) => {
              await api.deleteTransaction(id);
              await refreshAll();
            }}
          />
        )}

        {tab === "budgets" && (
          <div className="space-y-6">
            <BudgetsPanel
              budgets={budgets}
              categories={categories}
              baseCurrency={baseCurrency}
              onCreate={async (payload) => {
                await api.createBudget(payload);
                await refreshAll();
              }}
              onDelete={async (id) => {
                await api.deleteBudget(id);
                await refreshAll();
              }}
            />
            <RecurringPanel
              rules={recurring}
              categories={categories}
              baseCurrency={baseCurrency}
              onCreate={async (payload) => {
                await api.createRecurring(payload);
                await refreshAll();
              }}
              onToggle={async (id, active) => {
                await api.toggleRecurring(id, active);
                await refreshAll();
              }}
              onDelete={async (id) => {
                await api.deleteRecurring(id);
                await refreshAll();
              }}
              onRunDue={async () => {
                const res = await api.runRecurring();
                await refreshAll();
                return res.processed;
              }}
            />
          </div>
        )}

        {tab === "import" && (
          <ImportPanel
            onImportCsv={async (fd) => {
              const res = await api.importCsv(fd);
              await refreshAll();
              return res;
            }}
            onScanOcr={api.importOcr}
            onSaveOcrTransaction={async (payload) => {
              await api.createTransaction(payload);
              await refreshAll();
            }}
          />
        )}
      </main>
    </div>
  );
}
