import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../lib/errors.js";
import { convertCurrency } from "../lib/fx.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";

const budgetSchema = z.object({
  categoryId: z.string().nullable().optional(),
  period: z.enum(["monthly", "weekly"]),
  amount: z.number().positive(),
  currency: z.string().length(3).transform((s) => s.toUpperCase()),
  startOn: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date"),
});

export function getBudgetWindow(period: string, now = new Date()): { start: Date; end: Date } {
  if (period === "weekly") {
    const start = new Date(now);
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start, end };
  }
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
  return { start, end };
}

export async function computeBudgetStatus(prisma: PrismaClient, userId: string, baseCurrency: string) {
  const budgets = await prisma.budget.findMany({
    where: { userId },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });

  const enriched = await Promise.all(
    budgets.map(async (b) => {
      const { start, end } = getBudgetWindow(b.period);
      const txns = await prisma.transaction.findMany({
        where: {
          userId,
          date: { gte: start, lt: end },
          amountBase: { lt: 0 },
          ...(b.categoryId ? { categoryId: b.categoryId } : {}),
        },
      });
      const spentInBase = txns.reduce((sum, t) => sum + Math.abs(Number(t.amountBase)), 0);
      const spentInBudgetCurrency = convertCurrency(spentInBase, baseCurrency, b.currency);
      const limit = Number(b.amount);
      const utilization = limit > 0 ? Number(((spentInBudgetCurrency / limit) * 100).toFixed(1)) : 0;

      return {
        ...b,
        amount: limit,
        spent: spentInBudgetCurrency,
        utilization,
      };
    })
  );

  return enriched;
}

export async function checkBudgetAlerts(prisma: PrismaClient, userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return 0;

  const budgets = await computeBudgetStatus(prisma, userId, user.currency);
  let created = 0;

  for (const b of budgets) {
    if (b.utilization < 80) continue;
    const label = b.category?.name ?? "Overall";
    const title = `Budget alert: ${label} (${b.utilization}%)`;

    // Avoid duplicate alerts for the same budget threshold within the current day
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const existing = await prisma.notification.findFirst({
      where: {
        userId,
        title: { startsWith: `Budget alert: ${label}` },
        createdAt: { gte: todayStart },
      },
    });
    if (existing) continue;

    await prisma.notification.create({
      data: {
        userId,
        title,
        message: `You have used ${b.utilization}% (${b.spent} ${b.currency} of ${b.amount} ${b.currency}) of your ${b.period} ${label} budget.`,
        type: "budget_alert",
      },
    });
    created++;
  }
  return created;
}

export function createBudgetsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      const baseCurrency = user?.currency ?? "INR";
      const items = await computeBudgetStatus(prisma, req.user!.id, baseCurrency);
      res.json(items);
    })
  );

  router.post(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const body = budgetSchema.parse(req.body);
      if (body.categoryId) {
        const cat = await prisma.category.findFirst({
          where: { id: body.categoryId, userId: req.user!.id },
        });
        if (!cat) {
          res.status(400).json({ error: "Invalid categoryId" });
          return;
        }
      }

      const budget = await prisma.budget.create({
        data: {
          userId: req.user!.id,
          categoryId: body.categoryId ?? null,
          period: body.period,
          amount: body.amount,
          currency: body.currency,
          startOn: new Date(body.startOn),
        },
        include: { category: true },
      });
      res.status(201).json(budget);
    })
  );

  router.delete(
    "/:id",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const deleted = await prisma.budget.deleteMany({
        where: { id: String(req.params.id), userId: req.user!.id },
      });
      if (deleted.count === 0) {
        res.status(404).json({ error: "Budget not found" });
        return;
      }
      res.status(204).send();
    })
  );

  return router;
}
