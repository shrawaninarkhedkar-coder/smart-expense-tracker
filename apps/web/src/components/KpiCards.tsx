import { ArrowDownRight, ArrowUpRight, PiggyBank, Scale } from "lucide-react";
import { formatMoney } from "../lib/format";
import type { ReportSummary } from "../types";

interface KpiCardsProps {
  summary: ReportSummary;
}

export function KpiCards({ summary }: KpiCardsProps) {
  const cards = [
    {
      label: "Income",
      value: formatMoney(summary.monthIncome, summary.currency),
      icon: ArrowUpRight,
      tone: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Spending",
      value: formatMoney(summary.monthSpend, summary.currency),
      icon: ArrowDownRight,
      tone: "text-rose-600 bg-rose-50",
    },
    {
      label: "Net Cashflow",
      value: formatMoney(summary.net, summary.currency),
      icon: Scale,
      tone: summary.net >= 0 ? "text-slate-900 bg-slate-100" : "text-rose-700 bg-rose-50",
    },
    {
      label: "Savings Rate",
      value: `${summary.savingsRate}%`,
      icon: PiggyBank,
      tone: "text-indigo-600 bg-indigo-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className="card flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{card.value}</p>
            </div>
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.tone}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
