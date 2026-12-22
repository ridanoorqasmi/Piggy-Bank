import {
  getCatalogColor,
  resolveCategoryLabel,
} from "@/lib/category-catalog"
import { calculateAccountFinancials } from "@/lib/account-financials"
import {
  detectInternalTransferIds,
  isInternalTransfer,
} from "@/lib/transfer-detection"
import type { Account, CustomCategory, Transaction } from "@/lib/types"
import {
  endOfMonth,
  endOfYear,
  format,
  startOfMonth,
  startOfYear,
  subMonths,
} from "date-fns"

export type DateRangePreset = "this-month" | "last-month" | "this-year" | "custom"

export type ReportTypeFilter = "both" | "income" | "expense"

export interface ReportDateRange {
  from: string
  to: string
}

export interface CategoryBreakdownRow {
  name: string
  amount: number
  percentage: number
  color: string
}

export interface AccountSummaryRow {
  accountId: string
  accountName: string
  openingBalance: number
  periodIncome: number
  periodExpense: number
  closingBalance: number
}

export interface ReportTransactionRow {
  id: string
  date: string
  accountId: string
  accountName: string
  category: string
  description: string
  type: Transaction["type"]
  amount: number
  isTransfer: boolean
}

export interface FinancialInsights {
  highestSpendingCategory: string | null
  largestExpense: { amount: number; description: string; date: string } | null
  savingsRate: number | null
}

export interface FinancialReport {
  period: ReportDateRange
  periodLabel: string
  totalIncome: number
  totalExpense: number
  netCashFlow: number
  openingBalance: number
  closingBalance: number
  incomeByCategory: CategoryBreakdownRow[]
  expenseByCategory: CategoryBreakdownRow[]
  accountSummaries: AccountSummaryRow[]
  transactions: ReportTransactionRow[]
  insights: FinancialInsights
  transferCount: number
}

export interface BuildFinancialReportInput {
  accounts: Account[]
  transactions: Transaction[]
  from: string
  to: string
  accountIds: string[] | "all"
  typeFilter: ReportTypeFilter
  customCategories?: CustomCategory[]
}

export function formatIsoDateLocal(date: Date): string {
  return format(date, "yyyy-MM-dd")
}

export function getPresetDateRange(preset: DateRangePreset, now = new Date()): ReportDateRange {
  switch (preset) {
    case "this-month":
      return {
        from: formatIsoDateLocal(startOfMonth(now)),
        to: formatIsoDateLocal(endOfMonth(now)),
      }
    case "last-month": {
      const last = subMonths(now, 1)
      return {
        from: formatIsoDateLocal(startOfMonth(last)),
        to: formatIsoDateLocal(endOfMonth(last)),
      }
    }
    case "this-year":
      return {
        from: formatIsoDateLocal(startOfYear(now)),
        to: formatIsoDateLocal(endOfYear(now)),
      }
    default:
      return getPresetDateRange("this-month", now)
  }
}

export function formatPeriodLabel(from: string, to: string): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number)
    return new Date(y, m - 1, d)
  }
  const fromD = parse(from)
  const toD = parse(to)
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  const fmtShort = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  const fmtFull = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  if (from === to) return fmtFull(fromD)
  if (sameYear) {
    return `${fmtShort(fromD)} – ${fmtFull(toD)}`
  }
  return `${fmtFull(fromD)} – ${fmtFull(toD)}`
}

export function validateDateRange(from: string, to: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return "Enter valid dates (YYYY-MM-DD)."
  }
  if (from > to) return "From date must be on or before To date."
  return null
}

function inClosedRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to
}

function beforeDate(date: string, from: string): boolean {
  return date < from
}

function magnitude(t: Transaction): number {
  return Math.abs(t.amount)
}

function selectedAccounts(accounts: Account[], accountIds: string[] | "all"): Account[] {
  if (accountIds === "all") return accounts
  const set = new Set(accountIds)
  return accounts.filter((a) => set.has(a.id))
}

function sumBalanceAtDate(
  accounts: Account[],
  allTransactions: Transaction[],
  cutoffDate: string,
  inclusive: boolean
): number {
  let total = 0
  for (const account of accounts) {
    const fin = calculateAccountFinancials(account, allTransactions)
    let income = 0
    let expense = 0
    for (const t of allTransactions) {
      if (t.accountId !== account.id) continue
      const inRange = inclusive ? t.date <= cutoffDate : t.date < cutoffDate
      if (!inRange) continue
      const mag = magnitude(t)
      if (t.type === "income") income += mag
      else expense += mag
    }
    total += fin.openingBalance + income - expense
  }
  return total
}

function buildCategoryRows(
  entries: Record<string, number>,
  kind: "expense" | "income",
  total: number,
  customCategories: CustomCategory[]
): CategoryBreakdownRow[] {
  return Object.entries(entries)
    .map(([name, amount]) => ({
      name,
      amount,
      percentage: total > 0 ? (amount / total) * 100 : 0,
      color: getCatalogColor(name, kind, customCategories),
    }))
    .sort((a, b) => b.amount - a.amount)
}

export function buildFinancialReport(input: BuildFinancialReportInput): FinancialReport {
  const {
    accounts,
    transactions,
    from,
    to,
    accountIds,
    typeFilter,
    customCategories = [],
  } = input
  const scopedAccounts = selectedAccounts(accounts, accountIds)
  const accountIdSet = new Set(scopedAccounts.map((a) => a.id))

  const transferIds = detectInternalTransferIds(transactions)

  const inPeriod = (t: Transaction) =>
    accountIdSet.has(t.accountId) && inClosedRange(t.date, from, to)

  const periodTransactions = transactions.filter(inPeriod)

  let totalIncome = 0
  let totalExpense = 0
  const incomeCat: Record<string, number> = {}
  const expenseCat: Record<string, number> = {}

  let largestExpense: FinancialInsights["largestExpense"] = null

  for (const t of periodTransactions) {
    if (isInternalTransfer(t, transferIds)) continue
    const mag = magnitude(t)
    if (t.type === "income") {
      totalIncome += mag
      const label = resolveCategoryLabel(t.category, "income", customCategories)
      incomeCat[label] = (incomeCat[label] ?? 0) + mag
    } else {
      totalExpense += mag
      const label = resolveCategoryLabel(t.category, "expense", customCategories)
      expenseCat[label] = (expenseCat[label] ?? 0) + mag
      if (!largestExpense || mag > largestExpense.amount) {
        largestExpense = {
          amount: mag,
          description: t.description || "—",
          date: t.date,
        }
      }
    }
  }

  const openingBalance = sumBalanceAtDate(scopedAccounts, transactions, from, false)
  const closingBalance = sumBalanceAtDate(scopedAccounts, transactions, to, true)

  const accountSummaries: AccountSummaryRow[] = scopedAccounts.map((account) => {
    let periodIncome = 0
    let periodExpense = 0
    for (const t of periodTransactions) {
      if (t.accountId !== account.id) continue
      if (isInternalTransfer(t, transferIds)) continue
      const mag = magnitude(t)
      if (t.type === "income") periodIncome += mag
      else periodExpense += mag
    }
    const open = sumBalanceAtDate([account], transactions, from, false)
    const close = sumBalanceAtDate([account], transactions, to, true)
    return {
      accountId: account.id,
      accountName: account.name,
      openingBalance: open,
      periodIncome,
      periodExpense,
      closingBalance: close,
    }
  })

  const accountNameById = new Map(scopedAccounts.map((a) => [a.id, a.name]))

  const historyRows: ReportTransactionRow[] = periodTransactions
    .filter((t) => {
      if (typeFilter === "income") return t.type === "income"
      if (typeFilter === "expense") return t.type === "expense"
      return true
    })
    .map((t) => ({
      id: t.id,
      date: t.date,
      accountId: t.accountId,
      accountName: accountNameById.get(t.accountId) ?? "—",
      category: resolveCategoryLabel(
        t.category,
        t.type === "income" ? "income" : "expense",
        customCategories
      ),
      description: t.description || "—",
      type: t.type,
      amount: magnitude(t),
      isTransfer: isInternalTransfer(t, transferIds),
    }))
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date)
      return b.id.localeCompare(a.id)
    })

  const highestSpendingCategory =
    Object.entries(expenseCat).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

  const savingsRate =
    totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : null

  const transferCount = periodTransactions.filter((t) =>
    isInternalTransfer(t, transferIds)
  ).length

  return {
    period: { from, to },
    periodLabel: formatPeriodLabel(from, to),
    totalIncome,
    totalExpense,
    netCashFlow: totalIncome - totalExpense,
    openingBalance,
    closingBalance,
    incomeByCategory: buildCategoryRows(
      incomeCat,
      "income",
      totalIncome,
      customCategories
    ),
    expenseByCategory: buildCategoryRows(
      expenseCat,
      "expense",
      totalExpense,
      customCategories
    ),
    accountSummaries,
    transactions: historyRows,
    insights: {
      highestSpendingCategory,
      largestExpense,
      savingsRate,
    },
    transferCount,
  }
}