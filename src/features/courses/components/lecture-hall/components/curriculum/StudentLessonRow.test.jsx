// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({ id: "1" }),
  }
})

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      courses: {
        lectureHall: {
          curriculum: {},
          postDetail: {},
          linkPage: {},
        },
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDateTime: (value) => String(value || "") }),
}))

vi.mock("./AssignmentStatusBadge", () => ({ default: () => null }))
vi.mock("./QuizStatusBadge", () => ({ default: () => null }))

import StudentLessonRow from "./StudentLessonRow"

const findButton = (text) =>
  Array.from(document.querySelectorAll("button")).find((button) =>
    button.textContent?.includes(text),
  )

const renderRow = (container, item, onSelectLesson = vi.fn()) => {
  const root = createRoot(container)
  act(() => {
    root.render(
      <StudentLessonRow item={item} onSelectLesson={onSelectLesson} />,
    )
  })
  return { root, onSelectLesson }
}

describe("StudentLessonRow YouTube link", () => {
  let container

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("toggles the iframe without triggering the parent row action", () => {
    const { root, onSelectLesson } = renderRow(container, {
      type: "link",
      title: "Bài giảng",
      meta: "https://youtu.be/dQw4w9WgXcQ",
      itemId: "5",
    })

    expect(container.querySelector("iframe")).toBeNull()

    act(() => findButton("Mở video").click())
    const iframe = container.querySelector("iframe")
    expect(iframe).toBeTruthy()
    expect(iframe.getAttribute("src")).toContain("/embed/dQw4w9WgXcQ")
    expect(onSelectLesson).not.toHaveBeenCalled()

    act(() => findButton("Đóng").click())
    expect(container.querySelector("iframe")).toBeNull()

    act(() => root.unmount())
  })

  it("strips HTML tags and decodes entities before extracting the video id", () => {
    const { root } = renderRow(container, {
      type: "link",
      title: "Bài giảng",
      meta: '<a href="https://youtu.be/dQw4w9WgXcQ">https://youtu.be/dQw4w9WgXcQ</a>',
      itemId: "5",
    })

    act(() => findButton("Mở video").click())
    expect(container.querySelector("iframe")?.getAttribute("src")).toContain(
      "/embed/dQw4w9WgXcQ",
    )

    act(() => root.unmount())

    const { root: entityRoot } = renderRow(container, {
      type: "link",
      title: "Bài giảng 2",
      meta: "https://www.youtube.com/watch?v&#x3D;dQw4w9WgXcQ",
      itemId: "6",
    })

    act(() => findButton("Mở video").click())
    expect(container.querySelector("iframe")?.getAttribute("src")).toContain(
      "/embed/dQw4w9WgXcQ",
    )

    act(() => entityRoot.unmount())
  })

  it("does not offer a video toggle for a non-YouTube link", () => {
    const { root } = renderRow(container, {
      type: "link",
      title: "Trang tham khảo",
      meta: "https://example.com/lesson",
      itemId: "5",
    })

    expect(findButton("Mở video")).toBeUndefined()
    expect(findButton("Mở liên kết")).toBeTruthy()
    expect(container.querySelector("iframe")).toBeNull()

    act(() => root.unmount())
  })
})
