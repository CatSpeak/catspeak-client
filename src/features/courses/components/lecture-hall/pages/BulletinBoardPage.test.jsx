// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import enCourses from "@/shared/i18n/locales/en/courses"
import jaCourses from "@/shared/i18n/locales/ja/courses"
import zhCourses from "@/shared/i18n/locales/zh/courses"
import BulletinBoardTable from "../components/ui/BulletinBoardTable"

const mocks = vi.hoisted(() => ({
  language: "vi",
  coursesDict: null,
  role: { isStudent: true, isRoleResolved: true },
  teacherBoardSkipped: [],
  studentBoardSkipped: [],
  teacherPostsSkipped: [],
  studentPostsSkipped: [],
  postsError: false,
  boardDetail: { id: 8, title: "Thông báo tuần 1" },
  posts: [
    {
      id: 101,
      title: "Lịch kiểm tra giữa kỳ",
      accountName: "Cô Lan",
      createdAt: "2026-06-01T10:00:00Z",
      replyCount: 2,
      isPinned: true,
      isVisibleToStudents: true,
      allowReply: true,
    },
  ],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mocks.language, t: { courses: mocks.coursesDict || viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: () => "01/06/2026" }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => mocks.role,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetBulletinBoardDetailQuery: (_arg, opts) => {
    mocks.teacherBoardSkipped.push(Boolean(opts?.skip))
    return { data: opts?.skip ? undefined : mocks.boardDetail, isLoading: false }
  },
  useGetStudentBulletinBoardDetailQuery: (_arg, opts) => {
    mocks.studentBoardSkipped.push(Boolean(opts?.skip))
    return { data: opts?.skip ? undefined : mocks.boardDetail, isLoading: false }
  },
  useGetClassDetailQuery: (_arg, opts) => ({
    data: opts?.skip ? undefined : { id: 42, courseId: 5 },
  }),
  useGetStudentClassDetailQuery: (_arg, opts) => ({
    data: opts?.skip ? undefined : { id: 42, courseId: 5 },
  }),
  useGetListPostsInBulletinBoardQuery: (_arg, opts) => {
    mocks.teacherPostsSkipped.push(Boolean(opts?.skip))
    return {
      data: opts?.skip ? undefined : { data: mocks.posts },
      isLoading: false,
      isError: mocks.postsError,
      refetch: vi.fn(),
    }
  },
  useGetStudentListPostsInBulletinBoardQuery: (_arg, opts) => {
    mocks.studentPostsSkipped.push(Boolean(opts?.skip))
    return {
      data: opts?.skip ? undefined : { data: mocks.posts },
      isLoading: false,
      isError: mocks.postsError,
      refetch: vi.fn(),
    }
  },
  useUpdatePostInBulletinBoardMutation: () => [vi.fn(), { isLoading: false }],
  useDeletePostInBulletinBoardMutation: () => [vi.fn(), { isLoading: false }],
}))

import BulletinBoardPage from "./BulletinBoardPage"

describe("BUG-13 BulletinBoardPage", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.language = "vi"
    mocks.coursesDict = viCourses
    mocks.role = { isStudent: true, isRoleResolved: true }
    mocks.teacherBoardSkipped = []
    mocks.studentBoardSkipped = []
    mocks.teacherPostsSkipped = []
    mocks.studentPostsSkipped = []
    mocks.postsError = false
    mocks.posts = [
      {
        id: 101,
        title: "Lịch kiểm tra giữa kỳ",
        accountName: "Cô Lan",
        createdAt: "2026-06-01T10:00:00Z",
        replyCount: 2,
        isPinned: true,
        isVisibleToStudents: true,
        allowReply: true,
      },
    ]
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("uses student bulletin-board & posts queries, renders boardDetail.title, and hides teacher actions for students", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/42/bulletin-board/8"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id/bulletin-board/:boardId"
              element={<BulletinBoardPage />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(mocks.teacherBoardSkipped.every(Boolean)).toBe(true)
    expect(mocks.teacherPostsSkipped.every(Boolean)).toBe(true)
    expect(mocks.studentBoardSkipped.some((s) => !s)).toBe(true)
    expect(mocks.studentPostsSkipped.some((s) => !s)).toBe(true)

    expect(container.querySelector("h1").textContent).toBe("Thông báo tuần 1")
    expect(container.textContent).toContain("Lịch kiểm tra giữa kỳ")
    expect(container.textContent).not.toContain("Thêm bài viết")
    expect(container.textContent).not.toContain("Hành động")
  })

  it("renders a mobile card list instead of the 790px-wide table on small screens", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/42/bulletin-board/8"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id/bulletin-board/:boardId"
              element={<BulletinBoardPage />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const mobileCard = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Lịch kiểm tra giữa kỳ"),
    )
    expect(mobileCard).toBeTruthy()
    expect(mobileCard.parentElement.className).toContain("md:hidden")

    const desktopTable = container.querySelector("table")
    expect(desktopTable.closest(".hidden")).toBeTruthy()
  })

  it("shows a retry state and never the empty copy when the posts API fails", () => {
    mocks.postsError = true
    mocks.posts = []

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/42/bulletin-board/8"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id/bulletin-board/:boardId"
              element={<BulletinBoardPage />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("Không thể tải bảng tin")
    expect(container.textContent).toContain("Thử lại")
    expect(container.textContent).not.toContain(
      viCourses.lectureHall.bulletinBoard.noPosts,
    )
  })

  it("uses teacher queries and shows teacher actions when teacher accesses /workspace/courses/...", () => {
    mocks.role = { isStudent: false, isRoleResolved: true }
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/42/bulletin-board/8"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:id/bulletin-board/:boardId"
              element={<BulletinBoardPage />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(mocks.studentBoardSkipped.every(Boolean)).toBe(true)
    expect(mocks.studentPostsSkipped.every(Boolean)).toBe(true)
    expect(mocks.teacherBoardSkipped.some((s) => !s)).toBe(true)
    expect(mocks.teacherPostsSkipped.some((s) => !s)).toBe(true)
    expect(container.textContent).toContain("Thêm bài viết")
    expect(container.textContent).toContain("Hành động")
  })

  it("localizes BulletinBoardTable across all 4 locales without hardcoded Vietnamese or mock timestamps", () => {
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    const locales = {
      vi: viCourses,
      en: enCourses,
      ja: jaCourses,
      zh: zhCourses,
    }
    for (const [lang, dict] of Object.entries(locales)) {
      act(() => {
        root.render(
          <BulletinBoardTable
            posts={[
              {
                id: 1,
                title: "Welcome Post",
                author: "",
                date: "02/06/2026",
                time: "09:15",
                updatedAt: fiveMinsAgo,
                replies: 3,
                isPinned: true,
                status: dict.lectureHall.bulletinBoard.visibility.visible,
              },
            ]}
            dict={dict.lectureHall}
            language={lang}
            isStudent={false}
            onRowClick={vi.fn()}
            onAction={vi.fn()}
          />,
        )
      })

      expect(container.textContent).toContain(dict.lectureHall.bulletinBoard.titleHeader)
      expect(container.textContent).toContain(dict.lectureHall.bulletinBoard.creator)
      expect(container.textContent).toContain(dict.lectureHall.bulletinBoard.createdAt)
      expect(container.textContent).toContain(dict.lectureHall.bulletinBoard.replies)
      expect(container.textContent).toContain(dict.lectureHall.bulletinBoard.actionsHeader)
      expect(container.textContent).toContain(dict.lectureHall.bulletinBoard.userFallback)
      expect(container.textContent).toContain("09:15")
      expect(container.textContent).not.toContain("31/08/2026")
      expect(container.textContent).not.toContain("10:30")
      expect(container.textContent).not.toContain("Last update: 3 min ago")
      if (lang !== "vi") {
        expect(container.textContent).not.toContain("Tiêu đề bài viết")
        expect(container.textContent).not.toContain("Ghim")
      }
      expect(container.innerHTML).toContain("min-w-[790px]")
    }
  })
})
