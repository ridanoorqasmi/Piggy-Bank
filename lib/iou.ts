export type IouDirection = "owed-to-me" | "i-owe"

export type IouStatus = "Pending" | "Partially Paid" | "Overdue" | "Settled"

export interface IouRepayment {
  id: string
  amount: number
  date: string
  note: string
}

export interface Iou {
  id: string
  direction: IouDirection
  personName: string
  amount: number
  description: string
  date: string
  dueDate: string | null
  repayments: IouRepayment[]
}

export interface IouInput {
  direction: IouDirection
  personName: string
  amount: number
  description: string
  date: string
  dueDate: string | null
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONEY_EPSILON = 0.009

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

export function todayIso(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function repaidAmount(iou: Pick<Iou, "repayments">): number {
  return roundMoney(iou.repayments.reduce((sum, repayment) => sum + repayment.amount, 0))
}

export function remainingAmount(iou: Pick<Iou, "amount" | "repayments">): number {
  return roundMoney(Math.max(0, iou.amount - repaidAmount(iou)))
}

export function isSettled(iou: Pick<Iou, "amount" | "repayments">): boolean {
  return remainingAmount(iou) <= MONEY_EPSILON
}

export function iouStatus(
  iou: Pick<Iou, "amount" | "repayments" | "dueDate">,
  today = todayIso()
): IouStatus {
  if (isSettled(iou)) return "Settled"
  if (iou.dueDate && iou.dueDate < today) return "Overdue"
  if (repaidAmount(iou) > MONEY_EPSILON) return "Partially Paid"
  return "Pending"
}

export function outstandingTotals(ious: Iou[], today = todayIso()) {
  let owedToMe = 0
  let iOwe = 0
  for (const iou of ious) {
    if (iouStatus(iou, today) === "Settled") continue
    const remaining = remainingAmount(iou)
    if (iou.direction === "owed-to-me") owedToMe += remaining
    else iOwe += remaining
  }
  return {
    owedToMe: roundMoney(owedToMe),
    iOwe: roundMoney(iOwe),
  }
}

export function validateIouInput(input: IouInput): string | null {
  const name = input.personName.trim().replace(/\s+/g, " ")
  if (!name) return "Person's name is required."
  if (name.length > 80) return "Person's name must be 80 characters or fewer."
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return "Amount must be greater than 0."
  }
  if (input.description.trim().length > 300) {
    return "Description must be 300 characters or fewer."
  }
  if (!DATE_RE.test(input.date)) return "Enter a valid date."
  if (input.dueDate && !DATE_RE.test(input.dueDate)) {
    return "Enter a valid due date."
  }
  return null
}

export function normalizeIouInput(input: IouInput): IouInput {
  return {
    direction: input.direction,
    personName: input.personName.trim().replace(/\s+/g, " "),
    amount: roundMoney(input.amount),
    description: input.description.trim(),
    date: input.date,
    dueDate: input.dueDate || null,
  }
}

export function validateIouEdit(iou: Iou, input: IouInput): string | null {
  const base = validateIouInput(input)
  if (base) return base
  const repaid = repaidAmount(iou)
  if (roundMoney(input.amount) + MONEY_EPSILON < repaid) {
    return "Amount cannot be less than what has already been repaid."
  }
  return null
}

export function addRepayment(
  iou: Iou,
  repayment: Omit<IouRepayment, "id"> & { id?: string }
): { ok: true; iou: Iou } | { ok: false; message: string } {
  if (isSettled(iou)) return { ok: false, message: "This IOU is already settled." }
  const amount = roundMoney(repayment.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: "Repayment must be greater than 0." }
  }
  const remaining = remainingAmount(iou)
  if (amount - remaining > MONEY_EPSILON) {
    return { ok: false, message: "Repayment cannot exceed the outstanding amount." }
  }
  if (!DATE_RE.test(repayment.date)) return { ok: false, message: "Enter a valid repayment date." }
  const next: Iou = {
    ...iou,
    repayments: [
      ...iou.repayments,
      {
        id: repayment.id ?? `repay-${Date.now()}`,
        amount: Math.min(amount, remaining),
        date: repayment.date,
        note: repayment.note.trim(),
      },
    ],
  }
  return { ok: true, iou: next }
}

export function markSettled(
  iou: Iou,
  date = todayIso(),
  repaymentId?: string
): Iou {
  if (isSettled(iou)) return iou
  const result = addRepayment(iou, {
    id: repaymentId,
    amount: remainingAmount(iou),
    date,
    note: "Marked as settled",
  })
  return result.ok ? result.iou : iou
}

export function parseStoredIous(raw: unknown): Iou[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item, index) => {
    if (!item || typeof item !== "object") return []
    const data = item as Record<string, unknown>
    const direction = data.direction === "i-owe" ? "i-owe" : "owed-to-me"
    const personName = typeof data.personName === "string" ? data.personName.trim() : ""
    const amount = Number(data.amount)
    const date = typeof data.date === "string" ? data.date : ""
    if (!personName || !Number.isFinite(amount) || amount <= 0 || !DATE_RE.test(date)) return []
    const repayments = Array.isArray(data.repayments)
      ? data.repayments.flatMap((entry, repaymentIndex) => {
          if (!entry || typeof entry !== "object") return []
          const repayment = entry as Record<string, unknown>
          const repaymentAmount = Number(repayment.amount)
          const repaymentDate = typeof repayment.date === "string" ? repayment.date : ""
          if (!Number.isFinite(repaymentAmount) || repaymentAmount <= 0 || !DATE_RE.test(repaymentDate)) {
            return []
          }
          return [
            {
              id:
                typeof repayment.id === "string" && repayment.id
                  ? repayment.id
                  : `repay-${index}-${repaymentIndex}`,
              amount: roundMoney(repaymentAmount),
              date: repaymentDate,
              note: typeof repayment.note === "string" ? repayment.note : "",
            },
          ]
        })
      : []
    return [
      {
        id: typeof data.id === "string" && data.id ? data.id : `iou-${index}`,
        direction,
        personName,
        amount: roundMoney(amount),
        description: typeof data.description === "string" ? data.description : "",
        date,
        dueDate: typeof data.dueDate === "string" && DATE_RE.test(data.dueDate) ? data.dueDate : null,
        repayments,
      },
    ]
  })
}
