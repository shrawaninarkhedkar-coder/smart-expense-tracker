import type { PrismaClient } from "@prisma/client";

interface CategoryRule {
  keywords: string[];
  category: string;
  type: "EXPENSE" | "INCOME";
}

const RULES: CategoryRule[] = [
  {
    keywords: ["uber", "ola", "lyft", "metro", "bus", "fuel", "petrol", "diesel", "train", "flight", "taxi", "parking"],
    category: "Transport",
    type: "EXPENSE",
  },
  {
    keywords: ["zomato", "swiggy", "cafe", "coffee", "latte", "restaurant", "starbucks", "mcdonald", "pizza", "grocery", "supermarket", "bakery", "dining"],
    category: "Food",
    type: "EXPENSE",
  },
  {
    keywords: ["amazon", "flipkart", "myntra", "ikea", "mall", "store", "clothing", "electronics"],
    category: "Shopping",
    type: "EXPENSE",
  },
  {
    keywords: ["rent", "mortgage", "electricity", "water", "internet", "wifi", "broadband", "utility", "maintenance"],
    category: "Housing",
    type: "EXPENSE",
  },
  {
    keywords: ["netflix", "spotify", "prime", "youtube", "icloud", "gym", "subscription", "saas"],
    category: "Subscriptions",
    type: "EXPENSE",
  },
  {
    keywords: ["pharmacy", "hospital", "clinic", "doctor", "medical", "medicine", "dental"],
    category: "Healthcare",
    type: "EXPENSE",
  },
  {
    keywords: ["salary", "payroll", "paycheck", "stipend", "bonus"],
    category: "Salary",
    type: "INCOME",
  },
  {
    keywords: ["freelance", "consulting", "invoice", "dividend", "interest", "refund", "cashback"],
    category: "Other Income",
    type: "INCOME",
  },
];

export const DEFAULT_CATEGORIES: Array<{ name: string; type: "EXPENSE" | "INCOME"; icon: string }> = [
  { name: "Food", type: "EXPENSE", icon: "utensils" },
  { name: "Transport", type: "EXPENSE", icon: "car" },
  { name: "Shopping", type: "EXPENSE", icon: "shopping-bag" },
  { name: "Housing", type: "EXPENSE", icon: "home" },
  { name: "Subscriptions", type: "EXPENSE", icon: "repeat" },
  { name: "Healthcare", type: "EXPENSE", icon: "heart-pulse" },
  { name: "Salary", type: "INCOME", icon: "wallet" },
  { name: "Other Income", type: "INCOME", icon: "trending-up" },
];

export function suggestCategory(description?: string | null): { name: string; type: "EXPENSE" | "INCOME" } | null {
  const normalized = (description || "").toLowerCase();
  if (!normalized) return null;

  // Score rules by keyword hits for deterministic lightweight classification
  let bestMatch: { name: string; type: "EXPENSE" | "INCOME"; score: number } | null = null;
  for (const rule of RULES) {
    const hits = rule.keywords.filter((kw) => normalized.includes(kw)).length;
    if (hits > 0 && (!bestMatch || hits > bestMatch.score)) {
      bestMatch = { name: rule.category, type: rule.type, score: hits };
    }
  }
  return bestMatch ? { name: bestMatch.name, type: bestMatch.type } : null;
}

export async function resolveCategoryId(
  prisma: PrismaClient,
  userId: string,
  description?: string | null,
  explicitCategoryId?: string | null
): Promise<string | null> {
  if (explicitCategoryId) return explicitCategoryId;
  const suggestion = suggestCategory(description);
  if (!suggestion) return null;

  const existing = await prisma.category.findFirst({
    where: {
      userId,
      name: { equals: suggestion.name, mode: "insensitive" },
    },
  });
  return existing ? existing.id : null;
}

export async function seedDefaultCategories(prisma: PrismaClient, userId: string): Promise<void> {
  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({ ...c, userId })),
    skipDuplicates: true,
  });
}
