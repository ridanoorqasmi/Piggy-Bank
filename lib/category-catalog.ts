import {
  defaultCategoriesForType,
  FALLBACK_CATEGORY_COLOR,
  FALLBACK_CATEGORY_ICON,
  getDefaultCategory,
  resolveCanonicalCategoryName,
} from "@/constants/categories"
import {
  DEFAULT_CATEGORY_ICON,
  isCategoryIconKey,
  type CategoryIconKey,
} from "@/constants/category-icons"
import type { CustomCategory, Transaction } from "@/lib/types"

export interface CatalogCategory {
  id: string
  key: string
  name: string
  type: Transaction["type"]
  color: string
  icon: CategoryIconKey
  isDefault: boolean
  archived: boolean
}

export const CATEGORY_NAME_MAX = 40

export const CUSTOM_CATEGORY_COLORS = [
  "#E8856C",
  "#C9A87C",
  "#8DB580",
  "#D4A843",
  "#7EAEB8",
  "#D9534F",
  "#9B5DE5",
  "#4D96FF",
  "#F72585",
  "#2A9D8F",
  "#F4A261",
  "#5C6BC0",
] as const

export function normalizeCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, " ")
}

export function categoryNamesEqual(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function findCustomCategory(
  customCategories: CustomCategory[],
  label: string,
  type: Transaction["type"]
): CustomCategory | undefined {
  const canonical = resolveCanonicalCategoryName(label, type)
  const lower = canonical.toLowerCase()
  return customCategories.find(
    (c) => c.type === type && c.name.trim().toLowerCase() === lower
  )
}

export function resolveCategoryLabel(
  raw: string,
  type: Transaction["type"],
  customCategories: CustomCategory[] = []
): string {
  const canonical = resolveCanonicalCategoryName(raw, type)
  if (getDefaultCategory(canonical, type)) return canonical
  const custom = findCustomCategory(customCategories, canonical, type)
  return custom?.name ?? canonical
}

export function getCatalogCategory(
  label: string,
  type: Transaction["type"],
  customCategories: CustomCategory[] = []
): CatalogCategory | undefined {
  const resolved = resolveCategoryLabel(label, type, customCategories)
  const def = getDefaultCategory(resolved, type)
  if (def) {
    return {
      id: def.key,
      key: def.key,
      name: def.name,
      type,
      color: def.color,
      icon: def.icon,
      isDefault: true,
      archived: false,
    }
  }
  const custom = findCustomCategory(customCategories, resolved, type)
  if (!custom) return undefined
  return {
    id: custom.id,
    key: custom.key,
    name: custom.name,
    type: custom.type,
    color: custom.color,
    icon: isCategoryIconKey(custom.icon) ? custom.icon : DEFAULT_CATEGORY_ICON,
    isDefault: false,
    archived: custom.archived,
  }
}

export function getCatalogColor(
  label: string,
  type: Transaction["type"],
  customCategories: CustomCategory[] = []
): string {
  return getCatalogCategory(label, type, customCategories)?.color ?? FALLBACK_CATEGORY_COLOR
}

export function getCatalogIcon(
  label: string,
  type: Transaction["type"],
  customCategories: CustomCategory[] = []
): CategoryIconKey {
  return getCatalogCategory(label, type, customCategories)?.icon ?? FALLBACK_CATEGORY_ICON
}

export function listPickerCategories(
  type: Transaction["type"],
  customCategories: CustomCategory[],
  selectedName?: string
): CatalogCategory[] {
  const defaults: CatalogCategory[] = defaultCategoriesForType(type).map((c) => ({
    id: c.key,
    key: c.key,
    name: c.name,
    type,
    color: c.color,
    icon: c.icon,
    isDefault: true,
    archived: false,
  }))

  const custom = customCategories
    .filter((c) => c.type === type && (!c.archived || categoryNamesEqual(c.name, selectedName ?? "")))
    .map((c) => ({
      id: c.id,
      key: c.key,
      name: c.name,
      type: c.type,
      color: c.color,
      icon: isCategoryIconKey(c.icon) ? c.icon : DEFAULT_CATEGORY_ICON,
      isDefault: false,
      archived: c.archived,
    }))

  return [...defaults, ...custom]
}

export function listManagedCategories(
  type: Transaction["type"],
  customCategories: CustomCategory[]
): CatalogCategory[] {
  const defaults: CatalogCategory[] = defaultCategoriesForType(type).map((c) => ({
    id: c.key,
    key: c.key,
    name: c.name,
    type,
    color: c.color,
    icon: c.icon,
    isDefault: true,
    archived: false,
  }))
  const custom = customCategories
    .filter((c) => c.type === type)
    .map((c) => ({
      id: c.id,
      key: c.key,
      name: c.name,
      type: c.type,
      color: c.color,
      icon: isCategoryIconKey(c.icon) ? c.icon : DEFAULT_CATEGORY_ICON,
      isDefault: false,
      archived: c.archived,
    }))
  return [...defaults, ...custom]
}

export function isKnownCategoryName(
  name: string,
  type: Transaction["type"],
  customCategories: CustomCategory[]
): boolean {
  const resolved = resolveCategoryLabel(name, type, customCategories)
  return Boolean(getCatalogCategory(resolved, type, customCategories))
}

export function validateCategoryName(
  rawName: string,
  type: Transaction["type"],
  customCategories: CustomCategory[],
  options?: { excludeId?: string }
): string | null {
  const name = normalizeCategoryName(rawName)
  if (!name) return "Category name is required."
  if (name.length > CATEGORY_NAME_MAX) {
    return `Category name must be ${CATEGORY_NAME_MAX} characters or fewer.`
  }

  const canonical = resolveCanonicalCategoryName(name, type)
  if (getDefaultCategory(canonical, type) || getDefaultCategory(name, type)) {
    return "That name is already used by a default category."
  }

  const duplicate = customCategories.find(
    (c) =>
      c.type === type &&
      c.id !== options?.excludeId &&
      (categoryNamesEqual(c.name, name) ||
        categoryNamesEqual(c.name, canonical))
  )
  if (duplicate) {
    return duplicate.archived
      ? "An archived category already uses that name. Restore it or choose another name."
      : "A category with that name already exists."
  }

  return null
}

export function slugifyCategoryKey(name: string): string {
  const slug = normalizeCategoryName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
  return slug || "custom"
}
