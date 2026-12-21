// @vitest-environment happy-dom
import React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viProfile from "@/shared/i18n/locales/vi/pages/profile"

const mocks = vi.hoisted(() => ({
  onShare: vi.fn(),
  onReport: vi.fn(),
  onSave: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: { profile: viProfile },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTimeAgo: () => "Vừa xong" }),
}))

vi.mock("@/shared/components/ui/Avatar", () => ({
  default: () => <span />,
}))

vi.mock("@/shared/components/ui/buttons", () => ({
  IconButton: ({ children }) => <button type="button">{children}</button>,
}))

vi.mock("@/shared/components/ui/Popover", () => ({
  default: ({ trigger, content }) => (
    <div>
      {trigger}
      {content(() => {})}
    </div>
  ),
}))

vi.mock("@/shared/components/ui/MenuItem", () => ({
  default: ({ label, onClick, disabled }) => (
    <button type="button" onClick={onClick} disabled={disabled}>{label}</button>
  ),
  MenuList: ({ children }) => <div>{children}</div>,
}))

vi.mock("@/shared/components/ui/TeacherBadge", () => ({
  default: () => null,
}))

import PostHeader from "./PostHeader"

describe("PostHeader community post menu", () => {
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

  it("saves posts while sharing and reporting remain available", () => {
    act(() => root.render(
      <PostHeader
        post={{ authorName: "Kai", privacy: "Public" }}
        isOwnProfile={false}
        canSave
        onSave={mocks.onSave}
        onShare={mocks.onShare}
        canReport
        onReport={mocks.onReport}
      />,
    ))

    const findAction = (label) =>
      Array.from(container.querySelectorAll("button")).find((button) =>
        button.textContent.includes(label),
      )

    const saveAction = findAction("Lưu bài viết")
    expect(saveAction).toBeDefined()
    expect(saveAction.disabled).toBe(false)
    act(() => saveAction.click())
    act(() => findAction("Chia sẻ lên tường").click())
    act(() => findAction("Báo cáo bài viết").click())

    expect(mocks.onSave).toHaveBeenCalledOnce()
    expect(mocks.onShare).toHaveBeenCalledOnce()
    expect(mocks.onReport).toHaveBeenCalledOnce()
  })

  it("labels the action to remove a post that is already saved", () => {
    act(() => root.render(
      <PostHeader
        post={{ authorName: "Kai", privacy: "Public" }}
        isOwnProfile={false}
        canSave
        isSaved
        onSave={mocks.onSave}
      />,
    ))

    expect(container.textContent).toContain("Bỏ lưu bài viết")
  })

  it("shows the public privacy icon without its text label", () => {
    act(() => root.render(
      <PostHeader
        post={{ authorName: "Kai", privacy: "Public" }}
        isOwnProfile={false}
      />,
    ))

    expect(container.textContent).not.toContain("Công khai")
    expect(
      container.querySelector('[role="img"][aria-label="Công khai"] svg'),
    ).toBeTruthy()
  })

})
