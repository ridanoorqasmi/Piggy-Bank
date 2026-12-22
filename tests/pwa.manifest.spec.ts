import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

/**
 * Static validation of `public/manifest.json`.
 *
 * This runs in pure Node (no browser, no network) and guards the minimum
 * fields Chrome requires to consider the app installable.
 * Reference: https://web.dev/articles/install-criteria
 */

type ManifestIcon = {
  src: string
  sizes: string
  type: string
  purpose?: string
}

type Manifest = {
  name?: string
  short_name?: string
  description?: string
  start_url?: string
  display?: string
  background_color?: string
  theme_color?: string
  icons?: ManifestIcon[]
}

function loadManifest(): Manifest {
  const path = resolve(process.cwd(), "public/manifest.json")
  const raw = readFileSync(path, "utf8")
  return JSON.parse(raw) as Manifest
}

const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const INSTALLABLE_DISPLAY = new Set(["standalone", "fullscreen", "minimal-ui"])

describe("PWA manifest.json (static)", () => {
  const manifest = loadManifest()

  it("parses as valid JSON", () => {
    expect(manifest).toBeTypeOf("object")
  })

  it("has a non-empty name and short_name", () => {
    expect(manifest.name).toBeTruthy()
    expect(typeof manifest.name).toBe("string")
    expect(manifest.short_name).toBeTruthy()
    expect(typeof manifest.short_name).toBe("string")
  })

  it("uses an installable display mode", () => {
    expect(manifest.display).toBeTruthy()
    expect(INSTALLABLE_DISPLAY.has(manifest.display as string)).toBe(true)
  })

  it("defines a start_url", () => {
    expect(manifest.start_url).toBeTruthy()
  })

  it("uses valid hex colors for theme_color and background_color", () => {
    expect(manifest.theme_color).toMatch(HEX)
    expect(manifest.background_color).toMatch(HEX)
  })

  it("declares an icons array", () => {
    expect(Array.isArray(manifest.icons)).toBe(true)
    expect(manifest.icons!.length).toBeGreaterThan(0)
  })

  it("includes a 192x192 PNG icon (Chrome install requirement)", () => {
    const icon = manifest.icons!.find(
      (i) => i.sizes?.includes("192x192") && i.type === "image/png",
    )
    expect(icon, "missing 192x192 image/png icon").toBeTruthy()
    expect(icon!.src.startsWith("/") || icon!.src.startsWith("http")).toBe(true)
  })

  it("includes a 512x512 PNG icon (Chrome install requirement)", () => {
    const icon = manifest.icons!.find(
      (i) => i.sizes?.includes("512x512") && i.type === "image/png",
    )
    expect(icon, "missing 512x512 image/png icon").toBeTruthy()
    expect(icon!.src.startsWith("/") || icon!.src.startsWith("http")).toBe(true)
  })

  it("icon src paths point to files that exist on disk", () => {
    const missing: string[] = []
    for (const icon of manifest.icons!) {
      if (!icon.src.startsWith("/")) continue
      const filePath = resolve(process.cwd(), "public", icon.src.replace(/^\//, ""))
      try {
        readFileSync(filePath)
      } catch {
        missing.push(icon.src)
      }
    }
    expect(missing, `missing icon files: ${missing.join(", ")}`).toEqual([])
  })
})
