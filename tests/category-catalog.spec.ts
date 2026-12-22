import { describe, expect, it } from "vitest"
import {
  getCatalogColor,
  listPickerCategories,
  resolveCategoryLabel,
  validateCategoryName,
} from "@/lib/category-catalog"
import { buildFinancialReport } from "@/lib/financial-report"
import type { Account, CustomCategory, Transaction } from "@/lib/types"
import { FALLBACK_CATEGORY_COLOR } from "@/constants/categories"

const coffee: CustomCategory = {
  id: "c1",
  key: "custom_coffee",
  name: "Coffee",
  type: "expense",
  color: "#C9A87C",
  icon: "coffee",
  archived: false,
}

const archivedHobby: CustomCategory = {
  id: "c2",
  key: "custom_hobby",
  name: "Old Hobby",
  type: "expense",
  color: "#F72585",
  icon: "palette",
  archived: true,
}

describe("validateCategoryName", () => {
  it("rejects default names and aliases", () => {
    expect(validateCategoryName("Pets", "expense", [])).toBeTruthy()
    expect(validateCategoryName("food", "expense", [])).toBeTruthy()
    expect(validateCategoryName("Salary", "income", [])).toBeTruthy()
  })

  it("allows the same label on the opposite type", () => {
    expect(validateCategoryName("Pets", "income", [])).toBeNull()
  })

  it("rejects duplicate custom names case-insensitively", () => {
    expect(validateCategoryName("coffee", "expense", [coffee])).toBeTruthy()
  })

  it("rejects names already used by archived custom categories", () => {
    expect(validateCategoryName("Old Hobby", "expense", [archivedHobby])).toMatch(
      /archived/i
    )
  })
})

describe("catalog lookup", () => {
  it("resolves custom names and colors without rewriting history", () => {
    expect(resolveCategoryLabel("Coffee", "expense", [coffee])).toBe("Coffee")
    expect(getCatalogColor("Coffee", "expense", [coffee])).toBe("#C9A87C")
    expect(resolveCategoryLabel("food", "expense", [coffee])).toBe("Food & Dining")
  })

  it("falls back for unknown historical labels", () => {
    expect(resolveCategoryLabel("Legacy Label", "expense", [coffee])).toBe(
      "Legacy Label"
    )
    expect(getCatalogColor("Legacy Label", "expense", [coffee])).toBe(
      FALLBACK_CATEGORY_COLOR
    )
  })

  it("hides archived custom categories unless currently selected", () => {
    const hidden = listPickerCategories("expense", [coffee, archivedHobby])
    expect(hidden.some((c) => c.name === "Old Hobby")).toBe(false)
    const shown = listPickerCategories("expense", [coffee, archivedHobby], "Old Hobby")
    expect(shown.some((c) => c.name === "Old Hobby")).toBe(true)
    expect(hidden.some((c) => c.name === "Pets")).toBe(true)
    expect(hidden.some((c) => c.name === "Coffee")).toBe(true)
  })
})

describe("reports use custom category colors", () => {
  it("groups custom expense categories in PDF report data", () => {
    const account: Account = {
      id: "a1",
      name: "Checking",
      type: "spending",
      balance: 0,
      originalAmount: 0,
      totalSpend: 0,
      color: "#000",
    }
    const transactions: Transaction[] = [
      {
        id: "t1",
        accountId: "a1",
        category: "Coffee",
        description: "Latte",
        amount: 12,
        date: "2025-06-02",
        type: "expense",
      },
    ]
    const report = buildFinancialReport({
      accounts: [account],
      transactions,
      from: "2025-06-01",
      to: "2025-06-30",
      accountIds: "all",
      typeFilter: "both",
      customCategories: [coffee],
    })
    expect(report.expenseByCategory[0]?.name).toBe("Coffee")
    expect(report.expenseByCategory[0]?.color).toBe("#C9A87C")
    expect(report.totalExpense).toBe(12)
  })
})
