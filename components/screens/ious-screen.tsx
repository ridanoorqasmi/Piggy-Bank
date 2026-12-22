"use client"

import { useMemo, useState, type ReactNode } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useCurrency } from "@/contexts/currency-context"
import {
  iouStatus,
  outstandingTotals,
  remainingAmount,
  repaidAmount,
  todayIso,
  type Iou,
  type IouInput,
  type IouStatus,
} from "@/lib/iou"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type Filter = "owed-to-me" | "i-owe" | "settled"

interface IousScreenProps {
  ious: Iou[]
  loading: boolean
  error?: string | null
  onCreate: (input: IouInput) => Promise<void>
  onUpdate: (iouId: string, input: IouInput) => Promise<void>
  onDelete: (iouId: string) => Promise<void>
  onRepay: (iouId: string, amount: number, date: string, note: string) => Promise<void>
  onSettle: (iouId: string) => Promise<void>
}

const emptyForm = (): IouInput => ({
  direction: "owed-to-me",
  personName: "",
  amount: 0,
  description: "",
  date: todayIso(),
  dueDate: null,
})

export function IousScreen({
  ious,
  loading,
  error,
  onCreate,
  onUpdate,
  onDelete,
  onRepay,
  onSettle,
}: IousScreenProps) {
  const { formatWithSymbol } = useCurrency()
  const [filter, setFilter] = useState<Filter>("owed-to-me")
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<Iou | null>(null)
  const [detail, setDetail] = useState<Iou | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [form, setForm] = useState<IouInput>(emptyForm)
  const [amountText, setAmountText] = useState("")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [repayAmount, setRepayAmount] = useState("")
  const [repayDate, setRepayDate] = useState(todayIso())
  const [repayNote, setRepayNote] = useState("")
  const [repayError, setRepayError] = useState<string | null>(null)

  const totals = useMemo(() => outstandingTotals(ious), [ious])
  const today = todayIso()

  const visible = useMemo(() => {
    return ious
      .filter((iou) => {
        const status = iouStatus(iou, today)
        if (filter === "settled") return status === "Settled"
        if (status === "Settled") return false
        return iou.direction === filter
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  }, [ious, filter, today])

  const detailIou = detail ? ious.find((iou) => iou.id === detail.id) ?? detail : null

  function openCreate() {
    setEditing(null)
    setForm(emptyForm())
    setAmountText("")
    setFormError(null)
    setEditorOpen(true)
  }

  function openEdit(iou: Iou) {
    setEditing(iou)
    setForm({
      direction: iou.direction,
      personName: iou.personName,
      amount: iou.amount,
      description: iou.description,
      date: iou.date,
      dueDate: iou.dueDate,
    })
    setAmountText(String(iou.amount))
    setFormError(null)
    setEditorOpen(true)
  }

  async function saveForm() {
    const amount = Number(amountText)
    const input: IouInput = { ...form, amount }
    setSaving(true)
    setFormError(null)
    try {
      if (editing) await onUpdate(editing.id, input)
      else await onCreate(input)
      setEditorOpen(false)
      toast.success(editing ? "IOU updated" : "IOU added")
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save IOU")
    } finally {
      setSaving(false)
    }
  }

  async function submitRepayment() {
    if (!detailIou) return
    setRepayError(null)
    try {
      await onRepay(detailIou.id, Number(repayAmount), repayDate, repayNote)
      setRepayAmount("")
      setRepayNote("")
      toast.success("Repayment recorded")
    } catch (error) {
      setRepayError(error instanceof Error ? error.message : "Could not record repayment")
    }
  }

  return (
    <div className="min-h-dvh bg-background pb-24">
      <header className="sticky top-0 z-30 bg-background/95 px-6 pb-4 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="flex items-center justify-between pt-6">
          <div>
            <h1 className="font-serif text-2xl text-foreground">IOUs</h1>
            <p className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">
              Money borrowed and lent
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"
            aria-label="Add IOU"
          >
            <Plus className="size-5" />
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-5 px-6">
        <div className="grid grid-cols-2 gap-3">
          <SummaryCard
            label="Owed to Me"
            value={formatWithSymbol(totals.owedToMe)}
            tone="success"
          />
          <SummaryCard
            label="I Owe"
            value={formatWithSymbol(totals.iOwe)}
            tone="warning"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "owed-to-me", label: "Owed to Me" },
              { id: "i-owe", label: "I Owe" },
              { id: "settled", label: "Settled" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide transition-colors",
                filter === item.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-foreground hover:bg-muted"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading && <p className="text-sm text-muted-foreground">Loading IOUs…</p>}
        {error && (
          <p className="rounded-lg bg-destructive/15 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {!loading && visible.length === 0 && (
          <div className="retro-card rounded-2xl bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {filter === "settled"
                ? "No settled IOUs yet."
                : "Nothing outstanding in this list."}
            </p>
          </div>
        )}

        <ul className="flex flex-col gap-3">
          {visible.map((iou) => {
            const status = iouStatus(iou, today)
            return (
              <li key={iou.id}>
                <button
                  type="button"
                  onClick={() => {
                    setDetail(iou)
                    setRepayAmount("")
                    setRepayDate(todayIso())
                    setRepayNote("")
                    setRepayError(null)
                  }}
                  className="retro-card retro-noise w-full rounded-2xl bg-card p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-serif text-lg text-foreground">
                        {iou.personName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {iou.description || "No description"} · {iou.date}
                      </p>
                    </div>
                    <StatusBadge status={status} />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <p className="text-xs text-muted-foreground">
                      {status === "Settled"
                        ? `Repaid ${formatWithSymbol(repaidAmount(iou))}`
                        : `Remaining ${formatWithSymbol(remainingAmount(iou))}`}
                    </p>
                    <p className="font-serif text-base text-foreground">
                      {formatWithSymbol(iou.amount)}
                    </p>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <Sheet open={editorOpen} onOpenChange={setEditorOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
        >
          <SheetHeader className="px-6 pt-6 pb-2">
            <SheetTitle className="font-serif text-xl text-foreground">
              {editing ? "Edit IOU" : "New IOU"}
            </SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-6 pb-6">
            {formError && (
              <p className="rounded-lg bg-destructive/15 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            )}
            <div className="flex gap-2 rounded-xl border border-border bg-muted p-1">
              {(
                [
                  { id: "owed-to-me", label: "Someone owes me" },
                  { id: "i-owe", label: "I owe someone" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, direction: option.id }))}
                  className={cn(
                    "flex-1 rounded-lg px-2 py-2 text-xs font-bold uppercase tracking-wider",
                    form.direction === option.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <Field label="Person">
              <Input
                value={form.personName}
                onChange={(e) => setForm((prev) => ({ ...prev, personName: e.target.value }))}
                placeholder="Name"
                className="h-12 rounded-xl border-border bg-muted"
              />
            </Field>
            <Field label="Amount">
              <Input
                value={amountText}
                inputMode="decimal"
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="0.00"
                className="h-12 rounded-xl border-border bg-muted font-serif text-xl"
              />
            </Field>
            <Field label="Description">
              <Input
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Optional note"
                className="h-12 rounded-xl border-border bg-muted"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                  className="h-12 rounded-xl border-border bg-muted"
                />
              </Field>
              <Field label="Due date">
                <Input
                  type="date"
                  value={form.dueDate ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      dueDate: e.target.value || null,
                    }))
                  }
                  className="h-12 rounded-xl border-border bg-muted"
                />
              </Field>
            </div>
            <Button
              type="button"
              disabled={saving}
              onClick={saveForm}
              className="h-12 rounded-xl text-sm font-bold uppercase tracking-wider"
            >
              {saving ? "Saving…" : "Save IOU"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={detailIou !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
        >
          {detailIou && (
            <>
              <SheetHeader className="px-6 pt-6 pb-2">
                <SheetTitle className="font-serif text-xl text-foreground">
                  {detailIou.personName}
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-6 pb-6">
                <div className="flex items-center justify-between">
                  <StatusBadge status={iouStatus(detailIou, today)} />
                  <p className="text-xs text-muted-foreground">
                    {detailIou.direction === "owed-to-me" ? "Owed to me" : "I owe"}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <MiniStat label="Original" value={formatWithSymbol(detailIou.amount)} />
                  <MiniStat label="Repaid" value={formatWithSymbol(repaidAmount(detailIou))} />
                  <MiniStat
                    label="Remaining"
                    value={formatWithSymbol(remainingAmount(detailIou))}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  {detailIou.description || "No description"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Dated {detailIou.date}
                  {detailIou.dueDate ? ` · Due ${detailIou.dueDate}` : ""}
                </p>

                {iouStatus(detailIou, today) !== "Settled" && (
                  <div className="rounded-2xl border border-dashed border-border p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Record repayment
                    </p>
                    {repayError && (
                      <p className="mb-2 text-sm text-destructive">{repayError}</p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        value={repayAmount}
                        inputMode="decimal"
                        onChange={(e) => setRepayAmount(e.target.value)}
                        placeholder="Amount"
                        className="h-11 rounded-xl border-border bg-muted"
                      />
                      <Input
                        type="date"
                        value={repayDate}
                        onChange={(e) => setRepayDate(e.target.value)}
                        className="h-11 rounded-xl border-border bg-muted"
                      />
                    </div>
                    <Input
                      value={repayNote}
                      onChange={(e) => setRepayNote(e.target.value)}
                      placeholder="Optional note"
                      className="mt-2 h-11 rounded-xl border-border bg-muted"
                    />
                    <div className="mt-3 flex gap-2">
                      <Button
                        type="button"
                        onClick={submitRepayment}
                        className="h-11 flex-1 rounded-xl text-xs font-bold uppercase tracking-wider"
                      >
                        Add repayment
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await onSettle(detailIou.id)
                            toast.success("IOU settled")
                          } catch (error) {
                            toast.error(
                              error instanceof Error ? error.message : "Could not settle IOU"
                            )
                          }
                        }}
                        className="h-11 flex-1 rounded-xl border-border text-xs font-bold uppercase tracking-wider"
                      >
                        Mark settled
                      </Button>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Repayment history
                  </p>
                  {detailIou.repayments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No repayments yet.</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {detailIou.repayments.map((repayment) => (
                        <li
                          key={repayment.id}
                          className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2 text-sm"
                        >
                          <span className="text-muted-foreground">
                            {repayment.date}
                            {repayment.note ? ` · ${repayment.note}` : ""}
                          </span>
                          <span className="font-medium text-foreground">
                            {formatWithSymbol(repayment.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDetail(null)
                      openEdit(detailIou)
                    }}
                    className="h-11 flex-1 rounded-xl border-border text-xs font-bold uppercase tracking-wider"
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeleteId(detailIou.id)}
                    className="h-11 flex-1 rounded-xl border-border text-xs font-bold uppercase tracking-wider text-destructive"
                  >
                    <Trash2 className="mr-1 size-4" />
                    Delete
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className="border-border bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this IOU?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the IOU and its repayment history. Account balances are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleteId) return
                try {
                  await onDelete(deleteId)
                  setDetail(null)
                  toast.success("IOU deleted")
                } catch {
                  toast.error("Could not delete IOU")
                } finally {
                  setDeleteId(null)
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: "success" | "warning"
}) {
  return (
    <div className="retro-card retro-noise rounded-2xl bg-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 font-serif text-xl",
          tone === "success" ? "text-piggy-success" : "text-piggy-warning"
        )}
      >
        {value}
      </p>
    </div>
  )
}

function StatusBadge({ status }: { status: IouStatus }) {
  const styles: Record<IouStatus, string> = {
    Pending: "bg-muted text-muted-foreground",
    "Partially Paid": "bg-primary/15 text-primary",
    Overdue: "bg-destructive/15 text-destructive",
    Settled: "bg-piggy-success/15 text-piggy-success",
  }
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider",
        styles[status]
      )}
    >
      {status}
    </span>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/40 px-2 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="font-serif text-sm text-foreground">{value}</p>
    </div>
  )
}
