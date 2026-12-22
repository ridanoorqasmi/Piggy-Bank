"use client"

import { useMemo, useState } from "react"
import { Archive, ArchiveRestore, ArrowLeft, Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { CategoryIcon } from "@/components/category-icon"
import { useCategoryCatalog } from "@/contexts/category-context"
import {
  CATEGORY_NAME_MAX,
  CUSTOM_CATEGORY_COLORS,
  listManagedCategories,
  validateCategoryName,
  type CatalogCategory,
} from "@/lib/category-catalog"
import { CATEGORY_ICON_KEYS, type CategoryIconKey } from "@/constants/category-icons"
import { getLucideCategoryIcon } from "@/components/category-icon"
import type { Transaction } from "@/lib/types"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

interface CategoriesScreenProps {
  onBack: () => void
}

type EditorState =
  | { mode: "create"; type: Transaction["type"] }
  | { mode: "edit"; category: CatalogCategory }

export function CategoriesScreen({ onBack }: CategoriesScreenProps) {
  const {
    customCategories,
    loading,
    createCategory,
    updateCategory,
    setCategoryArchived,
  } = useCategoryCatalog()
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [name, setName] = useState("")
  const [color, setColor] = useState<string>(CUSTOM_CATEGORY_COLORS[0])
  const [icon, setIcon] = useState<CategoryIconKey>("star")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const expenseRows = useMemo(
    () => listManagedCategories("expense", customCategories),
    [customCategories]
  )
  const incomeRows = useMemo(
    () => listManagedCategories("income", customCategories),
    [customCategories]
  )

  function openCreate(type: Transaction["type"]) {
    setEditor({ mode: "create", type })
    setName("")
    setColor(CUSTOM_CATEGORY_COLORS[0])
    setIcon("star")
    setFormError(null)
  }

  function openEdit(category: CatalogCategory) {
    if (category.isDefault) return
    setEditor({ mode: "edit", category })
    setName(category.name)
    setColor(category.color)
    setIcon(category.icon)
    setFormError(null)
  }

  async function handleSave() {
    if (!editor) return
    const type = editor.mode === "create" ? editor.type : editor.category.type
    const excludeId = editor.mode === "edit" ? editor.category.id : undefined
    const error = validateCategoryName(name, type, customCategories, { excludeId })
    if (error) {
      setFormError(error)
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      if (editor.mode === "create") {
        await createCategory({ name, type, color, icon })
        toast.success("Category created")
      } else {
        await updateCategory(editor.category.id, { name, color, icon })
        toast.success("Category updated")
      }
      setEditor(null)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save category")
    } finally {
      setSaving(false)
    }
  }

  async function toggleArchive(category: CatalogCategory) {
    if (category.isDefault) return
    try {
      await setCategoryArchived(category.id, !category.archived)
      toast.success(category.archived ? "Category restored" : "Category archived")
    } catch {
      toast.error("Could not update category")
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
            <h1 className="font-serif text-2xl text-foreground">Categories</h1>
            <p className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">
              Income & expense labels
            </p>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-6 px-6">
        {loading && (
          <p className="text-sm text-muted-foreground">Loading categories…</p>
        )}
        <CategorySection
          title="Expense"
          rows={expenseRows}
          onAdd={() => openCreate("expense")}
          onEdit={openEdit}
          onToggleArchive={toggleArchive}
        />
        <CategorySection
          title="Income"
          rows={incomeRows}
          onAdd={() => openCreate("income")}
          onEdit={openEdit}
          onToggleArchive={toggleArchive}
        />
      </div>

      <Sheet open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
        >
          <SheetHeader className="px-6 pt-6 pb-2">
            <SheetTitle className="font-serif text-xl text-foreground">
              {editor?.mode === "edit" ? "Edit category" : "New category"}
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-5 px-6 pb-6">
            {formError && (
              <p className="rounded-lg bg-destructive/15 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <Label
                htmlFor="category-name"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Name
              </Label>
              <Input
                id="category-name"
                value={name}
                maxLength={CATEGORY_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Coffee"
                className="h-12 rounded-xl border-border bg-muted text-foreground"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Color
              </Label>
              <div className="flex flex-wrap gap-2">
                {CUSTOM_CATEGORY_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Color ${swatch}`}
                    onClick={() => setColor(swatch)}
                    className={cn(
                      "size-8 rounded-full border-2 transition-transform",
                      color === swatch
                        ? "scale-110 border-foreground"
                        : "border-transparent"
                    )}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Icon
              </Label>
              <div className="grid max-h-40 grid-cols-6 gap-2 overflow-y-auto sm:grid-cols-8">
                {CATEGORY_ICON_KEYS.map((key) => {
                  const Icon = getLucideCategoryIcon(key)
                  const selected = icon === key
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={key}
                      onClick={() => setIcon(key)}
                      className={cn(
                        "flex size-10 items-center justify-center rounded-xl border transition-colors",
                        selected
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-muted/40 text-foreground hover:bg-muted"
                      )}
                    >
                      <Icon className="size-4" />
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-3 py-3">
              <CategoryIcon icon={icon} color={color} />
              <span className="truncate text-sm font-semibold text-foreground">
                {name.trim() || "Preview"}
              </span>
            </div>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="h-12 rounded-xl text-sm font-bold uppercase tracking-wider"
            >
              {saving ? "Saving…" : "Save category"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function CategorySection({
  title,
  rows,
  onAdd,
  onEdit,
  onToggleArchive,
}: {
  title: string
  rows: CatalogCategory[]
  onAdd: () => void
  onEdit: (category: CatalogCategory) => void
  onToggleArchive: (category: CatalogCategory) => void
}) {
  const active = rows.filter((r) => !r.archived)
  const archived = rows.filter((r) => r.archived)

  return (
    <section className="retro-card retro-noise rounded-2xl bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-serif text-lg text-foreground">{title}</h2>
        <Button
          type="button"
          variant="outline"
          onClick={onAdd}
          className="h-9 rounded-xl border-border bg-background px-3 text-xs font-bold uppercase tracking-wider"
        >
          <Plus className="mr-1 size-3.5" />
          Add
        </Button>
      </div>
      <ul className="flex flex-col gap-1">
        {active.map((row) => (
          <CategoryRow
            key={row.key}
            row={row}
            onEdit={onEdit}
            onToggleArchive={onToggleArchive}
          />
        ))}
      </ul>
      {archived.length > 0 && (
        <div className="mt-4 border-t border-dashed border-border/60 pt-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Archived
          </p>
          <ul className="flex flex-col gap-1">
            {archived.map((row) => (
              <CategoryRow
                key={row.key}
                row={row}
                onEdit={onEdit}
                onToggleArchive={onToggleArchive}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function CategoryRow({
  row,
  onEdit,
  onToggleArchive,
}: {
  row: CatalogCategory
  onEdit: (category: CatalogCategory) => void
  onToggleArchive: (category: CatalogCategory) => void
}) {
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-xl px-2 py-2",
        row.archived && "opacity-60"
      )}
    >
      <CategoryIcon icon={row.icon} color={row.color} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{row.name}</p>
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {row.isDefault ? "Default" : row.archived ? "Archived" : "Custom"}
        </p>
      </div>
      {!row.isDefault && (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(row)}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`Edit ${row.name}`}
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleArchive(row)}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={row.archived ? `Restore ${row.name}` : `Archive ${row.name}`}
          >
            {row.archived ? (
              <ArchiveRestore className="size-4" />
            ) : (
              <Archive className="size-4" />
            )}
          </button>
        </div>
      )}
    </li>
  )
}
