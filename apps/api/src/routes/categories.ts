import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../lib/errors.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";

const categorySchema = z.object({
  name: z.string().trim().min(1).max(50),
  type: z.enum(["EXPENSE", "INCOME"]),
  icon: z.string().trim().max(40).optional(),
});

export function createCategoriesRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const categories = await prisma.category.findMany({
        where: { userId: req.user!.id },
        orderBy: [{ type: "asc" }, { name: "asc" }],
      });
      res.json(categories);
    })
  );

  router.post(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const body = categorySchema.parse(req.body);
      const category = await prisma.category.create({
        data: { ...body, userId: req.user!.id },
      });
      res.status(201).json(category);
    })
  );

  router.delete(
    "/:id",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const deleted = await prisma.category.deleteMany({
        where: { id: String(req.params.id), userId: req.user!.id },
      });
      if (deleted.count === 0) {
        res.status(404).json({ error: "Category not found" });
        return;
      }
      res.status(204).send();
    })
  );

  return router;
}
