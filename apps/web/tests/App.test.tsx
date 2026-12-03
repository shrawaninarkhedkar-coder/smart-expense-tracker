import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthScreen } from "../src/components/AuthScreen";
import { KpiCards } from "../src/components/KpiCards";
import { TransactionsPanel } from "../src/components/TransactionsPanel";

describe("Smart Expense Tracker Web UI", () => {
  it("renders AuthScreen and switches between Sign In and Create Account", () => {
    const loginFn = vi.fn().mockResolvedValue({ token: "tok" });
    const registerFn = vi.fn().mockResolvedValue({ token: "tok" });

    render(
      <AuthScreen onAuthSuccess={vi.fn()} loginFn={loginFn} registerFn={registerFn} />
    );

    expect(screen.getByText("Smart Expense Tracker")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    expect(screen.getByText("Base Currency")).toBeInTheDocument();
  });

  it("renders KPI summary metrics", () => {
    render(
      <KpiCards
        summary={{
          period: "month",
          currency: "USD",
          monthIncome: 4000,
          monthSpend: 1500,
          net: 2500,
          savingsRate: 62.5,
          categoryBreakdown: [],
          dailyCashflow: [],
          budgetBurn: [],
        }}
      />
    );

    expect(screen.getByText("Income")).toBeInTheDocument();
    expect(screen.getByText("62.5%")).toBeInTheDocument();
  });

  it("submits a new transaction from TransactionsPanel", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(
      <TransactionsPanel
        transactions={[
          {
            id: "t1",
            amount: -180,
            currency: "INR",
            amountBase: -180,
            description: "Cafe Latte",
            categoryId: "c1",
            category: { id: "c1", name: "Food", type: "EXPENSE", icon: null },
            date: "2026-12-01T00:00:00.000Z",
            source: "manual",
            recurringId: null,
          },
        ]}
        total={1}
        page={1}
        pageSize={10}
        categories={[{ id: "c1", name: "Food", type: "EXPENSE", icon: null }]}
        baseCurrency="INR"
        onPageChange={vi.fn()}
        onFilterChange={vi.fn()}
        onCreate={onCreate}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText("Cafe Latte")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "250" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Uber airport ride, Zomato lunch"), {
      target: { value: "Uber ride" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Transaction/i }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 250,
        type: "EXPENSE",
        description: "Uber ride",
      })
    );
  });
});
