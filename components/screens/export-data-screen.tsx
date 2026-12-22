"use client"

import { useMemo, useState } from "react"
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"
import { ArrowLeft, Download, FileText, Loader2 } from "lucide-react"
import type { User } from "firebase/auth"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { useCurrency } from "@/contexts/currency-context"
import { useCategoryCatalog } from "@/contexts/category-context"
import type { Account, Transaction } from "@/lib/types"
import { outstandingTotals, type Iou } from "@/lib/iou"
import {
  buildFinancialReport,
  getPresetDateRange,
  type DateRangePreset,
  type ReportTypeFilter,
  validateDateRange,
} from "@/lib/financial-report"
import { toast } from "sonner"

interface ExportDataScreenProps {
  user: User
  accounts: Account[]
  transactions: Transaction[]
  ious?: Iou[]
  onBack: () => void
}

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: "this-month", label: "This Month" },
  { id: "last-month", label: "Last Month" },
  { id: "this-year", label: "This Year" },
  { id: "custom", label: "Custom" },
]

export function ExportDataScreen({
  user,
  accounts,
  transactions,
  ious = [],
  onBack,
}: ExportDataScreenProps) {
  const { formatWithSymbol, symbol } = useCurrency()
  const { customCategories } = useCategoryCatalog()
  const displayName =
    user.displayName?.trim() || user.email?.split("@")[0] || "User"

  const [preset, setPreset] = useState<DateRangePreset>("this-month")
  const defaultRange = getPresetDateRange("this-month")
  const [fromDate, setFromDate] = useState(defaultRange.from)
  const [toDate, setToDate] = useState(defaultRange.to)
  const [allAccounts, setAllAccounts] = useState(true)
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([])
  const [typeFilter, setTypeFilter] = useState<ReportTypeFilter>("both")
  const [generating, setGenerating] = useState(false)
  const [activeSlice, setActiveSlice] = useState<number | null>(null)
  const [includeIous, setIncludeIous] = useState(false)
  const iouTotals = useMemo(() => outstandingTotals(ious), [ious])

  function applyPreset(next: DateRangePreset) {
    setPreset(next)
    if (next !== "custom") {
      const range = getPresetDateRange(next)
      setFromDate(range.from)
      setToDate(range.to)
    }
  }

  function toggleAccount(id: string) {
    setAllAccounts(false)
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  function selectAllAccounts() {
    setAllAccounts(true)
    setSelectedAccountIds([])
  }

  const rangeError = validateDateRange(fromDate, toDate)
  const accountFilter =
    allAccounts || selectedAccountIds.length === 0
      ? ("all" as const)
      : selectedAccountIds

  const accountFilterValid =
    allAccounts || (selectedAccountIds.length > 0 && accounts.length > 0)

  const report = useMemo(() => {
    if (rangeError || !accountFilterValid) return null
    return buildFinancialReport({
      accounts,
      transactions,
      from: fromDate,
      to: toDate,
      accountIds: accountFilter,
      typeFilter,
      customCategories,
    })
  }, [
    accounts,
    transactions,
    fromDate,
    toDate,
    accountFilter,
    typeFilter,
    rangeError,
    accountFilterValid,
    customCategories,
  ])

  async function handleDownload() {
    if (!report || rangeError) {
      toast.error(rangeError ?? "Fix the report options before exporting.")
      return
    }
    if (!accountFilterValid) {
      toast.error("Select at least one account.")
      return
    }
    setGenerating(true)
    try {
      const { downloadFinancialReportPdf } = await import(
        "@/lib/financial-report-pdf"
      )
      downloadFinancialReportPdf(
        report,
        {
          userName: displayName,
          currencySymbol: symbol,
          generatedAt: new Date(),
        },
        undefined,
        includeIous ? { ious } : undefined
      )
      toast.success("Report downloaded")
    } catch (e) {
      console.error(e)
      toast.error("Could not generate PDF. Please try again.")
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="min-h-dvh bg-background pb-24">
      <header className="sticky top-0 z-30 bg-background/95 px-6 pb-4 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="flex items-center gap-3 pt-6">
          <button
            type="button"
            onClick={onBack}
            className="flex size-10 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted/50"
            aria-label="Back to profile"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <h1 className="font-serif text-2xl text-foreground">Export Data</h1>
            <p className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">
              Financial reports & PDF
            </p>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-6 px-6">
        <div className="retro-card retro-noise animate-retro-in rounded-2xl bg-card p-5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Reporting period
          </Label>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide transition-colors ${
                  preset === p.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/60 text-foreground hover:bg-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="from-date" className="text-xs text-muted-foreground">
                From
              </Label>
              <Input
                id="from-date"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setPreset("custom")
                  setFromDate(e.target.value)
                }}
                className="mt-1 h-11 rounded-xl border-border bg-background"
              />
            </div>
            <div>
              <Label htmlFor="to-date" className="text-xs text-muted-foreground">
                To
              </Label>
              <Input
                id="to-date"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setPreset("custom")
                  setToDate(e.target.value)
                }}
                className="mt-1 h-11 rounded-xl border-border bg-background"
              />
            </div>
          </div>
          {rangeError && (
            <p className="mt-2 text-xs font-medium text-destructive">{rangeError}</p>
          )}
        </div>

        <div className="retro-card retro-noise rounded-2xl bg-card p-5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Accounts
          </Label>
          <button
            type="button"
            className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-left"
            onClick={selectAllAccounts}
          >
            <Checkbox checked={allAccounts} onCheckedChange={selectAllAccounts} />
            <span className="text-sm font-semibold text-foreground">All accounts</span>
          </button>
          <ul className="mt-2 flex flex-col gap-1">
            {accounts.map((account) => (
              <li key={account.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-muted/40">
                  <Checkbox
                    checked={!allAccounts && selectedAccountIds.includes(account.id)}
                    onCheckedChange={() => toggleAccount(account.id)}
                  />
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: account.color }}
                  />
                  <span className="text-sm font-medium text-foreground">
                    {account.name}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {accounts.length === 0 && (
            <p className="mt-2 text-sm text-muted-foreground">No accounts yet.</p>
          )}
        </div>

        <div className="retro-card retro-noise rounded-2xl bg-card p-5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Transaction type
          </Label>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                { id: "both", label: "Income & expenses" },
                { id: "income", label: "Income only" },
                { id: "expense", label: "Expenses only" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide transition-colors ${
                  typeFilter === opt.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/60 text-foreground hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="retro-card retro-noise rounded-2xl bg-card p-5">
          <label className="flex cursor-pointer items-start gap-3">
            <Checkbox
              checked={includeIous}
              onCheckedChange={(checked) => setIncludeIous(checked === true)}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-semibold text-foreground">
                Include IOUs
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Adds a separate IOU section. Account balances and income or expense
                totals stay the same.
              </span>
            </span>
          </label>
          {includeIous && (
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-muted/40 px-3 py-2">
                <p className="font-semibold text-muted-foreground">Owed to me</p>
                <p className="font-medium text-foreground">
                  {formatWithSymbol(iouTotals.owedToMe)}
                </p>
              </div>
              <div className="rounded-xl bg-muted/40 px-3 py-2">
                <p className="font-semibold text-muted-foreground">I owe</p>
                <p className="font-medium text-foreground">
                  {formatWithSymbol(iouTotals.iOwe)}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="retro-card retro-noise rounded-2xl bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <FileText className="size-5 text-primary" />
            <h2 className="font-serif text-lg text-foreground">Report preview</h2>
          </div>

          {!report && (
            <p className="text-sm text-muted-foreground">
              Adjust filters to preview your report.
            </p>
          )}

          {report && (
            <div className="flex flex-col gap-4">
              <p className="text-xs text-muted-foreground">
                {displayName} · {report.periodLabel}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Income", value: formatWithSymbol(report.totalIncome) },
                  { label: "Expenses", value: formatWithSymbol(report.totalExpense) },
                  { label: "Net flow", value: formatWithSymbol(report.netCashFlow) },
                  {
                    label: "Closing",
                    value: formatWithSymbol(report.closingBalance),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-muted/40 px-3 py-2.5 text-center"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {item.label}
                    </p>
                    <p className="font-serif text-base text-foreground">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-dashed border-border px-3 py-2">
                  <p className="font-semibold text-muted-foreground">Opening</p>
                  <p className="font-medium text-foreground">
                    {formatWithSymbol(report.openingBalance)}
                  </p>
                </div>
                <div className="rounded-xl border border-dashed border-border px-3 py-2">
                  <p className="font-semibold text-muted-foreground">Transactions</p>
                  <p className="font-medium text-foreground">
                    {report.transactions.length}
                  </p>
                </div>
              </div>

              {report.transactions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No transactions match these filters for the selected period.
                </p>
              ) : (
                <>
                  {report.expenseByCategory.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Expense chart
                      </p>
                      <div className="relative mt-2 h-44">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={report.expenseByCategory.map((row) => ({
                                name: row.name,
                                value: row.amount,
                                color: row.color,
                              }))}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="55%"
                              outerRadius="85%"
                              paddingAngle={2}
                              onMouseEnter={(_, i) => setActiveSlice(i)}
                              onMouseLeave={() => setActiveSlice(null)}
                            >
                              {report.expenseByCategory.map((row, i) => (
                                <Cell
                                  key={row.name}
                                  fill={row.color}
                                  opacity={
                                    activeSlice === null || activeSlice === i ? 1 : 0.45
                                  }
                                />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        {activeSlice !== null && report.expenseByCategory[activeSlice] && (
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                            <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                              {report.expenseByCategory[activeSlice].name}
                            </p>
                            <p className="font-serif text-sm text-foreground">
                              {formatWithSymbol(
                                report.expenseByCategory[activeSlice].amount
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Top expenses
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {report.expenseByCategory.slice(0, 4).map((row) => (
                        <li
                          key={row.name}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: row.color }}
                            />
                            {row.name}
                          </span>
                          <span className="shrink-0 font-medium">
                            {formatWithSymbol(row.amount)}
                          </span>
                        </li>
                      ))}
                      {report.expenseByCategory.length === 0 && (
                        <li className="text-sm text-muted-foreground">—</li>
                      )}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                    <p>
                      <span className="font-semibold text-foreground">Insight: </span>
                      {report.insights.highestSpendingCategory
                        ? `Highest spending — ${report.insights.highestSpendingCategory}`
                        : "No expense data"}
                      {report.insights.savingsRate !== null
                        ? ` · Savings rate ${report.insights.savingsRate.toFixed(1)}%`
                        : ""}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <Button
          type="button"
          disabled={!report || !!rangeError || generating || !accountFilterValid}
          onClick={handleDownload}
          className="h-12 rounded-xl text-sm font-bold uppercase tracking-wider active:scale-[0.98]"
        >
          {generating ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Download className="mr-2 size-4" />
              Generate & Download PDF
            </>
          )}
        </Button>
      </div>
    </div>
  )
}