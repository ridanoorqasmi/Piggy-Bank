import type { Transaction } from "./types"

const TRANSFER_PATTERN = /\btransfer\b/i

/** Description/category hints (e.g. mock "Emergency Transfer") — not a stored category type. */
export function isTransferKeywordMatch(transaction: Transaction): boolean {
  return (
    TRANSFER_PATTERN.test(transaction.description) ||
    TRANSFER_PATTERN.test(transaction.category)
  )
}

/**
 * Detect internal account transfers: paired same-date, same-amount expense/income
 * across different accounts, plus keyword matches.
 */
export function detectInternalTransferIds(transactions: Transaction[]): Set<string> {
  const ids = new Set<string>()

  for (const t of transactions) {
    if (isTransferKeywordMatch(t)) ids.add(t.id)
  }

  const byDate = new Map<string, Transaction[]>()
  for (const t of transactions) {
    const list = byDate.get(t.date) ?? []
    list.push(t)
    byDate.set(t.date, list)
  }

  for (const group of byDate.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i]
        const b = group[j]
        if (a.accountId === b.accountId) continue
        if (a.type === b.type) continue
        const magA = Math.abs(a.amount)
        const magB = Math.abs(b.amount)
        if (Math.abs(magA - magB) > 0.009) continue
        ids.add(a.id)
        ids.add(b.id)
      }
    }
  }

  return ids
}

export function isInternalTransfer(
  transaction: Transaction,
  transferIds: Set<string>
): boolean {
  return transferIds.has(transaction.id)
}