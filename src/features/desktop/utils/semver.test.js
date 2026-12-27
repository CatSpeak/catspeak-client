import { describe, expect, it } from "vitest"
import { compareSemver, isNewerDesktopVersion, parseSemver } from "./semver"

describe("desktop semver comparator", () => {
  it("parses valid SemVer 2.0.0 strings with optional v prefix and build metadata", () => {
    expect(parseSemver("0.2.0")).toEqual({
      major: 0,
      minor: 2,
      patch: 0,
      prerelease: [],
    })
    expect(parseSemver("v0.2.0-beta.1+build.42")).toEqual({
      major: 0,
      minor: 2,
      patch: 0,
      prerelease: ["beta", 1],
    })
    expect(parseSemver("not-a-version")).toBeNull()
    expect(parseSemver(null)).toBeNull()
  })

  it("orders stable releases and prereleases per SemVer 2.0.0 precedence", () => {
    expect(compareSemver("0.2.0", "0.1.0")).toBe(1)
    expect(compareSemver("0.2.0", "0.2.0-beta.1")).toBe(1)
    expect(compareSemver("0.2.0-beta.2", "0.2.0-beta.1")).toBe(1)
    expect(compareSemver("0.2.0-rc.1", "0.2.0-beta.10")).toBe(1)
    expect(compareSemver("0.2.0-beta.10", "0.2.0-beta.2")).toBe(1)
    expect(compareSemver("0.2.0+a", "0.2.0+b")).toBe(0)
    expect(compareSemver("0.1.0-beta.1", "0.2.0-beta.1")).toBe(-1)
    expect(compareSemver("bad", "0.2.0")).toBeNull()
  })

  it("reports isNewerDesktopVersion accurately", () => {
    expect(isNewerDesktopVersion("0.1.0-beta.1", "0.2.0-beta.1")).toBe(true)
    expect(isNewerDesktopVersion("0.2.0-beta.1", "0.2.0")).toBe(true)
    expect(isNewerDesktopVersion("0.2.0", "0.2.0")).toBe(false)
    expect(isNewerDesktopVersion("0.2.0", "0.2.0-beta.9")).toBe(false)
    expect(isNewerDesktopVersion("invalid", "0.2.0")).toBe(false)
  })
})
