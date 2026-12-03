import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler } from "../lib/errors.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";

export function createNotificationsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const items = await prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      });
      res.json(items);
    })
  );

  router.patch(
    "/:id/read",
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const updated = await prisma.notification.updateMany({
        where: { id: String(req.params.id), userId: req.user!.id },
        data: { read: true },
      });
      if (updated.count === 0) {
        res.status(404).json({ error: "Notification not found" });
        return;
      }
      res.json({ read: true });
    })
  );

  return router;
}
