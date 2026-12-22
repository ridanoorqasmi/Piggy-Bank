declare module "jspdf-autotable" {
  import type { jsPDF } from "jspdf"

  interface AutoTableOptions {
    startY?: number
    head?: (string | number)[][]
    body?: (string | number)[][]
    styles?: Record<string, unknown>
    headStyles?: Record<string, unknown>
    columnStyles?: Record<string | number, Record<string, unknown>>
    alternateRowStyles?: Record<string, unknown>
    margin?: { left?: number; right?: number }
    showHead?: false | "everyPage" | "firstPage"
    didDrawPage?: (data: { pageNumber: number }) => void
  }

  function autoTable(doc: jsPDF, options: AutoTableOptions): void
  export default autoTable
}