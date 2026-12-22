"use client"

import { useEffect, useState } from "react"
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { CustomCategory, Transaction } from "@/lib/types"
import {
  normalizeCategoryName,
  slugifyCategoryKey,
  validateCategoryName,
} from "@/lib/category-catalog"
import {
  DEFAULT_CATEGORY_ICON,
  isCategoryIconKey,
} from "@/constants/category-icons"

export interface CategoryUpsertInput {
  name: string
  type: Transaction["type"]
  color: string
  icon: string
}

function parseStoredCategories(raw: unknown): CustomCategory[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item, index) => {
      if (!item || typeof item !== "object") return null
      const d = item as Record<string, unknown>
      const name = typeof d.name === "string" ? d.name : ""
      if (!name) return null
      return {
        id: typeof d.id === "string" && d.id ? d.id : `custom-${index}`,
        key: typeof d.key === "string" && d.key ? d.key : `custom-${index}`,
        name,
        type: d.type === "income" ? "income" : "expense",
        color: typeof d.color === "string" && d.color ? d.color : "#888888",
        icon: typeof d.icon === "string" && d.icon ? d.icon : "ellipsis",
        archived: Boolean(d.archived),
      } satisfies CustomCategory
    })
    .filter((c): c is CustomCategory => c !== null)
}

export function useCategories(uid: string | undefined) {
  const [categories, setCategories] = useState<CustomCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uid || !db) {
      setCategories([])
      setLoading(false)
      return
    }
    const userRef = doc(db, "users", uid)
    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        setCategories(parseStoredCategories(snapshot.data()?.customCategories))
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

  async function readCategories(): Promise<CustomCategory[]> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const snap = await getDoc(doc(db, "users", uid))
    return parseStoredCategories(snap.data()?.customCategories)
  }

  async function writeCategories(next: CustomCategory[]): Promise<void> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const userRef = doc(db, "users", uid)
    const snap = await getDoc(userRef)
    if (!snap.exists()) {
      await setDoc(userRef, { customCategories: next }, { merge: true })
      return
    }
    await updateDoc(userRef, { customCategories: next })
  }

  async function createCategory(input: CategoryUpsertInput): Promise<CustomCategory> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const current = await readCategories()
    const nameError = validateCategoryName(input.name, input.type, current)
    if (nameError) throw new Error(nameError)
    const name = normalizeCategoryName(input.name)
    const icon = isCategoryIconKey(input.icon) ? input.icon : DEFAULT_CATEGORY_ICON
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `custom_${Date.now()}`
    const created: CustomCategory = {
      id,
      key: `custom_${slugifyCategoryKey(name)}_${id.slice(0, 6)}`,
      name,
      type: input.type,
      color: input.color,
      icon,
      archived: false,
    }
    await writeCategories([created, ...current])
    return created
  }

  async function updateCategory(
    categoryId: string,
    input: Partial<CategoryUpsertInput>
  ): Promise<void> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const current = await readCategories()
    const existing = current.find((c) => c.id === categoryId)
    if (!existing) throw new Error("Category not found")

    const nextName =
      input.name !== undefined ? normalizeCategoryName(input.name) : existing.name
    if (input.name !== undefined) {
      const nameError = validateCategoryName(nextName, existing.type, current, {
        excludeId: categoryId,
      })
      if (nameError) throw new Error(nameError)
    }

    const next = current.map((c) =>
      c.id === categoryId
        ? {
            ...c,
            name: nextName,
            color: input.color ?? c.color,
            icon:
              input.icon !== undefined
                ? isCategoryIconKey(input.icon)
                  ? input.icon
                  : DEFAULT_CATEGORY_ICON
                : c.icon,
          }
        : c
    )
    await writeCategories(next)

    if (input.name !== undefined && nextName !== existing.name) {
      await renameTransactionsCategory(uid, existing.name, nextName, existing.type)
    }
  }

  async function setCategoryArchived(
    categoryId: string,
    archived: boolean
  ): Promise<void> {
    if (!uid || !db) throw new Error("Firebase is not configured")
    const current = await readCategories()
    await writeCategories(
      current.map((c) => (c.id === categoryId ? { ...c, archived } : c))
    )
  }

  return {
    categories,
    loading,
    error,
    createCategory,
    updateCategory,
    setCategoryArchived,
  }
}

async function renameTransactionsCategory(
  uid: string,
  previousName: string,
  nextName: string,
  type: Transaction["type"]
) {
  if (!db) return
  const txCol = collection(db, "users", uid, "transactions")
  const snapshot = await getDocs(txCol)
  const matches = snapshot.docs.filter((d) => {
    const data = d.data()
    return (
      data.type === type &&
      typeof data.category === "string" &&
      data.category.trim().toLowerCase() === previousName.trim().toLowerCase()
    )
  })
  for (let i = 0; i < matches.length; i += 400) {
    const batch = writeBatch(db)
    for (const docSnap of matches.slice(i, i + 400)) {
      batch.update(docSnap.ref, { category: nextName })
    }
    await batch.commit()
  }
}
