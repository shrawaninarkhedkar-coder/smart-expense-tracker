import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../lib/errors.js";
import { convertCurrency } from "../lib/fx.js";
import { resolveCategoryId, suggestCategory } from "../lib/categorize.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { checkBudgetAlerts } from "./budgets.js";

const txnCreateSchema = z.object({
  amount: z.number().refine((v) => v !== 0, "Amount must be non-zero"),
  type: z.enum(["EXPENSE", "INCOME"]).optional(),
  currency: z.string().length(3).transform((s) => s.toUpperCase()).default("INR"),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date"),
  description: z.string().trim().max(240).optional(),
  categoryId: z.string().nullable().optional(),
  source: z.enum(["manual", "csv", "ocr"]).default("manual"),
});

const txnUpdateSchema = txnCreateSchema.partial();

export async function normalizeSignedAmount(
  prisma: PrismaClient,
  userId: string,
  rawAmount: number,
  explicitType?: "EXPENSE" | "INCOME",
  categoryId?: string | null,
  description?: string | null
): Promise<number> {
  if (rawAmount < 0) return rawAmount;
  if (explicitType === "INCOME") return Math.abs(rawAmount);
  if (explicitType === "EXPENSE") return -Math.abs(rawAmount);

  if (categoryId) {
    const cat = await prisma.category.findFirst({ where: { id: categoryId, userId } });
    if (cat?.type === "INCOME") return Math.abs(rawAmount);
    if (cat?.type === "EXPENSE") return -Math.abs(rawAmount);
  }

  const suggestion = suggestCategory(description);
  if (suggestion?.type === "INCOME") return Math.abs(rawAmount);
  return -Math.abs(rawAmount);
}

export function createTransactionsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const userId = req.user!.id;
      const page = Math.max(1, Number(req.query.page || 1));
      const size = Math.min(100, Math.max(1, Number(req.query.size || 20)));
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId : undefined;
      const type = typeof req.query.type === "string" ? req.query.type.toUpperCase() : undefined;

      const where: Record<string, unknown> = { userId };
      if (categoryId) where.categoryId = categoryId;
      if (search) {
        where.description = { contains: search, mode: "insensitive" };
      }
      if (type === "EXPENSE") where.amountBase = { lt: 0 };
      if (type === "INCOME") where.amountBase = { gt: 0 };

      const [items, total] = await Promise.all([
        prisma.transaction.findMany({
          where,
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          skip: (page - 1) * size,
          take: size,
          include: { category: true },
        }),
        prisma.transaction.count({ where }),
      ]);

      res.json({
        items: items.map((t) => ({
          ...t,
          amount: Number(t.amount),
          amountBase: Number(t.amountBase),
        })),
        total,
        page,
        size,
      });
    })
  );

  router.post(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const userId = req.user!.id;
      const body = txnCreateSchema.parse(req.body);

      const user = await prisma.user.findUnique({ where: { id: userId } });
      const baseCurrency = user?.currency ?? "INR";

      const categoryId = await resolveCategoryId(prisma, userId, body.description, body.categoryId);
      const signedAmount = await normalizeSignedAmount(
        prisma,
        userId,
        body.amount,
        body.type,
        categoryId,
        body.description
      );
      const amountBase = convertCurrency(signedAmount, body.currency, baseCurrency);

      const txn = await prisma.transaction.create({
        data: {
          userId,
          amount: signedAmount,
          currency: body.currency,
          amountBase,
          description: body.description ?? null,
          categoryId,
          date: new Date(body.date),
          source: body.source,
        },
        include: { category: true },
      });

      await checkBudgetAlerts(prisma, userId);

      res.status(201).json({
        ...txn,
        amount: Number(txn.amount),
        amountBase: Number(txn.amountBase),
      });
    })
  );

  router.patch(
    "/:id",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const userId = req.user!.id;
      const existing = await prisma.transaction.findFirst({
        where: { id: String(req.params.id), userId },
      });
      if (!existing) {
        res.status(404).json({ error: "Transaction not found" });
        return;
      }

      const body = txnUpdateSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { id: userId } });
      const baseCurrency = user?.currency ?? "INR";

      const nextCurrency = body.currency ?? existing.currency;
      const nextDesc = body.description !== undefined ? body.description : existing.description;
      const nextCategoryId = body.categoryId !== undefined ? body.categoryId : existing.categoryId;
      const rawAmount = body.amount ?? Number(existing.amount);
      const signedAmount =
        body.amount !== undefined || body.type !== undefined
          ? await normalizeSignedAmount(prisma, userId, rawAmount, body.type, nextCategoryId, nextDesc)
          : Number(existing.amount);
      const amountBase = convertCurrency(signedAmount, nextCurrency, baseCurrency);

      const updated = await prisma.transaction.update({
        where: { id: existing.id },
        data: {
          amount: signedAmount,
          currency: nextCurrency,
          amountBase,
          description: nextDesc,
          categoryId: nextCategoryId,
          ...(body.date ? { date: new Date(body.date) } : {}),
        },
        include: { category: true },
      });

      res.json({
        ...updated,
        amount: Number(updated.amount),
        amountBase: Number(updated.amountBase),
      });
    })
  );

  router.delete(
    "/:id",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const deleted = await prisma.transaction.deleteMany({
        where: { id: String(req.params.id), userId: req.user!.id },
      });
      if (deleted.count === 0) {
        res.status(404).json({ error: "Transaction not found" });
        return;
      }
      res.status(204).send();
    })
  );

  return router;
}
