/**
 * Single source of truth for category labels and colors.
 * Do not duplicate this list or hardcode colors in components.
 */

import type { Transaction } from "@/lib/types"
import type { CategoryIconKey } from "@/constants/category-icons"

/** Unknown / legacy strings — neutral gray per product spec */
export const FALLBACK_CATEGORY_COLOR = "#888888"
export const FALLBACK_CATEGORY_ICON: CategoryIconKey = "ellipsis"

export const EXPENSE_CATEGORIES = [
  { name: "Bills & Utilities", key: "bills", color: "#FF6B6B", icon: "receipt" },
  { name: "Rent / Housing", key: "rent", color: "#F06595", icon: "home" },
  { name: "Groceries", key: "groceries", color: "#51CF66", icon: "cart" },
  { name: "Transport", key: "transport", color: "#C9A87C", icon: "bus" },
  { name: "Food & Dining", key: "food_dining", color: "#E8957A", icon: "utensils" },
  { name: "Shopping", key: "shopping", color: "#7BA8BE", icon: "bag" },
  { name: "Personal Care", key: "personal_care", color: "#B89FC9", icon: "sparkles" },
  { name: "Medical / Healthcare", key: "medical", color: "#6BA8C4", icon: "heart-pulse" },
  { name: "Education", key: "education", color: "#8A9FD4", icon: "graduation" },
  { name: "Work Expenses", key: "work", color: "#A3B58A", icon: "briefcase" },
  { name: "Entertainment", key: "entertainment", color: "#D4B85C", icon: "clapperboard" },
  { name: "Travel", key: "travel", color: "#5DA9A3", icon: "plane" },
  { name: "Family Support", key: "family", color: "#D4A89A", icon: "users" },
  { name: "Debt / Loans", key: "debt", color: "#9A8B8E", icon: "landmark" },
  { name: "Miscellaneous", key: "misc", color: "#A89F91", icon: "ellipsis" },
  { name: "Pets", key: "pets", color: "#E07A5F", icon: "paw" },
  { name: "Gifts & Celebrations", key: "gifts_celebrations", color: "#F4A261", icon: "gift" },
  { name: "Charity / Donations", key: "charity", color: "#2A9D8F", icon: "hand-heart" },
  { name: "Subscriptions", key: "subscriptions", color: "#9B5DE5", icon: "repeat" },
  { name: "Fitness & Wellness", key: "fitness", color: "#00BBF9", icon: "dumbbell" },
  { name: "Home & Furniture", key: "home_furniture", color: "#BC6C25", icon: "sofa" },
  { name: "Electronics & Technology", key: "electronics", color: "#4D96FF", icon: "laptop" },
  { name: "Insurance", key: "insurance", color: "#577590", icon: "shield" },
  { name: "Taxes & Bank Fees", key: "taxes_fees", color: "#6D6875", icon: "receipt-text" },
  { name: "Hobbies & Recreation", key: "hobbies", color: "#F72585", icon: "palette" },
] as const

/**
 * Income categories — greens / blues / teals. One fixed color per name.
 * (#26A69A was duplicated for Rental vs Reimbursements in the brief; Reimbursements uses #009688.)
 */
export const INCOME_CATEGORIES = [
  { name: "Salary", key: "salary", color: "#4CAF50", icon: "wallet" },
  { name: "Business Income", key: "business_income", color: "#2ECC71", icon: "building" },
  { name: "Freelance / Side Hustle", key: "freelance", color: "#00C853", icon: "laptop" },
  { name: "Investments", key: "investments", color: "#00ACC1", icon: "trending-up" },
  { name: "Rental Income", key: "rental_income", color: "#26A69A", icon: "house" },
  { name: "Profit / Returns", key: "profit_returns", color: "#43A047", icon: "piggy" },
  { name: "Family Support", key: "family_support_income", color: "#7CB342", icon: "heart" },
  { name: "Gifts Received", key: "gifts_received", color: "#66BB6A", icon: "gift" },
  { name: "Refunds", key: "refunds", color: "#26C6DA", icon: "undo" },
  { name: "Cashback / Rewards", key: "cashback_rewards", color: "#29B6F6", icon: "percent-badge" },
  { name: "Reimbursements", key: "reimbursements", color: "#009688", icon: "banknote" },
  { name: "Miscellaneous", key: "misc_income", color: "#90A4AE", icon: "ellipsis" },
  { name: "Bonus / Commission", key: "bonus_commission", color: "#1B9E77", icon: "award" },
  { name: "Scholarship / Stipend", key: "scholarship", color: "#5C6BC0", icon: "book" },
  { name: "Pension / Benefits", key: "pension", color: "#00897B", icon: "landmark" },
  { name: "Personal Item Sales", key: "personal_sales", color: "#8D6E63", icon: "tag" },
  { name: "Interest / Dividends", key: "interest_dividends", color: "#039BE5", icon: "percent" },
] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number]
export type DefaultCategory = ExpenseCategory | IncomeCategory

const EXPENSE_BY_NAME_LOWER = new Map(
  EXPENSE_CATEGORIES.map((c) => [c.name.toLowerCase(), c] as const)
)
const INCOME_BY_NAME_LOWER = new Map(
  INCOME_CATEGORIES.map((c) => [c.name.toLowerCase(), c] as const)
)

/** Legacy expense-only aliases (stored strings → canonical expense name). */
const LEGACY_EXPENSE: Record<string, string> = {
  food: "Food & Dining",
  bills: "Bills & Utilities",
  bill: "Bills & Utilities",
  "bills & utilities": "Bills & Utilities",
  rent: "Rent / Housing",
  housing: "Rent / Housing",
  groceries: "Groceries",
  grocery: "Groceries",
  transport: "Transport",
  shopping: "Shopping",
  entertainment: "Entertainment",
  medical: "Medical / Healthcare",
  healthcare: "Medical / Healthcare",
  education: "Education",
  work: "Work Expenses",
  travel: "Travel",
  family: "Family Support",
  debt: "Debt / Loans",
  loans: "Debt / Loans",
  misc: "Miscellaneous",
  miscellaneous: "Miscellaneous",
  other: "Miscellaneous",
  personal: "Personal Care",
  "personal care": "Personal Care",
  pets: "Pets",
  pet: "Pets",
  gifts: "Gifts & Celebrations",
  "gifts & celebrations": "Gifts & Celebrations",
  charity: "Charity / Donations",
  donations: "Charity / Donations",
  subscription: "Subscriptions",
  subscriptions: "Subscriptions",
  fitness: "Fitness & Wellness",
  wellness: "Fitness & Wellness",
  furniture: "Home & Furniture",
  electronics: "Electronics & Technology",
  technology: "Electronics & Technology",
  insurance: "Insurance",
  taxes: "Taxes & Bank Fees",
  "bank fees": "Taxes & Bank Fees",
  hobbies: "Hobbies & Recreation",
}

/**
 * Legacy income-only aliases. Old app used a single "Income" label — map to Miscellaneous (income).
 */
const LEGACY_INCOME: Record<string, string> = {
  income: "Miscellaneous",
  bonus: "Bonus / Commission",
  commission: "Bonus / Commission",
  scholarship: "Scholarship / Stipend",
  stipend: "Scholarship / Stipend",
  pension: "Pension / Benefits",
  benefits: "Pension / Benefits",
  interest: "Interest / Dividends",
  dividends: "Interest / Dividends",
}

/**
 * When transaction type is unknown, shared short keys prefer expense where unambiguous.
 */
const LEGACY_SHARED: Record<string, string> = {
  ...LEGACY_EXPENSE,
}

/**
 * Resolve stored category string to canonical label for display + grouping.
 * Pass `type` whenever available so names shared between expense/income lists resolve correctly.
 * Unknown / custom labels are returned trimmed as stored so historical associations stay intact.
 */
export function resolveCanonicalCategoryName(
  raw: string,
  type?: Transaction["type"]
): string {
  const t = raw.trim()
  if (!t) return "Miscellaneous"

  const lower = t.toLowerCase()

  if (type === "expense") {
    if (LEGACY_EXPENSE[lower]) return LEGACY_EXPENSE[lower]
    const hit = EXPENSE_BY_NAME_LOWER.get(lower)
    if (hit) return hit.name
    return t
  }

  if (type === "income") {
    if (LEGACY_INCOME[lower]) return LEGACY_INCOME[lower]
    const hit = INCOME_BY_NAME_LOWER.get(lower)
    if (hit) return hit.name
    return t
  }

  if (LEGACY_SHARED[lower]) return LEGACY_SHARED[lower]
  const exp = EXPENSE_BY_NAME_LOWER.get(lower)
  if (exp) return exp.name
  const inc = INCOME_BY_NAME_LOWER.get(lower)
  if (inc) return inc.name
  return t
}

export function getDefaultCategory(
  categoryLabel: string,
  type: Transaction["type"]
): DefaultCategory | undefined {
  const canonical = resolveCanonicalCategoryName(categoryLabel, type)
  const lower = canonical.toLowerCase()
  if (type === "expense") {
    return EXPENSE_CATEGORIES.find((c) => c.name.toLowerCase() === lower)
  }
  return INCOME_CATEGORIES.find((c) => c.name.toLowerCase() === lower)
}

/**
 * Color for dots, charts, selectors — always from config. `type` disambiguates shared names
 * (e.g. "Family Support", "Miscellaneous") between expense and income lists.
 */
export function getCategoryColor(
  categoryLabel: string,
  type: Transaction["type"]
): string {
  return getDefaultCategory(categoryLabel, type)?.color ?? FALLBACK_CATEGORY_COLOR
}

export function getCategoryIcon(
  categoryLabel: string,
  type: Transaction["type"]
): CategoryIconKey {
  return getDefaultCategory(categoryLabel, type)?.icon ?? FALLBACK_CATEGORY_ICON
}

export function isExpenseCategoryName(name: string): boolean {
  return EXPENSE_CATEGORIES.some((c) => c.name === name)
}

export function isIncomeCategoryName(name: string): boolean {
  return INCOME_CATEGORIES.some((c) => c.name === name)
}

export function defaultCategoriesForType(type: Transaction["type"]) {
  return type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
}
