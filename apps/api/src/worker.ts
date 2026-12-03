import type { PrismaClient } from "@prisma/client";
import cron from "node-cron";
import { convertCurrency } from "./lib/fx.js";
import { checkBudgetAlerts } from "./routes/budgets.js";

export function computeNextRun(current: Date, pattern: string): Date {
  const next = new Date(current);
  if (pattern.startsWith("weekly")) {
    next.setDate(next.getDate() + 7);
    return next;
  }
  if (pattern.startsWith("daily")) {
    next.setDate(next.getDate() + 1);
    return next;
  }
  next.setMonth(next.getMonth() + 1);
  return next;
}

export async function processRecurringRules(prisma: PrismaClient, onlyUserId?: string): Promise<number> {
  const now = new Date();
  const rules = await prisma.recurringRule.findMany({
    where: {
      active: true,
      nextRun: { lte: now },
      ...(onlyUserId ? { userId: onlyUserId } : {}),
    },
    include: { user: true },
  });

  let processed = 0;
  const affectedUsers = new Set<string>();

  for (const rule of rules) {
    const rawAmount = -Math.abs(Number(rule.amount));
    const baseCurrency = rule.user?.currency ?? "INR";
    const amountBase = convertCurrency(rawAmount, rule.currency, baseCurrency);

    await prisma.transaction.create({
      data: {
        userId: rule.userId,
        amount: rawAmount,
        currency: rule.currency,
        amountBase,
        description: rule.description || "Recurring Expense",
        categoryId: rule.categoryId,
        date: now,
        source: "manual",
        recurringId: rule.id,
      },
    });

    await prisma.recurringRule.update({
      where: { id: rule.id },
      data: { nextRun: computeNextRun(now, rule.pattern) },
    });

    affectedUsers.add(rule.userId);
    processed++;
  }

  for (const userId of affectedUsers) {
    await checkBudgetAlerts(prisma, userId);
  }

  return processed;
}

export function startWorker(prisma: PrismaClient): cron.ScheduledTask {
  return cron.schedule("0 6 * * *", async () => {
    try {
      await processRecurringRules(prisma);
    } catch (err) {
      console.error("Recurring worker failed:", err);
    }
  });
}
