"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react"
import { useAuth } from "@/hooks/use-auth"
import {
  useCategories,
  type CategoryUpsertInput,
} from "@/hooks/use-categories"
import type { CustomCategory, Transaction } from "@/lib/types"
import {
  getCatalogColor,
  getCatalogIcon,
  listPickerCategories,
  resolveCategoryLabel,
  type CatalogCategory,
} from "@/lib/category-catalog"
import type { CategoryIconKey } from "@/constants/category-icons"

interface CategoryContextValue {
  customCategories: CustomCategory[]
  loading: boolean
  error: string | null
  createCategory: (input: CategoryUpsertInput) => Promise<CustomCategory>
  updateCategory: (
    categoryId: string,
    input: Partial<CategoryUpsertInput>
  ) => Promise<void>
  setCategoryArchived: (categoryId: string, archived: boolean) => Promise<void>
  resolveLabel: (raw: string, type: Transaction["type"]) => string
  getColor: (label: string, type: Transaction["type"]) => string
  getIcon: (label: string, type: Transaction["type"]) => CategoryIconKey
  pickerCategories: (
    type: Transaction["type"],
    selectedName?: string
  ) => CatalogCategory[]
}

const CategoryContext = createContext<CategoryContextValue | null>(null)

export function CategoryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const {
    categories,
    loading,
    error,
    createCategory,
    updateCategory,
    setCategoryArchived,
  } = useCategories(user?.uid)

  const resolveLabel = useCallback(
    (raw: string, type: Transaction["type"]) =>
      resolveCategoryLabel(raw, type, categories),
    [categories]
  )

  const getColor = useCallback(
    (label: string, type: Transaction["type"]) =>
      getCatalogColor(label, type, categories),
    [categories]
  )

  const getIcon = useCallback(
    (label: string, type: Transaction["type"]) =>
      getCatalogIcon(label, type, categories),
    [categories]
  )

  const pickerCategories = useCallback(
    (type: Transaction["type"], selectedName?: string) =>
      listPickerCategories(type, categories, selectedName),
    [categories]
  )

  const value = useMemo(
    () => ({
      customCategories: categories,
      loading,
      error,
      createCategory,
      updateCategory,
      setCategoryArchived,
      resolveLabel,
      getColor,
      getIcon,
      pickerCategories,
    }),
    [
      categories,
      loading,
      error,
      createCategory,
      updateCategory,
      setCategoryArchived,
      resolveLabel,
      getColor,
      getIcon,
      pickerCategories,
    ]
  )

  return (
    <CategoryContext.Provider value={value}>{children}</CategoryContext.Provider>
  )
}

export function useCategoryCatalog() {
  const ctx = useContext(CategoryContext)
  if (!ctx) {
    throw new Error("useCategoryCatalog must be used within CategoryProvider")
  }
  return ctx
}
