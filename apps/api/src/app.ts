import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import type { PrismaClient } from "@prisma/client";
import { ZodError } from "zod";
import { getFxRates, SUPPORTED_CURRENCIES } from "./lib/fx.js";
import { requireAuth } from "./middleware/auth.js";
import { createAuthRouter } from "./routes/auth.js";
import { createBudgetsRouter } from "./routes/budgets.js";
import { createCategoriesRouter } from "./routes/categories.js";
import { createImportRouter } from "./routes/import.js";
import { createNotificationsRouter } from "./routes/notifications.js";
import { createRecurringRouter } from "./routes/recurring.js";
import { createReportsRouter } from "./routes/reports.js";
import { createTransactionsRouter } from "./routes/transactions.js";

export function createApp(prisma: PrismaClient) {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  if (process.env.NODE_ENV !== "test") {
    app.use(morgan("dev"));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", currencies: SUPPORTED_CURRENCIES });
  });

  app.get("/fx/rates", (_req, res) => {
    res.json({ base: "USD", rates: getFxRates() });
  });

  app.use("/auth", authLimiter, createAuthRouter(prisma));
  app.use("/categories", requireAuth, createCategoriesRouter(prisma));
  app.use("/transactions", requireAuth, createTransactionsRouter(prisma));
  app.use("/budgets", requireAuth, createBudgetsRouter(prisma));
  app.use("/import", requireAuth, createImportRouter(prisma));
  app.use("/reports", requireAuth, createReportsRouter(prisma));
  app.use("/recurring", requireAuth, createRecurringRouter(prisma));
  app.use("/notifications", requireAuth, createNotificationsRouter(prisma));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: "validation_error", details: err.flatten() });
      return;
    }
    const message = err instanceof Error ? err.message : "internal_error";
    if (message === "Not allowed by CORS") {
      res.status(403).json({ error: message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "internal_server_error" });
  });

  return app;
}
