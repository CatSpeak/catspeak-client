// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { ThemeProvider, useTheme } from "./ThemeContext"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const ThemeProbe = () => {
  const { theme, resolvedTheme, isDark } = useTheme()
  return (
    <span data-testid="probe">
      {theme}|{resolvedTheme}|{String(isDark)}
    </span>
  )
}

let container
let root

const mountProvider = async () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
  })
  return container.querySelector('[data-testid="probe"]')
}

const probeText = () => container.querySelector('[data-testid="probe"]').textContent

const fireStorage = async (key, newValue) => {
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent("storage", { key, newValue, storageArea: window.localStorage }),
    )
  })
}

beforeEach(() => {
  window.localStorage.clear()
  document.documentElement.classList.remove("dark")
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  document.documentElement.classList.remove("dark")
  window.localStorage.clear()
  root = null
  container = null
})

describe("RC-11: ThemeContext cross-document theme sync", () => {
  it("applies the `.dark` class and state when another tab writes localStorage.theme", async () => {
    await mountProvider()
    expect(probeText()).toBe("system|light|false")
    expect(document.documentElement.classList.contains("dark")).toBe(false)

    window.localStorage.setItem("theme", "dark")
    await fireStorage("theme", "dark")

    expect(probeText()).toBe("dark|dark|true")
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe("dark")

    window.localStorage.setItem("theme", "light")
    await fireStorage("theme", "light")

    expect(probeText()).toBe("light|light|false")
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })

  it("falls back to `system` for unknown or cleared stored values", async () => {
    await mountProvider()

    window.localStorage.setItem("theme", "solarized")
    await fireStorage("theme", "solarized")
    expect(probeText()).toBe("system|light|false")

    window.localStorage.setItem("theme", "dark")
    await fireStorage("theme", "dark")
    expect(probeText()).toBe("dark|dark|true")

    window.localStorage.removeItem("theme")
    await fireStorage(null, null)
    expect(probeText()).toBe("system|light|false")
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })

  it("ignores storage events for unrelated keys", async () => {
    await mountProvider()

    window.localStorage.setItem("theme", "dark")
    await fireStorage("catspeak_other", "dark")

    expect(probeText()).toBe("system|light|false")
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })

  it("stops listening to storage events after unmount", async () => {
    await mountProvider()
    await act(async () => {
      root.unmount()
    })
    root = null

    // Would throw if the detached listener still called setState on a dead root.
    await fireStorage("theme", "dark")
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })
})
