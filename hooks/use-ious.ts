"use client"

import { useEffect, useState } from "react"
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import {
  addRepayment,
  markSettled,
  normalizeIouInput,
  parseStoredIous,
  todayIso,
  validateIouEdit,
  validateIouInput,
  type Iou,
  type IouInput,
} from "@/lib/iou"

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}`
}

/**
 * IOUs are stored only on the signed-in user's document.
 * They are never written to accounts or transactions.
 */
export function useIous(uid: string | undefined) {
  const [ious, setIous] = useState<Iou[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uid || !db) {
      setIous([])
      setLoading(false)
      return
    }
    const userRef = doc(db, "users", uid)
    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        setIous(parseStoredIous(snapshot.data()?.ious))
        setLoading(false)
        setError(null)
      },
      (err) => {
        setError(err.message)
        setLoading(false)
      }
    )
    return () => unsubscribe()
  }, [uid])

  async function readIous(): Promise<Iou[]> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const snap = await getDoc(doc(db, "users", uid))
    return parseStoredIous(snap.data()?.ious)
  }

  async function writeIous(next: Iou[]): Promise<void> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const userRef = doc(db, "users", uid)
    const snap = await getDoc(userRef)
    if (!snap.exists()) {
      await setDoc(userRef, { ious: next }, { merge: true })
      return
    }
    await updateDoc(userRef, { ious: next })
  }

  async function createIou(input: IouInput): Promise<Iou> {
    const errorMessage = validateIouInput(input)
    if (errorMessage) throw new Error(errorMessage)
    const normalized = normalizeIouInput(input)
    const created: Iou = {
      id: newId("iou"),
      ...normalized,
      repayments: [],
    }
    const current = await readIous()
    await writeIous([created, ...current])
    return created
  }

  async function updateIou(iouId: string, input: IouInput): Promise<void> {
    const current = await readIous()
    const existing = current.find((iou) => iou.id === iouId)
    if (!existing) throw new Error("IOU not found")
    const errorMessage = validateIouEdit(existing, input)
    if (errorMessage) throw new Error(errorMessage)
    const normalized = normalizeIouInput(input)
    await writeIous(
      current.map((iou) =>
        iou.id === iouId
          ? {
              ...iou,
              ...normalized,
            }
          : iou
      )
    )
  }

  async function deleteIou(iouId: string): Promise<void> {
    const current = await readIous()
    await writeIous(current.filter((iou) => iou.id !== iouId))
  }

  async function recordRepayment(
    iouId: string,
    amount: number,
    date: string,
    note = ""
  ): Promise<void> {
    const current = await readIous()
    const existing = current.find((iou) => iou.id === iouId)
    if (!existing) throw new Error("IOU not found")
    const result = addRepayment(existing, {
      id: newId("repay"),
      amount,
      date,
      note,
    })
    if (!result.ok) throw new Error(result.message)
    await writeIous(current.map((iou) => (iou.id === iouId ? result.iou : iou)))
  }

  async function settleIou(iouId: string): Promise<void> {
    const current = await readIous()
    const existing = current.find((iou) => iou.id === iouId)
    if (!existing) throw new Error("IOU not found")
    const settled = markSettled(existing, todayIso(), newId("repay"))
    await writeIous(current.map((iou) => (iou.id === iouId ? settled : iou)))
  }

  return {
    ious,
    loading,
    error,
    createIou,
    updateIou,
    deleteIou,
    recordRepayment,
    settleIou,
  }
}
