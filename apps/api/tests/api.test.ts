import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";

function createInMemoryPrisma(): PrismaClient {
  let seq = 1;
  const nextId = () => `id_${seq++}`;

  const users: any[] = [];
  const categories: any[] = [];
  const transactions: any[] = [];
  const budgets: any[] = [];
  const recurringRules: any[] = [];
  const notifications: any[] = [];

  const mock: any = {
    user: {
      findUnique: async ({ where }: any) =>
        users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null,
      create: async ({ data }: any) => {
        const u = { id: nextId(), createdAt: new Date(), ...data };
        users.push(u);
        return u;
      },
      update: async ({ where, data }: any) => {
        const u = users.find((item) => item.id === where.id);
        Object.assign(u, data);
        return u;
      },
    },
    category: {
      createMany: async ({ data }: any) => {
        for (const item of data) {
          categories.push({ id: nextId(), ...item });
        }
        return { count: data.length };
      },
      findMany: async ({ where }: any) => categories.filter((c) => c.userId === where.userId),
      findFirst: async ({ where }: any) =>
        categories.find((c) => {
          if (where.userId && c.userId !== where.userId) return false;
          if (where.id && c.id !== where.id) return false;
          if (where.name?.equals && c.name.toLowerCase() !== where.name.equals.toLowerCase()) return false;
          return true;
        }) ?? null,
      create: async ({ data }: any) => {
        const c = { id: nextId(), ...data };
        categories.push(c);
        return c;
      },
      deleteMany: async ({ where }: any) => {
        const idx = categories.findIndex((c) => c.id === where.id && c.userId === where.userId);
        if (idx === -1) return { count: 0 };
        categories.splice(idx, 1);
        return { count: 1 };
      },
    },
    transaction: {
      findMany: async ({ where, skip = 0, take }: any) => {
        let res = transactions.filter((t) => {
          if (where.userId && t.userId !== where.userId) return false;
          if (where.categoryId && t.categoryId !== where.categoryId) return false;
          if (where.amountBase?.lt !== undefined && !(Number(t.amountBase) < where.amountBase.lt)) return false;
          if (where.amountBase?.gt !== undefined && !(Number(t.amountBase) > where.amountBase.gt)) return false;
          if (where.date?.gte && new Date(t.date) < where.date.gte) return false;
          if (where.date?.lt && !(new Date(t.date) < where.date.lt)) return false;
          if (where.date?.lte && new Date(t.date) > where.date.lte) return false;
          return true;
        });
        res = res.map((t) => ({
          ...t,
          category: categories.find((c) => c.id === t.categoryId) ?? null,
        }));
        if (typeof take === "number") return res.slice(skip, skip + take);
        return res;
      },
      count: async ({ where }: any) =>
        transactions.filter((t) => (!where.userId || t.userId === where.userId)).length,
      create: async ({ data }: any) => {
        const t = { id: nextId(), createdAt: new Date(), ...data };
        transactions.push(t);
        return {
          ...t,
          category: categories.find((c) => c.id === t.categoryId) ?? null,
        };
      },
      findFirst: async ({ where }: any) =>
        transactions.find((t) => t.id === where.id && t.userId === where.userId) ?? null,
      deleteMany: async ({ where }: any) => {
        const idx = transactions.findIndex((t) => t.id === where.id && t.userId === where.userId);
        if (idx === -1) return { count: 0 };
        transactions.splice(idx, 1);
        return { count: 1 };
      },
    },
    budget: {
      findMany: async ({ where }: any) =>
        budgets
          .filter((b) => b.userId === where.userId)
          .map((b) => ({
            ...b,
            category: categories.find((c) => c.id === b.categoryId) ?? null,
          })),
      create: async ({ data }: any) => {
        const b = { id: nextId(), createdAt: new Date(), ...data };
        budgets.push(b);
        return { ...b, category: categories.find((c) => c.id === b.categoryId) ?? null };
      },
      deleteMany: async ({ where }: any) => {
        const idx = budgets.findIndex((b) => b.id === where.id && b.userId === where.userId);
        if (idx === -1) return { count: 0 };
        budgets.splice(idx, 1);
        return { count: 1 };
      },
    },
    recurringRule: {
      findMany: async ({ where }: any) =>
        recurringRules
          .filter((r) => {
            if (where.userId && r.userId !== where.userId) return false;
            if (where.active !== undefined && r.active !== where.active) return false;
            if (where.nextRun?.lte && new Date(r.nextRun) > where.nextRun.lte) return false;
            return true;
          })
          .map((r) => ({ ...r, user: users.find((u) => u.id === r.userId) })),
      create: async ({ data }: any) => {
        const r = { id: nextId(), createdAt: new Date(), ...data };
        recurringRules.push(r);
        return r;
      },
      findFirst: async ({ where }: any) =>
        recurringRules.find((r) => r.id === where.id && r.userId === where.userId) ?? null,
      update: async ({ where, data }: any) => {
        const r = recurringRules.find((item) => item.id === where.id);
        Object.assign(r, data);
        return r;
      },
      deleteMany: async ({ where }: any) => {
        const idx = recurringRules.findIndex((r) => r.id === where.id && r.userId === where.userId);
        if (idx === -1) return { count: 0 };
        recurringRules.splice(idx, 1);
        return { count: 1 };
      },
    },
    notification: {
      findMany: async ({ where }: any) => notifications.filter((n) => n.userId === where.userId),
      findFirst: async ({ where }: any) =>
        notifications.find((n) => n.userId === where.userId && n.title.startsWith(where.title?.startsWith || "")) ??
        null,
      create: async ({ data }: any) => {
        const n = { id: nextId(), read: false, createdAt: new Date(), ...data };
        notifications.push(n);
        return n;
      },
      updateMany: async ({ where, data }: any) => {
        const item = notifications.find((n) => n.id === where.id && n.userId === where.userId);
        if (!item) return { count: 0 };
        Object.assign(item, data);
        return { count: 1 };
      },
    },
  };

  return mock as PrismaClient;
}

describe("Smart Expense Tracker API integration", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(createInMemoryPrisma());
  });

  it("supports health check, auth, auto-categorization, multi-currency, budgets, alerts, reports, CSV & OCR", async () => {
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body.status).toBe("ok");

    // Unauthorized access blocked
    const unauth = await request(app).get("/transactions");
    expect(unauth.status).toBe(401);

    // Register user
    const reg = await request(app).post("/auth/register").send({
      email: "alex@example.com",
      password: "password123",
      name: "Alex",
      currency: "INR",
    });
    expect(reg.status).toBe(201);
    const token = reg.body.token;
    expect(token).toBeTruthy();

    // Seeded categories exist
    const cats = await request(app).get("/categories").set("Authorization", `Bearer ${token}`);
    expect(cats.status).toBe(200);
    expect(cats.body.length).toBeGreaterThanOrEqual(6);

    const today = new Date().toISOString().slice(0, 10);

    // Set overall monthly budget of 1000 INR
    const bud = await request(app)
      .post("/budgets")
      .set("Authorization", `Bearer ${token}`)
      .send({
        period: "monthly",
        amount: 1000,
        currency: "INR",
        startOn: today,
      });
    expect(bud.status).toBe(201);

    // Add USD expense (10 USD -> 835 INR, >80% of 1000 INR budget) with Uber auto-categorization
    const txnRes = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 10,
        type: "EXPENSE",
        currency: "USD",
        date: today,
        description: "Uber airport trip",
      });
    expect(txnRes.status).toBe(201);
    expect(txnRes.body.amountBase).toBe(-835);
    expect(txnRes.body.category?.name).toBe("Transport");

    // Add income
    const incRes = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 5000,
        type: "INCOME",
        currency: "INR",
        date: today,
        description: "Monthly Salary",
      });
    expect(incRes.status).toBe(201);
    expect(incRes.body.amountBase).toBe(5000);

    // Budget alert notification should be triggered (>80% utilization)
    const notifRes = await request(app)
      .get("/notifications")
      .set("Authorization", `Bearer ${token}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.length).toBe(1);
    expect(notifRes.body[0].title).toContain("83.5%");

    // Report summary
    const reportRes = await request(app)
      .get("/reports/summary?period=month")
      .set("Authorization", `Bearer ${token}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.monthIncome).toBe(5000);
    expect(reportRes.body.monthSpend).toBe(835);
    expect(reportRes.body.net).toBe(4165);

    // CSV upload
    const csvContent = "date,description,amount,currency,type\n2026-12-01,Zomato dinner,250,INR,EXPENSE\n";
    const csvRes = await request(app)
      .post("/import/csv")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", Buffer.from(csvContent), "statement.csv");
    expect(csvRes.status).toBe(200);
    expect(csvRes.body.imported).toBe(1);

    // OCR stub
    const ocrRes = await request(app)
      .post("/import/ocr")
      .set("Authorization", `Bearer ${token}`)
      .attach("image", Buffer.from("fake-image"), "cafe-receipt.png");
    expect(ocrRes.status).toBe(200);
    expect(ocrRes.body.lines.length).toBeGreaterThan(0);
    expect(ocrRes.body.extracted.amount).toBe(189);

    // Recurring rule + run
    const pastDate = new Date(Date.now() - 86400_000).toISOString();
    const recCreate = await request(app)
      .post("/recurring")
      .set("Authorization", `Bearer ${token}`)
      .send({
        pattern: "monthly:1",
        amount: 200,
        currency: "INR",
        description: "Spotify Plan",
        nextRun: pastDate,
      });
    expect(recCreate.status).toBe(201);

    const recRun = await request(app)
      .post("/recurring/run")
      .set("Authorization", `Bearer ${token}`);
    expect(recRun.status).toBe(200);
    expect(recRun.body.processed).toBe(1);
  });
});
