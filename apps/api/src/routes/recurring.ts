import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../lib/errors.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { processRecurringRules } from "../worker.js";

const recurringSchema = z.object({
  pattern: z.string().trim().min(1).max(60),
  amount: z.number().positive(),
  currency: z.string().length(3).transform((s) => s.toUpperCase()).default("INR"),
  categoryId: z.string().nullable().optional(),
  description: z.string().trim().max(240).optional(),
  nextRun: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date"),
  active: z.boolean().optional(),
});

export function createRecurringRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const rules = await prisma.recurringRule.findMany({
        where: { userId: req.user!.id },
        orderBy: { nextRun: "asc" },
      });
      res.json(rules.map((r) => ({ ...r, amount: Number(r.amount) })));
    })
  );

  router.post(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const body = recurringSchema.parse(req.body);
      const rule = await prisma.recurringRule.create({
        data: {
          userId: req.user!.id,
          pattern: body.pattern,
          amount: body.amount,
          currency: body.currency,
          categoryId: body.categoryId ?? null,
          description: body.description ?? null,
          nextRun: new Date(body.nextRun),
          active: body.active ?? true,
        },
      });
      res.status(201).json({ ...rule, amount: Number(rule.amount) });
    })
  );

  router.patch(
    "/:id",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const existing = await prisma.recurringRule.findFirst({
        where: { id: String(req.params.id), userId: req.user!.id },
      });
      if (!existing) {
        res.status(404).json({ error: "Recurring rule not found" });
        return;
      }

      const body = recurringSchema.partial().parse(req.body);
      const updated = await prisma.recurringRule.update({
        where: { id: existing.id },
        data: {
          ...(body.pattern !== undefined ? { pattern: body.pattern } : {}),
          ...(body.amount !== undefined ? { amount: body.amount } : {}),
          ...(body.currency !== undefined ? { currency: body.currency } : {}),
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.nextRun !== undefined ? { nextRun: new Date(body.nextRun) } : {}),
          ...(body.active !== undefined ? { active: body.active } : {}),
        },
      });
      res.json({ ...updated, amount: Number(updated.amount) });
    })
  );

  router.delete(
    "/:id",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const deleted = await prisma.recurringRule.deleteMany({
        where: { id: String(req.params.id), userId: req.user!.id },
      });
      if (deleted.count === 0) {
        res.status(404).json({ error: "Recurring rule not found" });
        return;
      }
      res.status(204).send();
    })
  );

  router.post(
    "/run",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const processed = await processRecurringRules(prisma, req.user!.id);
      res.json({ processed });
    })
  );

  return router;
}
