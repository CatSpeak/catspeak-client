// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import Avatar, { TeacherHat } from "./Avatar"

describe("Avatar URL sanitization, fallback state & TeacherHat", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("rejects dangerous URLs (javascript:, //evil, /\\evil, data:image/svg+xml) and renders initial fallback", () => {
    for (const unsafeSrc of [
      "javascript:alert(1)",
      "//evil.example/a.png",
      "/\\evil.example/a.png",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "data:image/png;base64,iVBORw0KGgo=",
    ]) {
      act(() => {
        root.render(<Avatar src={unsafeSrc} name="Minh Anh" />)
      })
      expect(container.querySelector("img")).toBeNull()
      expect(container.textContent).toBe("M")
    }
  })

  it("renders safe http(s)/relative URLs, falls back on error, and resets when src changes", () => {
    act(() => {
      root.render(<Avatar src="https://cdn.example.com/a.png" name="Linh" />)
    })
    const img1 = container.querySelector("img")
    expect(img1).toBeTruthy()
    expect(img1.getAttribute("src")).toBe("https://cdn.example.com/a.png")

    act(() => {
      img1.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toBe("L")

    act(() => {
      root.render(<Avatar src="/api/media/b.png" name="Linh" />)
    })
    const img2 = container.querySelector("img")
    expect(img2).toBeTruthy()
    expect(img2.getAttribute("src")).toBe("/api/media/b.png")
  })

  it("allows raster data:image/png previews only when allowLocalPreview is enabled", () => {
    const pngData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
    act(() => {
      root.render(<Avatar src={pngData} name="Local" allowLocalPreview />)
    })
    expect(container.querySelector("img")?.getAttribute("src")).toBe(pngData)

    act(() => {
      root.render(
        <Avatar
          src="data:image/svg+xml,<svg onload=alert(1)>"
          name="Local"
          allowLocalPreview
        />,
      )
    })
    expect(container.querySelector("img")).toBeNull()
  })

  it("uses Tailwind v3 drop-shadow-sm (not drop-shadow-xs) on TeacherHat", () => {
    act(() => {
      root.render(<TeacherHat />)
    })
    const svg = container.querySelector("svg")
    expect(svg).toBeTruthy()
    const cls = svg.getAttribute("class") || ""
    expect(cls).toContain("drop-shadow-sm")
    expect(cls).not.toContain("drop-shadow-xs")
  })
})
