import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler } from "../lib/errors.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { computeBudgetStatus } from "./budgets.js";

function getPeriodRange(period: string): { start: Date; end: Date } {
  const now = new Date();
  if (period === "week") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }
  if (period === "year") {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    return { start, end };
  }
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  return { start, end };
}

export function createReportsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    "/summary",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const userId = req.user!.id;
      const period = typeof req.query.period === "string" ? req.query.period : "month";
      const { start, end } = getPeriodRange(period);

      const user = await prisma.user.findUnique({ where: { id: userId } });
      const currency = user?.currency ?? "INR";

      const txns = await prisma.transaction.findMany({
        where: { userId, date: { gte: start, lte: end } },
        include: { category: true },
        orderBy: { date: "asc" },
      });

      let monthIncome = 0;
      let monthSpend = 0;
      const categoryTotals = new Map<string, number>();
      const dailyMap = new Map<string, { date: string; income: number; spend: number }>();

      for (const txn of txns) {
        const val = Number(txn.amountBase);
        const dayKey = txn.date.toISOString().slice(0, 10);
        const dayBucket = dailyMap.get(dayKey) ?? { date: dayKey, income: 0, spend: 0 };

        if (val >= 0) {
          monthIncome += val;
          dayBucket.income = Number((dayBucket.income + val).toFixed(2));
        } else {
          const absSpend = Math.abs(val);
          monthSpend += absSpend;
          dayBucket.spend = Number((dayBucket.spend + absSpend).toFixed(2));
          const catName = txn.category?.name ?? "Uncategorized";
          categoryTotals.set(catName, Number(((categoryTotals.get(catName) ?? 0) + absSpend).toFixed(2)));
        }

        dailyMap.set(dayKey, dayBucket);
      }

      monthIncome = Number(monthIncome.toFixed(2));
      monthSpend = Number(monthSpend.toFixed(2));
      const net = Number((monthIncome - monthSpend).toFixed(2));
      const savingsRate = monthIncome > 0 ? Number((((monthIncome - monthSpend) / monthIncome) * 100).toFixed(1)) : 0;

      const categoryBreakdown = Array.from(categoryTotals.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

      const dailyCashflow = Array.from(dailyMap.values());
      const budgetBurn = await computeBudgetStatus(prisma, userId, currency);

      res.json({
        period,
        currency,
        monthIncome,
        monthSpend,
        net,
        savingsRate,
        categoryBreakdown,
        dailyCashflow,
        budgetBurn,
      });
    })
  );

  return router;
}
