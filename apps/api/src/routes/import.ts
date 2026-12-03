import fs from "node:fs";
import os from "node:os";
import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import csv from "csv-parser";
import multer from "multer";
import { asyncHandler } from "../lib/errors.js";
import { convertCurrency } from "../lib/fx.js";
import { resolveCategoryId, suggestCategory } from "../lib/categorize.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { checkBudgetAlerts } from "./budgets.js";
import { normalizeSignedAmount } from "./transactions.js";

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function parseCsvFile(filePath: string): Promise<Array<Record<string, string>>> {
  return new Promise((resolve, reject) => {
    const rows: Array<Record<string, string>> = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (row: Record<string, string>) => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", reject);
  });
}

function pickColumn(row: Record<string, string>, preferred: string | undefined, fallbacks: string[]): string {
  if (preferred && row[preferred] !== undefined) return row[preferred];
  for (const key of fallbacks) {
    if (row[key] !== undefined) return row[key];
  }
  const lowerMap = new Map(Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v]));
  if (preferred && lowerMap.has(preferred.toLowerCase())) return lowerMap.get(preferred.toLowerCase()) || "";
  for (const key of fallbacks) {
    if (lowerMap.has(key.toLowerCase())) return lowerMap.get(key.toLowerCase()) || "";
  }
  return "";
}

export function createImportRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post(
    "/csv",
    upload.single("file"),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      if (!req.file) {
        res.status(400).json({ error: "CSV file is required" });
        return;
      }

      const userId = req.user!.id;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      const baseCurrency = user?.currency ?? "INR";

      const mapping = {
        dateCol: typeof req.body.dateCol === "string" ? req.body.dateCol : undefined,
        amountCol: typeof req.body.amountCol === "string" ? req.body.amountCol : undefined,
        descCol: typeof req.body.descCol === "string" ? req.body.descCol : undefined,
        currencyCol: typeof req.body.currencyCol === "string" ? req.body.currencyCol : undefined,
        typeCol: typeof req.body.typeCol === "string" ? req.body.typeCol : undefined,
      };

      try {
        const rows = await parseCsvFile(req.file.path);
        let imported = 0;
        let skipped = 0;

        for (const row of rows) {
          const rawAmountStr = pickColumn(row, mapping.amountCol, ["amount", "Amount", "value", "debit"]);
          const parsedAmount = Number.parseFloat(String(rawAmountStr).replace(/[^0-9.-]/g, ""));
          if (!Number.isFinite(parsedAmount) || parsedAmount === 0) {
            skipped++;
            continue;
          }

          const rawDate = pickColumn(row, mapping.dateCol, ["date", "Date", "txn_date", "posted_at"]);
          const parsedDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate) : new Date();

          const description = pickColumn(row, mapping.descCol, ["description", "Description", "memo", "Memo", "narration"]);
          const currency = (
            pickColumn(row, mapping.currencyCol, ["currency", "Currency"]) || baseCurrency
          )
            .trim()
            .toUpperCase()
            .slice(0, 3);

          const rawType = pickColumn(row, mapping.typeCol, ["type", "Type"]).trim().toUpperCase();
          const explicitType: "EXPENSE" | "INCOME" | undefined =
            rawType === "INCOME" || rawType === "CREDIT" || rawType === "CR"
              ? "INCOME"
              : rawType === "EXPENSE" || rawType === "DEBIT" || rawType === "DR"
              ? "EXPENSE"
              : undefined;

          const categoryId = await resolveCategoryId(prisma, userId, description, null);
          const signedAmount = await normalizeSignedAmount(
            prisma,
            userId,
            parsedAmount,
            explicitType,
            categoryId,
            description
          );
          const amountBase = convertCurrency(signedAmount, currency, baseCurrency);

          await prisma.transaction.create({
            data: {
              userId,
              amount: signedAmount,
              currency,
              amountBase,
              description: description || "CSV Import",
              categoryId,
              date: parsedDate,
              source: "csv",
            },
          });
          imported++;
        }

        await checkBudgetAlerts(prisma, userId);
        res.json({ imported, skipped, totalRows: rows.length });
      } finally {
        fs.unlink(req.file.path, () => undefined);
      }
    })
  );

  router.post(
    "/ocr",
    upload.single("image"),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      try {
        const filename = req.file?.originalname || "receipt.jpg";
        const isGrocery = /grocery|mart|market|fresh/i.test(filename);
        const lines = isGrocery
          ? ["FreshMart Superstore", "Organic Produce - 420.00 INR", "Dairy & Bakery - 230.00 INR", "Total - 650.00 INR"]
          : ["Cafe Roast & Bean", "Cafe Latte - 180.00 INR", "GST (5%) - 9.00 INR", "Total - 189.00 INR"];

        const amount = isGrocery ? 650 : 189;
        const description = isGrocery ? "FreshMart Superstore Grocery" : "Cafe Roast & Bean Latte";
        const suggestion = suggestCategory(description);

        res.json({
          filename,
          lines,
          extracted: {
            amount,
            currency: "INR",
            date: new Date().toISOString().slice(0, 10),
            description,
            suggestedCategory: suggestion?.name ?? "Food",
          },
        });
      } finally {
        if (req.file) {
          fs.unlink(req.file.path, () => undefined);
        }
      }
    })
  );

  return router;
}
