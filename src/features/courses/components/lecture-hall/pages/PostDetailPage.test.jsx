// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import enCourses from "@/shared/i18n/locales/en/courses"
import jaCourses from "@/shared/i18n/locales/ja/courses"

const mocks = vi.hoisted(() => ({
  teacherClassSkipped: [],
  studentClassSkipped: [],
  teacherPostSkipped: [],
  studentPostSkipped: [],
  language: "vi",
  t: null,
  postError: false,
  refetchCalls: 0,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: mocks.language,
    t: mocks.t || { courses: viCourses },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (value) => String(value || "") }),
}))

vi.mock("react-redux", () => ({
  useSelector: () => ({ user: { avatarImageUrl: "", fullName: "Test User" } }),
}))

vi.mock("@/shared/components/ui/navigation/Breadcrumb", () => ({
  default: ({ items }) => (
    <nav>
      {items.map((item) => (
        <span key={item.label}>{item.label}</span>
      ))}
    </nav>
  ),
}))

vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => null,
}))

vi.mock("../components/bulletin-board/PostContent", () => ({
  default: ({ post }) => <div data-testid="post-content">{post.title}</div>,
}))

vi.mock("../components/bulletin-board/CommentList", () => ({
  default: () => null,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: (_arg, options) => {
    mocks.teacherClassSkipped.push(Boolean(options?.skip))
    return {
      data: options?.skip ? undefined : { id: 42, courseId: 5 },
      isLoading: false,
    }
  },
  useGetStudentClassDetailQuery: (_arg, options) => {
    mocks.studentClassSkipped.push(Boolean(options?.skip))
    return {
      data: options?.skip ? undefined : { id: 42, courseId: 5 },
      isLoading: false,
    }
  },
  useGetPostDetailQuery: (_arg, options) => {
    mocks.teacherPostSkipped.push(Boolean(options?.skip))
    return {
      data: options?.skip ? undefined : { id: 9, title: "Teacher post" },
      isLoading: false,
      isError: mocks.postError,
      refetch: () => {
        mocks.refetchCalls += 1
      },
    }
  },
  useGetStudentPostDetailQuery: (_arg, options) => {
    mocks.studentPostSkipped.push(Boolean(options?.skip))
    return {
      data: options?.skip ? undefined : { id: 9, title: "Student post" },
      isLoading: false,
      isError: mocks.postError,
      refetch: () => {
        mocks.refetchCalls += 1
      },
    }
  },
  useCreateCommentInBulletinBoardMutation: () => [vi.fn(), { isLoading: false }],
  useCreateStudentCommentInBulletinBoardMutation: () => [vi.fn(), { isLoading: false }],
}))

import PostDetailPage from "./PostDetailPage"

describe("PostDetailPage route-aware class/post queries", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.teacherClassSkipped = []
    mocks.studentClassSkipped = []
    mocks.teacherPostSkipped = []
    mocks.studentPostSkipped = []
    mocks.language = "vi"
    mocks.t = null
    mocks.postError = false
    mocks.refetchCalls = 0
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderAt = (path) => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:id/bulletin-board/posts/:postId"
              element={<PostDetailPage />}
            />
            <Route
              path="/workspace/learning/class/:id/bulletin-board/posts/:postId"
              element={<PostDetailPage />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })
  }

  it("skips the student class/post queries on /workspace/courses/... and uses teacher queries", () => {
    renderAt("/workspace/courses/class/42/bulletin-board/posts/9")

    expect(mocks.studentClassSkipped.every(Boolean)).toBe(true)
    expect(mocks.studentPostSkipped.every(Boolean)).toBe(true)
    expect(mocks.teacherClassSkipped).toContain(false)
    expect(mocks.teacherPostSkipped).toContain(false)
    expect(container.textContent).toContain("Teacher post")
  })

  it("uses the English post-detail title and board breadcrumb", () => {
    mocks.language = "en"
    mocks.t = { courses: enCourses }
    renderAt("/workspace/learning/class/42/bulletin-board/posts/9")

    expect(container.textContent).toContain("Post details")
    expect(container.textContent).toContain("Bulletin Board")
    expect(container.textContent).toContain("Post Detail")
    expect(container.textContent).not.toContain("Chi tiết bài viết")
  })

  it("uses the Japanese post-detail title", () => {
    mocks.language = "ja"
    mocks.t = { courses: jaCourses }
    renderAt("/workspace/learning/class/42/bulletin-board/posts/9")

    expect(container.textContent).toContain("投稿の詳細")
    expect(container.textContent).not.toContain("Post details")
  })

  it("renders a localized error message with a retry action", () => {
    mocks.language = "en"
    mocks.t = { courses: enCourses }
    mocks.postError = true
    renderAt("/workspace/learning/class/42/bulletin-board/posts/9")

    expect(container.textContent).toContain(enCourses.lectureHall.postDetail.loadError)
    expect(container.textContent).toContain(enCourses.lectureHall.postDetail.retry)
    expect(container.textContent).not.toContain("Student post")
  })

  it("skips the teacher class/post queries on /workspace/learning/... and uses student queries", () => {
    renderAt("/workspace/learning/class/42/bulletin-board/posts/9")

    expect(mocks.teacherClassSkipped.every(Boolean)).toBe(true)
    expect(mocks.teacherPostSkipped.every(Boolean)).toBe(true)
    expect(mocks.studentClassSkipped).toContain(false)
    expect(mocks.studentPostSkipped).toContain(false)
    expect(container.textContent).toContain("Student post")
  })
})
