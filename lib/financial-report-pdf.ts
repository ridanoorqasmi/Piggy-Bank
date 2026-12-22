import type { FinancialReport } from "@/lib/financial-report"
import { formatAmount, formatWithSymbol } from "@/lib/currency"
import {
  iouStatus,
  outstandingTotals,
  remainingAmount,
  repaidAmount,
  type Iou,
} from "@/lib/iou"
import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

const BRAND_PRIMARY: [number, number, number] = [242, 130, 106]
const BRAND_DARK: [number, number, number] = [19, 21, 28]
const BRAND_MUTED: [number, number, number] = [120, 125, 138]
const BRAND_CARD: [number, number, number] = [28, 31, 42]

export interface PdfReportMeta {
  userName: string
  currencySymbol: string
  generatedAt: Date
}

export interface PdfReportOptions {
  ious?: Iou[]
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "")
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function fmt(amount: number, symbol: string): string {
  return formatWithSymbol(amount, symbol)
}

function drawSectionTitle(doc: jsPDF, y: number, title: string): number {
  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.setTextColor(...BRAND_DARK)
  doc.text(title, 14, y)
  doc.setDrawColor(...BRAND_PRIMARY)
  doc.setLineWidth(0.6)
  doc.line(14, y + 2, 196, y + 2)
  return y + 10
}

function drawSummaryCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  accent?: [number, number, number]
) {
  doc.setFillColor(...BRAND_CARD)
  doc.roundedRect(x, y, w, h, 2, 2, "F")
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...BRAND_MUTED)
  doc.text(label.toUpperCase(), x + 4, y + 8)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  if (accent) doc.setTextColor(...accent)
  else doc.setTextColor(255, 255, 255)
  doc.text(value, x + 4, y + h - 5)
}

function drawHorizontalBars(
  doc: jsPDF,
  startY: number,
  rows: { name: string; amount: number; percentage: number; color: string }[],
  symbol: string,
  maxWidth = 120
): number {
  let y = startY
  const barMax = maxWidth
  const maxAmt = Math.max(...rows.map((r) => r.amount), 1)

  for (const row of rows.slice(0, 8)) {
    if (y > 270) break
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(...BRAND_DARK)
    const label =
      row.name.length > 22 ? `${row.name.slice(0, 20)}…` : row.name
    doc.text(label, 14, y)
    doc.setFontSize(8)
    doc.setTextColor(...BRAND_MUTED)
    doc.text(
      `${formatWithSymbol(row.amount, symbol)} (${row.percentage.toFixed(1)}%)`,
      196,
      y,
      { align: "right" }
    )
    y += 3
    const w = (row.amount / maxAmt) * barMax
    const [r, g, b] = hexToRgb(row.color)
    doc.setFillColor(r, g, b)
    doc.roundedRect(14, y, Math.max(w, 2), 4, 1, 1, "F")
    y += 9
  }
  return y + 4
}

function addPageFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const h = doc.internal.pageSize.getHeight()
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...BRAND_MUTED)
  doc.text("Piggy Bank — Financial Report", 14, h - 8)
  doc.text(`Page ${pageNum} of ${totalPages}`, 196, h - 8, { align: "right" })
}

function drawIouSection(doc: jsPDF, ious: Iou[], symbol: string) {
  const totals = outstandingTotals(ious)
  doc.addPage()
  let y = 20
  y = drawSectionTitle(doc, y, "IOUs")
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(...BRAND_MUTED)
  doc.text(
    "Independent of account balances, income, expenses, and savings.",
    14,
    y
  )
  y += 8

  drawSummaryCard(doc, 14, y, 88, 18, "Owed to me", fmt(totals.owedToMe, symbol), [
    76, 175, 80,
  ])
  drawSummaryCard(
    doc,
    108,
    y,
    88,
    18,
    "I owe",
    fmt(totals.iOwe, symbol),
    BRAND_PRIMARY
  )
  y += 26

  autoTable(doc, {
    startY: y,
    head: [
      [
        "Person",
        "Direction",
        "Original",
        "Repaid",
        "Remaining",
        "Status",
        "Due",
      ],
    ],
    body:
      ious.length === 0
        ? [["—", "—", "—", "—", "—", "No IOUs recorded", "—"]]
        : ious.map((iou) => [
            iou.personName,
            iou.direction === "owed-to-me" ? "Owed to me" : "I owe",
            fmt(iou.amount, symbol),
            fmt(repaidAmount(iou), symbol),
            fmt(remainingAmount(iou), symbol),
            iouStatus(iou),
            iou.dueDate ?? "—",
          ]),
    styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
    headStyles: {
      fillColor: BRAND_DARK,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [250, 250, 252] },
    margin: { left: 14, right: 14 },
    showHead: "everyPage",
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        doc.setFontSize(9)
        doc.setTextColor(...BRAND_DARK)
        doc.text("IOUs (continued)", 14, 16)
      }
    },
  })
}

export function buildFinancialReportPdf(
  report: FinancialReport,
  meta: PdfReportMeta,
  options?: PdfReportOptions
): jsPDF {
  const { currencySymbol: symbol, userName, generatedAt } = meta
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })

  doc.setProperties({
    title: `Piggy Bank Report — ${report.periodLabel}`,
    subject: "Financial Report",
    author: userName,
  })

  // Cover / summary
  doc.setFillColor(...BRAND_DARK)
  doc.rect(0, 0, 210, 42, "F")
  doc.setFillColor(...BRAND_PRIMARY)
  doc.circle(185, 21, 12, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(22)
  doc.setTextColor(255, 255, 255)
  doc.text("Piggy Bank", 14, 22)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(11)
  doc.text("Financial Report", 14, 30)
  doc.setFontSize(10)
  doc.text(userName, 14, 38)
  doc.setTextColor(220, 220, 220)
  doc.text(report.periodLabel, 120, 38)

  let y = 52
  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...BRAND_DARK)
  doc.text("Overview", 14, y)
  y += 6

  const cardW = 43
  const cardH = 18
  const gap = 4
  drawSummaryCard(doc, 14, y, cardW, cardH, "Total income", fmt(report.totalIncome, symbol), [
    76, 175, 80,
  ])
  drawSummaryCard(
    doc,
    14 + cardW + gap,
    y,
    cardW,
    cardH,
    "Total expenses",
    fmt(report.totalExpense, symbol),
    BRAND_PRIMARY
  )
  drawSummaryCard(
    doc,
    14 + (cardW + gap) * 2,
    y,
    cardW,
    cardH,
    "Net cash flow",
    fmt(report.netCashFlow, symbol)
  )
  drawSummaryCard(
    doc,
    14 + (cardW + gap) * 3,
    y,
    cardW,
    cardH,
    "Closing balance",
    fmt(report.closingBalance, symbol)
  )
  y += cardH + 6

  drawSummaryCard(doc, 14, y, cardW * 2 + gap, cardH, "Opening balance", fmt(report.openingBalance, symbol))
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...BRAND_MUTED)
  doc.text(
    `Generated ${generatedAt.toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    })}`,
    14 + cardW * 2 + gap + 8,
    y + 11
  )
  if (report.transferCount > 0) {
    doc.text(
      `${report.transferCount} internal transfer(s) excluded from income/expense totals`,
      14 + cardW * 2 + gap + 8,
      y + 16
    )
  }
  y += cardH + 10

  // Insights
  y = drawSectionTitle(doc, y, "Financial insights")
  doc.setFont("helvetica", "normal")
  doc.setFontSize(10)
  doc.setTextColor(...BRAND_DARK)
  const insights = [
    `Highest spending category: ${report.insights.highestSpendingCategory ?? "—"}`,
    report.insights.largestExpense
      ? `Largest expense: ${fmt(report.insights.largestExpense.amount, symbol)} — ${report.insights.largestExpense.description} (${report.insights.largestExpense.date})`
      : "Largest expense: —",
    report.insights.savingsRate !== null
      ? `Savings rate: ${report.insights.savingsRate.toFixed(1)}% of income`
      : "Savings rate: — (no income in period)",
  ]
  for (const line of insights) {
    doc.text(line, 14, y, { maxWidth: 182 })
    y += 7
  }
  y += 6

  // Category breakdowns
  y = drawSectionTitle(doc, y, "Expense categories")
  y = drawHorizontalBars(doc, y, report.expenseByCategory, symbol)

  if (y > 240) {
    doc.addPage()
    y = 20
  }

  y = drawSectionTitle(doc, y, "Income categories")
  y = drawHorizontalBars(doc, y, report.incomeByCategory, symbol)

  // Account summaries
  doc.addPage()
  y = 20
  y = drawSectionTitle(doc, y, "Account summaries")
  autoTable(doc, {
    startY: y,
    head: [
      [
        "Account",
        "Opening",
        "Income",
        "Expenses",
        "Closing",
      ],
    ],
    body: report.accountSummaries.map((a) => [
      a.accountName,
      fmt(a.openingBalance, symbol),
      fmt(a.periodIncome, symbol),
      fmt(a.periodExpense, symbol),
      fmt(a.closingBalance, symbol),
    ]),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: {
      fillColor: BRAND_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [245, 246, 248] },
    margin: { left: 14, right: 14 },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        doc.setFontSize(9)
        doc.setTextColor(...BRAND_DARK)
        doc.text("Account summaries (continued)", 14, 16)
      }
    },
  })

  // Transaction history
  doc.addPage()
  y = 20
  y = drawSectionTitle(doc, y, "Transaction history")

  autoTable(doc, {
    startY: y,
    head: [["Date", "Account", "Category", "Description", "Type", "Amount"]],
    body: report.transactions.map((t) => [
      t.date,
      t.accountName,
      t.category,
      t.description.length > 40 ? `${t.description.slice(0, 38)}…` : t.description,
      t.isTransfer ? `${t.type}*` : t.type,
      (t.type === "income" ? "+" : "-") + formatAmount(t.amount, symbol),
    ]),
    styles: { fontSize: 7.5, cellPadding: 2, overflow: "linebreak" },
    headStyles: {
      fillColor: BRAND_DARK,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      3: { cellWidth: 52 },
      5: { halign: "right" },
    },
    alternateRowStyles: { fillColor: [250, 250, 252] },
    margin: { left: 14, right: 14 },
    showHead: "everyPage",
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        doc.setFontSize(9)
        doc.setTextColor(...BRAND_DARK)
        doc.text("Transaction history (continued)", 14, 16)
      }
    },
  })

  const historyLastPage = doc.getNumberOfPages()

  if (options?.ious) {
    drawIouSection(doc, options.ious, symbol)
  }

  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    addPageFooter(doc, p, totalPages)
  }

  if (report.transferCount > 0) {
    doc.setPage(historyLastPage)
    const h = doc.internal.pageSize.getHeight()
    doc.setFontSize(7)
    doc.setTextColor(...BRAND_MUTED)
    doc.text("* Internal account transfer", 14, h - 14)
  }

  return doc
}

export function downloadFinancialReportPdf(
  report: FinancialReport,
  meta: PdfReportMeta,
  fileName?: string,
  options?: PdfReportOptions
): void {
  const doc = buildFinancialReportPdf(report, meta, options)
  const safePeriod = `${report.period.from}_to_${report.period.to}`
  const name = fileName ?? `piggy-bank-report_${safePeriod}.pdf`

  try {
    const blob = doc.output("blob")
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = name
    anchor.rel = "noopener"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  } catch {
    doc.save(name)
  }
}