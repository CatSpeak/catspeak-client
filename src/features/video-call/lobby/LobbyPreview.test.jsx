// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { actionFor, defaults, readSettings, saveSettings } from "./settings"
import { lobbyCopy } from "./copy"
import ResourceDesk from "./ResourceDesk"

const catalog = vi.hoisted(() => ({ data: [] }))
vi.mock("@/features/websites/api/websiteApi", () => ({
  useGetWebsitesQuery: () => catalog,
}))

describe("Lounge controls", () => {
  it("restores valid settings and drops invalid device preferences", () => {
    saveSettings({ sensitivity: 1.7, speed: -4, fov: 130 })
    expect(readSettings()).toEqual({ ...defaults, sensitivity: 1.7 })
    saveSettings(defaults)
  })

  it("keeps older bindings and supplies jump and sprint without collisions", () => {
    expect(actionFor(defaults.bindings, "Space")).toBe("jump")
    expect(actionFor(defaults.bindings, "ShiftLeft")).toBe("sprint")
    expect(actionFor(defaults.bindings, "ShiftRight")).toBe("sprint")
    saveSettings({ toggle: true, bindings: { interact: "Space", crouch: "ShiftLeft", sprint: "ControlLeft" } })
    const { bindings } = readSettings()
    expect(bindings).toEqual({ ...defaults.bindings, interact: "Space", jump: "KeyF" })
    expect(readSettings()).not.toHaveProperty("toggle")
    saveSettings(defaults)
  })

  it("upgrades earlier defaults without taking a custom key", () => {
    const key = "catspeak.lounge.view.v1"
    const bindings = { crouch: "KeyC", interact: "KeyE" }
    localStorage.setItem(key, JSON.stringify({ version: 3, bindings }))
    expect(readSettings().bindings).toMatchObject({ interact: "KeyF" })
    localStorage.setItem(key, JSON.stringify({ version: 3, bindings: { ...bindings, right: "KeyF" } }))
    expect(readSettings().bindings).toMatchObject({ right: "KeyF", interact: "KeyE" })
    saveSettings(defaults)
  })

  it("updates previous defaults and honors explicit settings through sensitivity 10", () => {
    localStorage.setItem("catspeak.lounge.view.v1", JSON.stringify({ sensitivity: 1, bindings: { crouch: "ControlLeft" } }))
    expect(readSettings()).toMatchObject({ sensitivity: 5, bindings: defaults.bindings })
    localStorage.setItem("catspeak.lounge.view.v1", JSON.stringify({ version: 2, sensitivity: 1.8, speed: 7 }))
    expect(readSettings()).toEqual(defaults)
    expect(readSettings()).not.toHaveProperty("speed")
    saveSettings({ sensitivity: 1.8 })
    expect(readSettings().sensitivity).toBe(1.8)
    saveSettings({ sensitivity: 10, bindings: { interact: "KeyR" } })
    expect(readSettings()).toMatchObject({ sensitivity: 10, bindings: { interact: "KeyR" } })
    saveSettings({ sensitivity: 1 })
    expect(readSettings().sensitivity).toBe(1)
    saveSettings(defaults)
  })

  it("provides each control in every interface language", () => {
    for (const copy of Object.values(lobbyCopy)) {
      expect(Object.keys(copy).sort()).toEqual(Object.keys(lobbyCopy.en).sort())
    }
  })
})

describe("Lounge desk", () => {
  const render = url => {
    catalog.data = [{ id: "ef-set", lang: "en", url }]
    return renderToStaticMarkup(<ResourceDesk copy={lobbyCopy.en} lang="en" />)
  }

  it("opens valid catalog resources in an isolated tab", () => {
    const html = render("https://www.efset.org/")
    expect(html).toContain('href="https://www.efset.org/"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).not.toContain("<iframe")
  })

  it.each(["javascript:alert(1)", " //example.org", "https:\\example.org", "https://example.org\n"])(
    "omits invalid resource %s", url => {
      expect(render(url)).not.toContain("href=")
    },
  )
})
