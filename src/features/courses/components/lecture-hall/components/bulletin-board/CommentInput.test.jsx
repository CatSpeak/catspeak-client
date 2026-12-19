// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@tinymce/tinymce-react", () => ({
  Editor: ({ value, onEditorChange }) => (
    <textarea
      data-testid="comment-editor"
      value={value}
      onChange={(event) => onEditorChange(event.target.value)}
    />
  ),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: { courses: { lectureHall: { postDetail: { inputPlaceholder: "Nhập phản hồi" } } } },
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false, resolvedTheme: "light" }),
}))

vi.mock("@/shared/utils/tinymceTheme", () => ({
  getTinyMceThemeInit: () => ({}),
}))

import CommentInput from "./CommentInput"

describe("CommentInput send button", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderInput = () => {
    act(() => {
      root.render(<CommentInput onSubmit={vi.fn()} />)
    })
    return container.querySelector("button")
  }

  it("renders a muted, non-clickable send button when the editor is empty", () => {
    const button = renderInput()

    expect(button.disabled).toBe(true)
    expect(button.className).toContain("bg-gray-200")
    expect(button.className).toContain("text-gray-400")
    expect(button.className).toContain("cursor-not-allowed")
    expect(button.className).not.toContain("bg-[#990011]")
    expect(button.querySelector("svg").getAttribute("class")).toContain("text-current")
  })

  it("keeps the red send button once the user types content", () => {
    const button = renderInput()

    act(() => {
      const editor = container.querySelector('[data-testid="comment-editor"]')
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      ).set
      setter.call(editor, "Xin chào")
      editor.dispatchEvent(new Event("input", { bubbles: true }))
    })

    expect(button.disabled).toBe(false)
    expect(button.className).toContain("bg-[#990011]")
    expect(button.className).not.toContain("cursor-not-allowed")
  })
})
