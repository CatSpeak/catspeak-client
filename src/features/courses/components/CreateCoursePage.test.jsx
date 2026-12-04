// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import CreateCoursePage from "../pages/CreateCoursePage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  courseResponse: null,
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: "42" }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { courses: {}, nav: {} }, language: "vi" }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false, resolvedTheme: "light" }),
}))

vi.mock("@tinymce/tinymce-react", () => ({
  Editor: () => <div data-testid="tinymce-mock" />,
}))

vi.mock("@/store/api/instructorApi", () => ({
  useGetInstructorProfileQuery: () => ({ data: { languages: ["ENGLISH"] } }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useCreateCourseMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateCourseMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteCourseMutation: () => [vi.fn(), { isLoading: false }],
  useGetCourseDetailQuery: () => ({
    currentData: mocks.courseResponse,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

let root = null

beforeEach(() => {
  mocks.courseResponse = null
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("M3A CreateCoursePage safe thumbnail URL & broken preview fallback", () => {
  it("never renders an unsafe javascript: preview URL in Course Thumbnail img", () => {
    mocks.courseResponse = {
      id: 42,
      name: "Course 42",
      language: "ENGLISH",
      description: "Desc",
      thumbnailUrl: "javascript:alert(1)",
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<CreateCoursePage />)
    })

    const img = container.querySelector('img[alt="Course Thumbnail"]')
    expect(img).toBeNull()
    expect(container.innerHTML).not.toContain("javascript:")
  })

  it("hides the preview image and falls back to upload prompt when image load fails", () => {
    mocks.courseResponse = {
      id: 42,
      name: "Course 42",
      language: "ENGLISH",
      description: "Desc",
      thumbnailUrl: "https://cdn.example.com/missing-thumb.png",
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<CreateCoursePage />)
    })

    const img = container.querySelector('img[alt="Course Thumbnail"]')
    expect(img).toBeTruthy()
    expect(img.getAttribute("src")).toBe("https://cdn.example.com/missing-thumb.png")

    act(() => {
      img.dispatchEvent(new Event("error"))
    })

    expect(container.querySelector('img[alt="Course Thumbnail"]')).toBeNull()
  })

  it("blocks data:image/svg+xml previews and permits valid data:image/png upload previews", () => {
    const OriginalFileReader = window.FileReader
    let nextResult = "data:image/svg+xml,<svg onload=alert(1)>"
    window.FileReader = class MockFileReader {
      readAsDataURL() {
        this.result = nextResult
        this.onload?.({ target: { result: nextResult } })
        this.onloadend?.()
      }
      abort() {}
    }

    try {
      mocks.courseResponse = {
        id: 42,
        name: "Course 42",
        language: "ENGLISH",
        description: "Desc",
        thumbnailUrl: "",
      }
      const container = document.createElement("div")
      document.body.appendChild(container)
      root = createRoot(container)

      act(() => {
        root.render(<CreateCoursePage />)
      })

      const fileInput = container.querySelector('input[type="file"]')
      expect(fileInput).toBeTruthy()
      const file = new File(["fake"], "thumb.png", { type: "image/png" })
      Object.defineProperty(fileInput, "files", { value: [file], configurable: true })

      act(() => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }))
      })
      expect(container.querySelector('img[alt="Course Thumbnail"]')).toBeNull()
      expect(container.innerHTML).not.toContain("data:image/svg+xml")

      nextResult = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
      act(() => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }))
      })
      expect(
        container.querySelector('img[alt="Course Thumbnail"]')?.getAttribute("src"),
      ).toBe(nextResult)
    } finally {
      window.FileReader = OriginalFileReader
    }
  })
})
