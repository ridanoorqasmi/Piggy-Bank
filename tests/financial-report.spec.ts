import { describe, it, expect } from "vitest"
import { buildFinancialReport, validateDateRange } from "@/lib/financial-report"
import { detectInternalTransferIds } from "@/lib/transfer-detection"
import type { Account, Transaction } from "@/lib/types"

function account(id: string, originalAmount = 0, name = id): Account {
  return {
    id,
    name,
    type: "spending",
    balance: 0,
    originalAmount,
    totalSpend: 0,
    color: "#000",
  }
}

function tx(
  partial: Partial<Transaction> & Pick<Transaction, "amount" | "type" | "date">
): Transaction {
  return {
    id: partial.id ?? `t-${Math.random()}`,
    accountId: partial.accountId ?? "a1",
    category: partial.category ?? "Miscellaneous",
    description: partial.description ?? "test",
    date: partial.date,
    amount: partial.amount,
    type: partial.type,
  }
}

describe("validateDateRange", () => {
  it("rejects from after to", () => {
    expect(validateDateRange("2025-02-01", "2025-01-01")).toBeTruthy()
  })
  it("accepts inclusive valid range", () => {
    expect(validateDateRange("2025-01-01", "2025-01-31")).toBeNull()
  })
})

describe("transfer detection", () => {
  it("pairs same-day opposite types across accounts", () => {
    const txs = [
      tx({ id: "e1", accountId: "a1", type: "expense", amount: 500, date: "2025-03-01" }),
      tx({ id: "i1", accountId: "a2", type: "income", amount: 500, date: "2025-03-01" }),
    ]
    const ids = detectInternalTransferIds(txs)
    expect(ids.has("e1")).toBe(true)
    expect(ids.has("i1")).toBe(true)
  })

  it("matches transfer keyword in description", () => {
    const txs = [
      tx({
        id: "t1",
        type: "income",
        amount: 100,
        date: "2025-01-01",
        description: "Emergency Transfer",
      }),
    ]
    expect(detectInternalTransferIds(txs).has("t1")).toBe(true)
  })
})

describe("buildFinancialReport", () => {
  const accounts = [
    account("a1", 1000, "Checking"),
    account("a2", 500, "Savings"),
  ]

  it("totals income and expense in period excluding transfers", () => {
    const transactions = [
      tx({ accountId: "a1", type: "income", amount: 2000, date: "2025-06-10", category: "Salary" }),
      tx({ accountId: "a1", type: "expense", amount: 300, date: "2025-06-12", category: "Groceries" }),
      tx({ id: "te", accountId: "a1", type: "expense", amount: 400, date: "2025-06-15" }),
      tx({ id: "ti", accountId: "a2", type: "income", amount: 400, date: "2025-06-15" }),
    ]
    const report = buildFinancialReport({
      accounts,
      transactions,
      from: "2025-06-01",
      to: "2025-06-30",
      accountIds: "all",
      typeFilter: "both",
    })
    expect(report.totalIncome).toBe(2000)
    expect(report.totalExpense).toBe(300)
    expect(report.netCashFlow).toBe(1700)
    expect(report.transferCount).toBe(2)
  })

  it("includes boundary dates", () => {
    const transactions = [
      tx({ accountId: "a1", type: "expense", amount: 10, date: "2025-01-01" }),
      tx({ accountId: "a1", type: "expense", amount: 20, date: "2025-01-31" }),
      tx({ accountId: "a1", type: "expense", amount: 99, date: "2025-02-01" }),
    ]
    const report = buildFinancialReport({
      accounts: [accounts[0]],
      transactions,
      from: "2025-01-01",
      to: "2025-01-31",
      accountIds: "all",
      typeFilter: "both",
    })
    expect(report.totalExpense).toBe(30)
    expect(report.transactions).toHaveLength(2)
  })

  it("opening and closing balances use full history", () => {
    const transactions = [
      tx({ accountId: "a1", type: "income", amount: 500, date: "2025-04-01" }),
      tx({ accountId: "a1", type: "expense", amount: 100, date: "2025-05-15" }),
    ]
    const report = buildFinancialReport({
      accounts: [accounts[0]],
      transactions,
      from: "2025-05-01",
      to: "2025-05-31",
      accountIds: "all",
      typeFilter: "both",
    })
    expect(report.openingBalance).toBe(1500)
    expect(report.closingBalance).toBe(1400)
    expect(report.totalIncome).toBe(0)
    expect(report.totalExpense).toBe(100)
  })

  it("filters by account and transaction type", () => {
    const transactions = [
      tx({ accountId: "a1", type: "income", amount: 100, date: "2025-07-01" }),
      tx({ accountId: "a2", type: "expense", amount: 50, date: "2025-07-02" }),
    ]
    const report = buildFinancialReport({
      accounts,
      transactions,
      from: "2025-07-01",
      to: "2025-07-31",
      accountIds: ["a2"],
      typeFilter: "expense",
    })
    expect(report.totalIncome).toBe(0)
    expect(report.totalExpense).toBe(50)
    expect(report.transactions).toHaveLength(1)
    expect(report.transactions[0].accountId).toBe("a2")
  })

  it("computes savings rate and top category", () => {
    const transactions = [
      tx({ accountId: "a1", type: "income", amount: 1000, date: "2025-08-01", category: "Salary" }),
      tx({ accountId: "a1", type: "expense", amount: 200, date: "2025-08-02", category: "Groceries" }),
      tx({ accountId: "a1", type: "expense", amount: 100, date: "2025-08-03", category: "Transport" }),
    ]
    const report = buildFinancialReport({
      accounts: [accounts[0]],
      transactions,
      from: "2025-08-01",
      to: "2025-08-31",
      accountIds: "all",
      typeFilter: "both",
    })
    expect(report.insights.highestSpendingCategory).toBe("Groceries")
    expect(report.insights.savingsRate).toBeCloseTo(70, 5)
    expect(report.insights.largestExpense?.amount).toBe(200)
  })
})