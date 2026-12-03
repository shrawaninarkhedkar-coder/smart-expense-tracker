import type {
  AppNotification,
  BudgetStatus,
  Category,
  RecurringRule,
  ReportSummary,
  Transaction,
  User,
} from "../types";

const API_BASE = import.meta.env.VITE_API || "http://localhost:3001";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, token: string, opts: RequestInit = {}): Promise<T> {
  const isFormData = opts.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((opts.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export function createApiClient(token: string) {
  return {
    login: (email: string, password: string) =>
      request<{ token: string; user: User }>("/auth/login", "", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    register: (payload: { email: string; password: string; name?: string; currency?: string }) =>
      request<{ token: string; user: User }>("/auth/register", "", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    getMe: () => request<{ user: User }>("/auth/me", token),
    updateMe: (payload: { name?: string; currency?: string }) =>
      request<{ user: User }>("/auth/me", token, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    getCategories: () => request<Category[]>("/categories", token),
    createCategory: (payload: { name: string; type: "EXPENSE" | "INCOME"; icon?: string }) =>
      request<Category>("/categories", token, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    getTransactions: (params: { page?: number; size?: number; search?: string; type?: string; categoryId?: string }) => {
      const qs = new URLSearchParams();
      if (params.page) qs.set("page", String(params.page));
      if (params.size) qs.set("size", String(params.size));
      if (params.search) qs.set("search", params.search);
      if (params.type) qs.set("type", params.type);
      if (params.categoryId) qs.set("categoryId", params.categoryId);
      return request<{ items: Transaction[]; total: number; page: number; size: number }>(
        `/transactions?${qs.toString()}`,
        token
      );
    },
    createTransaction: (payload: {
      amount: number;
      type: "EXPENSE" | "INCOME";
      currency: string;
      date: string;
      description?: string;
      categoryId?: string | null;
      source?: "manual" | "csv" | "ocr";
    }) =>
      request<Transaction>("/transactions", token, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteTransaction: (id: string) =>
      request<void>(`/transactions/${id}`, token, { method: "DELETE" }),
    getBudgets: () => request<BudgetStatus[]>("/budgets", token),
    createBudget: (payload: {
      categoryId?: string | null;
      period: "monthly" | "weekly";
      amount: number;
      currency: string;
      startOn: string;
    }) =>
      request<BudgetStatus>("/budgets", token, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteBudget: (id: string) =>
      request<void>(`/budgets/${id}`, token, { method: "DELETE" }),
    getRecurring: () => request<RecurringRule[]>("/recurring", token),
    createRecurring: (payload: {
      pattern: string;
      amount: number;
      currency: string;
      categoryId?: string | null;
      description?: string;
      nextRun: string;
    }) =>
      request<RecurringRule>("/recurring", token, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    toggleRecurring: (id: string, active: boolean) =>
      request<RecurringRule>(`/recurring/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      }),
    deleteRecurring: (id: string) =>
      request<void>(`/recurring/${id}`, token, { method: "DELETE" }),
    runRecurring: () =>
      request<{ processed: number }>("/recurring/run", token, { method: "POST" }),
    getNotifications: () => request<AppNotification[]>("/notifications", token),
    markNotificationRead: (id: string) =>
      request<{ read: boolean }>(`/notifications/${id}/read`, token, { method: "PATCH" }),
    getReportSummary: (period = "month") =>
      request<ReportSummary>(`/reports/summary?period=${encodeURIComponent(period)}`, token),
    importCsv: (formData: FormData) =>
      request<{ imported: number; skipped: number; totalRows: number }>("/import/csv", token, {
        method: "POST",
        body: formData,
      }),
    importOcr: (formData: FormData) =>
      request<{
        filename: string;
        lines: string[];
        extracted: {
          amount: number;
          currency: string;
          date: string;
          description: string;
          suggestedCategory: string;
        };
      }>("/import/ocr", token, {
        method: "POST",
        body: formData,
      }),
  };
}
