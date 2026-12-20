// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ language: "vi" }))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mocks.language }),
}))

vi.mock("framer-motion", () => ({
  motion: { div: ({ children, ...props }) => <div {...props}>{children}</div> },
  AnimatePresence: ({ children }) => <>{children}</>,
}))

import DateTimePicker from "./DateTimePicker"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root = null
let container = null

const renderPicker = (props, language = "vi") => {
  mocks.language = language
  if (root) {
    act(() => root.unmount())
    root = null
  }
  if (container) container.remove()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<DateTimePicker {...props} />)
  })
  return container
}

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
})

describe("DateTimePicker locale formatting", () => {
  it.each([
    ["vi", "05/01/2027, 14:30"],
    ["en", "01/05/2027, 14:30"],
    ["zh", "2027年01月05日 14:30"],
    ["ja", "2027/01/05 14:30"],
  ])("formats value for language %s as %s", (language, expected) => {
    const c = renderPicker(
      { id: "dt", value: "2027-01-05T14:30", onChange: vi.fn() },
      language,
    )
    expect(c.querySelector("#dt").textContent).toBe(expected)
  })
})
