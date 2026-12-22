"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { CategoryIcon } from "@/components/category-icon"
import { useCategoryCatalog } from "@/contexts/category-context"
import { FALLBACK_CATEGORY_COLOR } from "@/constants/categories"

interface CategoryPickerProps {
  variant: "expense" | "income"
  value: string
  onChange: (canonicalName: string) => void
  id?: string
  "aria-labelledby"?: string
}

export function CategoryPicker({
  variant,
  value,
  onChange,
  id,
  "aria-labelledby": ariaLabelledBy,
}: CategoryPickerProps) {
  const { pickerCategories, getColor, getIcon } = useCategoryCatalog()
  const [query, setQuery] = useState("")
  const catalogRows = pickerCategories(variant, value)
  const rows =
    value && !catalogRows.some((c) => c.name === value)
      ? [
          {
            id: value,
            key: `historical-${value}`,
            name: value,
            type: variant,
            color: getColor(value, variant),
            icon: getIcon(value, variant),
            isDefault: false,
            archived: false,
          },
          ...catalogRows,
        ]
      : catalogRows

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((c) => c.name.toLowerCase().includes(q))
  }, [rows, query])

  const selectedRow = rows.find((c) => c.name === value)
  const previewColor = selectedRow?.color ?? (value ? getColor(value, variant) : FALLBACK_CATEGORY_COLOR)
  const previewIcon = selectedRow?.icon ?? (value ? getIcon(value, variant) : "ellipsis")

  return (
    <div
      id={id}
      role="listbox"
      aria-labelledby={ariaLabelledBy}
      className="flex max-h-[48vh] flex-col overflow-hidden rounded-xl border border-border bg-muted/40"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border/50 bg-card/60 px-3 py-2.5">
        {value ? (
          <CategoryIcon
            icon={previewIcon}
            color={previewColor}
            className="size-7 rounded-md"
            iconClassName="size-3.5"
          />
        ) : (
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: previewColor }}
            aria-hidden
          />
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {value ? value : "Select a category"}
        </span>
      </div>
      <div className="shrink-0 border-b border-border/40 px-2 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search categories"
            aria-label="Search categories"
            className="h-9 rounded-lg border-border bg-background pl-8 text-sm"
          />
        </div>
      </div>
      <div className="max-h-[36vh] min-h-0 flex-1 overflow-y-auto overscroll-contain py-1.5 pl-2 pr-1">
        <div className="flex flex-col gap-0.5">
          {filtered.map((c) => {
            const selected = value === c.name
            return (
              <button
                key={c.key}
                type="button"
                role="option"
                aria-selected={selected}
                data-testid="category-option"
                data-category={c.name}
                onClick={() => onChange(c.name)}
                className={cn(
                  "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  selected
                    ? "bg-card text-foreground ring-1 ring-primary/40"
                    : "text-foreground hover:bg-muted"
                )}
              >
                <CategoryIcon
                  icon={c.icon}
                  color={c.color}
                  className="size-7 rounded-md"
                  iconClassName="size-3.5"
                />
                <span className="min-w-0 flex-1 truncate leading-snug">
                  {c.name}
                  {c.archived ? " (archived)" : ""}
                </span>
              </button>
            )
          })}
          {filtered.length === 0 && (
            <p className="px-2.5 py-4 text-center text-xs text-muted-foreground">
              No categories match “{query.trim()}”.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
