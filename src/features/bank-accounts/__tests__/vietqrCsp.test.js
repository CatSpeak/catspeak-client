import { describe, expect, it } from "vitest"
import { readFileSync, readdirSync } from "fs"
import path from "path"
import { fileURLToPath } from "url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLIENT_ROOT = path.resolve(HERE, "../../../..")
const SRC_DIR = path.join(CLIENT_ROOT, "src")
const VERCEL_JSON = path.join(CLIENT_ROOT, "vercel.json")

// Assembled at runtime so this test file itself never contains the forbidden literal.
const LEGACY_QR_DOMAIN = ["vietqr", "io"].join(".")
const LEGACY_QR_HOST = ["img", LEGACY_QR_DOMAIN].join(".")

const TEXT_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".json",
  ".md",
  ".css",
  ".html",
  ".svg",
])

const walk = (dir) => {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue
      files.push(...walk(full))
      continue
    }
    if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(full)
    }
  }
  return files
}

const contentSecurityPolicies = () => {
  const manifest = JSON.parse(readFileSync(VERCEL_JSON, "utf8"))
  const values = []
  for (const rule of manifest.headers || []) {
    for (const header of rule.headers || []) {
      if (String(header.key || "").toLowerCase() === "content-security-policy") {
        values.push(String(header.value || ""))
      }
    }
  }
  return values
}

describe("Ticket #20: offline NAPAS QR CSP cleanup", () => {
  it("keeps zero legacy QR image host entries in every CSP header", () => {
    const values = contentSecurityPolicies()
    expect(values.length).toBeGreaterThanOrEqual(2)

    for (const csp of values) {
      expect(csp).not.toContain(LEGACY_QR_HOST)
      // Non-billing chat invites still legitimately use the qrserver renderer.
      expect(csp).toContain("https://api.qrserver.com")
      expect(csp).toContain("default-src 'self'")
      expect(csp).toContain("frame-ancestors 'none'")
      expect(csp).toContain("object-src 'none'")
    }

    expect(readFileSync(VERCEL_JSON, "utf8")).not.toContain(LEGACY_QR_HOST)
  })

  it("has zero legacy QR provider references anywhere under src", () => {
    const offenders = walk(SRC_DIR).filter((file) =>
      readFileSync(file, "utf8").includes(LEGACY_QR_DOMAIN),
    )
    expect(offenders).toEqual([])
  })
})
