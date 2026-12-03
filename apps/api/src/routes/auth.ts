import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { asyncHandler } from "../lib/errors.js";
import { seedDefaultCategories } from "../lib/categorize.js";
import { SUPPORTED_CURRENCIES } from "../lib/fx.js";
import { getJwtSecret, requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().trim().min(1).max(80).optional(),
  currency: z
    .string()
    .length(3)
    .transform((s) => s.toUpperCase())
    .refine((c) => SUPPORTED_CURRENCIES.includes(c), "Unsupported currency")
    .optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const updateMeSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  currency: z
    .string()
    .length(3)
    .transform((s) => s.toUpperCase())
    .refine((c) => SUPPORTED_CURRENCIES.includes(c), "Unsupported currency")
    .optional(),
});

function signUserToken(user: { id: string; email: string }): string {
  return jwt.sign({ id: user.id, email: user.email }, getJwtSecret(), { expiresIn: "7d" });
}

function sanitizeUser(user: { id: string; email: string; name: string | null; currency: string }) {
  return { id: user.id, email: user.email, name: user.name, currency: user.currency };
}

export function createAuthRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post(
    "/register",
    asyncHandler(async (req, res) => {
      const body = registerSchema.parse(req.body);
      const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
      if (existing) {
        res.status(409).json({ error: "Email already registered" });
        return;
      }

      const passwordHash = await bcrypt.hash(body.password, 10);
      const user = await prisma.user.create({
        data: {
          email: body.email.toLowerCase(),
          password: passwordHash,
          name: body.name ?? null,
          currency: body.currency ?? "INR",
        },
      });

      await seedDefaultCategories(prisma, user.id);

      const token = signUserToken(user);
      res.status(201).json({ token, user: sanitizeUser(user) });
    })
  );

  router.post(
    "/login",
    asyncHandler(async (req, res) => {
      const body = loginSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
      if (!user || !(await bcrypt.compare(body.password, user.password))) {
        res.status(401).json({ error: "invalid credentials" });
        return;
      }
      const token = signUserToken(user);
      res.json({ token, user: sanitizeUser(user) });
    })
  );

  router.get(
    "/me",
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      res.json({ user: sanitizeUser(user) });
    })
  );

  router.patch(
    "/me",
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const body = updateMeSchema.parse(req.body);
      const user = await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.currency !== undefined ? { currency: body.currency } : {}),
        },
      });
      res.json({ user: sanitizeUser(user) });
    })
  );

  return router;
}
