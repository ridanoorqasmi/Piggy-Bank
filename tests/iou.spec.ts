import { describe, expect, it } from "vitest"
import { calculateAccountFinancials } from "@/lib/account-financials"
import { buildFinancialReport } from "@/lib/financial-report"
import {
  addRepayment,
  iouStatus,
  markSettled,
  normalizeIouInput,
  outstandingTotals,
  parseStoredIous,
  remainingAmount,
  validateIouEdit,
  validateIouInput,
  type Iou,
  type IouInput,
} from "@/lib/iou"
import type { Account, Transaction } from "@/lib/types"

function iou(partial: Partial<Iou> = {}): Iou {
  return {
    id: "iou-1",
    direction: "owed-to-me",
    personName: "Amina",
    amount: 100,
    description: "Dinner",
    date: "2026-01-01",
    dueDate: "2026-02-01",
    repayments: [],
    ...partial,
  }
}

describe("IOU status and repayments", () => {
  it("starts pending and becomes partially paid, then settled", () => {
    const open = iou()
    expect(iouStatus(open, "2026-01-15")).toBe("Pending")
    expect(remainingAmount(open)).toBe(100)

    const partial = addRepayment(open, { id: "r1", amount: 40, date: "2026-01-10", note: "" })
    expect(partial.ok).toBe(true)
    if (!partial.ok) return
    expect(iouStatus(partial.iou, "2026-01-15")).toBe("Partially Paid")
    expect(remainingAmount(partial.iou)).toBe(60)

    const full = addRepayment(partial.iou, { id: "r2", amount: 60, date: "2026-01-20", note: "" })
    expect(full.ok).toBe(true)
    if (!full.ok) return
    expect(iouStatus(full.iou, "2026-01-21")).toBe("Settled")
    expect(remainingAmount(full.iou)).toBe(0)
    expect(full.iou.repayments).toHaveLength(2)
  })

  it("marks overdue only while money is still outstanding", () => {
    expect(iouStatus(iou(), "2026-02-02")).toBe("Overdue")
    const settled = markSettled(iou(), "2026-02-03", "r-settle")
    expect(iouStatus(settled, "2026-02-04")).toBe("Settled")
    expect(settled.repayments[0]?.note).toBe("Marked as settled")
  })

  it("rejects repayments above the outstanding amount", () => {
    const result = addRepayment(iou({ amount: 50 }), {
      amount: 50.02,
      date: "2026-01-02",
      note: "",
    })
    expect(result.ok).toBe(false)
  })

  it("keeps settled IOUs out of outstanding totals", () => {
    const totals = outstandingTotals(
      [
        iou({ id: "a", direction: "owed-to-me", amount: 80 }),
        iou({ id: "b", direction: "i-owe", amount: 30 }),
        markSettled(iou({ id: "c", direction: "owed-to-me", amount: 200 }), "2026-01-05", "r"),
      ],
      "2026-01-10"
    )
    expect(totals.owedToMe).toBe(80)
    expect(totals.iOwe).toBe(30)
  })

  it("does not allow editing the original amount below repayments", () => {
    const partial = addRepayment(iou(), { amount: 70, date: "2026-01-02", note: "" })
    if (!partial.ok) throw new Error("expected repayment")
    expect(
      validateIouEdit(partial.iou, {
        direction: partial.iou.direction,
        personName: partial.iou.personName,
        amount: 50,
        description: partial.iou.description,
        date: partial.iou.date,
        dueDate: partial.iou.dueDate,
      })
    ).toMatch(/already been repaid/i)
  })
})

describe("IOU create, edit, delete, and persistence", () => {
  const input: IouInput = {
    direction: "i-owe",
    personName: "  Bilal  ",
    amount: 45.5,
    description: "Lunch",
    date: "2026-03-02",
    dueDate: "2026-03-20",
  }

  it("creates a valid IOU and rejects incomplete input", () => {
    expect(validateIouInput(input)).toBeNull()
    expect(validateIouInput({ ...input, personName: "   " })).toMatch(/name/i)
    expect(validateIouInput({ ...input, amount: 0 })).toMatch(/greater than 0/i)

    const created: Iou = {
      id: "iou-new",
      ...normalizeIouInput(input),
      repayments: [],
    }
    expect(created.personName).toBe("Bilal")
    expect(created.amount).toBe(45.5)
    expect(created.direction).toBe("i-owe")
    expect(outstandingTotals([created], "2026-03-03").iOwe).toBe(45.5)
  })

  it("edits details without changing repayment history", () => {
    const created: Iou = {
      id: "iou-edit",
      ...normalizeIouInput(input),
      repayments: [],
    }
    const partial = addRepayment(created, {
      id: "r1",
      amount: 10,
      date: "2026-03-04",
      note: "cash",
    })
    if (!partial.ok) throw new Error("expected repayment")

    const editedInput: IouInput = {
      ...input,
      personName: "Bilal Ahmed",
      amount: 50,
      description: "Lunch and tea",
    }
    expect(validateIouEdit(partial.iou, editedInput)).toBeNull()
    const edited: Iou = {
      ...partial.iou,
      ...normalizeIouInput(editedInput),
    }
    expect(edited.personName).toBe("Bilal Ahmed")
    expect(edited.amount).toBe(50)
    expect(edited.repayments).toHaveLength(1)
    expect(remainingAmount(edited)).toBe(40)
  })

  it("deletes an IOU and drops it from outstanding totals", () => {
    const keep = iou({ id: "keep", amount: 20 })
    const remove = iou({ id: "remove", amount: 90 })
    const afterDelete = [keep, remove].filter((item) => item.id !== "remove")
    expect(afterDelete).toHaveLength(1)
    expect(outstandingTotals(afterDelete, "2026-01-10").owedToMe).toBe(20)
  })

  it("round-trips stored IOUs including repayment history", () => {
    const stored = parseStoredIous([
      {
        id: "iou-persist",
        direction: "owed-to-me",
        personName: "Sara",
        amount: 80,
        description: "Tickets",
        date: "2026-04-01",
        dueDate: "2026-04-15",
        repayments: [
          { id: "r1", amount: 30, date: "2026-04-03", note: "partial" },
        ],
      },
    ])
    expect(stored).toHaveLength(1)
    expect(stored[0]?.personName).toBe("Sara")
    expect(remainingAmount(stored[0]!)).toBe(50)
    expect(stored[0]?.repayments[0]?.note).toBe("partial")
    expect(iouStatus(stored[0]!, "2026-04-04")).toBe("Partially Paid")
  })
})

describe("IOUs stay out of account financials", () => {
  it("does not change account balances or report totals", () => {
    const account: Account = {
      id: "a1",
      name: "Checking",
      type: "spending",
      balance: 1000,
      originalAmount: 1000,
      totalSpend: 0,
      color: "#000",
    }
    const transactions: Transaction[] = [
      {
        id: "t1",
        accountId: "a1",
        category: "Salary",
        description: "Pay",
        amount: 500,
        date: "2026-03-01",
        type: "income",
      },
    ]
    const before = calculateAccountFinancials(account, transactions)
    const reportBefore = buildFinancialReport({
      accounts: [account],
      transactions,
      from: "2026-03-01",
      to: "2026-03-31",
      accountIds: "all",
      typeFilter: "both",
    })

    outstandingTotals([iou({ amount: 999 })])

    const after = calculateAccountFinancials(account, transactions)
    const reportAfter = buildFinancialReport({
      accounts: [account],
      transactions,
      from: "2026-03-01",
      to: "2026-03-31",
      accountIds: "all",
      typeFilter: "both",
    })

    expect(after).toEqual(before)
    expect(reportAfter.totalIncome).toBe(reportBefore.totalIncome)
    expect(reportAfter.totalExpense).toBe(reportBefore.totalExpense)
    expect(reportAfter.closingBalance).toBe(reportBefore.closingBalance)
    expect(after.currentBalance).toBe(1500)
  })
})
