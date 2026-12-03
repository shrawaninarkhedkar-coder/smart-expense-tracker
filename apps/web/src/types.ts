export type CategoryType = "EXPENSE" | "INCOME";

export interface User {
  id: string;
  email: string;
  name: string | null;
  currency: string;
}

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  icon: string | null;
}

export interface Transaction {
  id: string;
  amount: number;
  currency: string;
  amountBase: number;
  description: string | null;
  categoryId: string | null;
  category: Category | null;
  date: string;
  source: "manual" | "csv" | "ocr";
  recurringId: string | null;
}

export interface BudgetStatus {
  id: string;
  categoryId: string | null;
  category: Category | null;
  period: "monthly" | "weekly";
  amount: number;
  currency: string;
  startOn: string;
  spent: number;
  utilization: number;
}

export interface RecurringRule {
  id: string;
  pattern: string;
  amount: number;
  currency: string;
  categoryId: string | null;
  description: string | null;
  nextRun: string;
  active: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export interface ReportSummary {
  period: string;
  currency: string;
  monthIncome: number;
  monthSpend: number;
  net: number;
  savingsRate: number;
  categoryBreakdown: Array<{ name: string; value: number }>;
  dailyCashflow: Array<{ date: string; income: number; spend: number }>;
  budgetBurn: BudgetStatus[];
}
