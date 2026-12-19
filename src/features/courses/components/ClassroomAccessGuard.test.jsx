// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  auth: { user: { accountId: 25, accountType: "Student" }, isAuthenticated: true },
  studentQuery: {
    currentData: undefined,
    originalArgs: undefined,
    isLoading: false,
    isFetching: false,
    isUninitialized: true,
    error: undefined,
    refetch: vi.fn(),
  },
  teacherQuery: {
    currentData: undefined,
    originalArgs: undefined,
    isLoading: false,
    isFetching: false,
    isUninitialized: true,
    error: undefined,
    refetch: vi.fn(),
  },
  loadStudent: vi.fn(),
  loadTeacher: vi.fn(),
  navigateTo: null,
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => mocks.auth,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useLazyGetStudentClassDetailQuery: () => [mocks.loadStudent, mocks.studentQuery],
  useLazyGetClassDetailQuery: () => [mocks.loadTeacher, mocks.teacherQuery],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { courses: { studentCourseDetail: {} } } }),
}))

vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}))

import ClassroomAccessGuard from "./ClassroomAccessGuard"

let childMountCount = 0
const PrivateChild = () => {
  React.useEffect(() => {
    childMountCount += 1
  }, [])
  return <div data-testid="private-child">Classroom Content</div>
}

const NavControls = () => {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      data-testid="switch-class-41"
      onClick={() => navigate("/workspace/learning/class/41")}
    >
      Switch
    </button>
  )
}

describe("BUG-01 ClassroomAccessGuard", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    childMountCount = 0
    mocks.navigateTo = null
    mocks.loadStudent.mockReset()
    mocks.loadTeacher.mockReset()
    mocks.auth = { user: { accountId: 25, accountType: "Student" }, isAuthenticated: true }
    mocks.studentQuery = {
      currentData: { id: 42, isEnrolled: true },
      originalArgs: "42",
      isLoading: false,
      isFetching: false,
      isUninitialized: false,
      error: undefined,
      refetch: vi.fn(),
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderRouter = (initialEntry = "/workspace/learning/class/42") => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={[initialEntry]}>
          <NavControls />
          <Routes>
            <Route element={<ClassroomAccessGuard />}>
              <Route path="/workspace/learning/class/:id" element={<PrivateChild />} />
            </Route>
            <Route path="/workspace/explore-courses/class/:id" element={<div data-testid="public-class">Public</div>} />
            <Route path="/workspace/explore-courses" element={<div data-testid="explore">Explore</div>} />
          </Routes>
        </MemoryRouter>,
      )
    })
  }

  it("keeps child mounted during background isFetching once class is verified", () => {
    renderRouter("/workspace/learning/class/42")
    expect(container.querySelector('[data-testid="private-child"]')).toBeTruthy()
    expect(childMountCount).toBe(1)

    // Background refetch on same class 42
    mocks.studentQuery = { ...mocks.studentQuery, isFetching: true }
    renderRouter("/workspace/learning/class/42")
    expect(container.querySelector('[data-testid="private-child"]')).toBeTruthy()
    expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull()
    expect(childMountCount).toBe(1)
  })

  it("unmounts class A immediately when switching to class B or losing enrollment", () => {
    renderRouter("/workspace/learning/class/42")
    expect(container.querySelector('[data-testid="private-child"]')).toBeTruthy()

    // Navigate to class 41 while query still holds 42
    act(() => {
      container.querySelector('[data-testid="switch-class-41"]').click()
    })
    expect(container.querySelector('[data-testid="private-child"]')).toBeNull()
    expect(container.querySelector('[data-testid="loading-spinner"]')).toBeTruthy()

    // Class 41 settles with isEnrolled: false -> redirect to public page
    mocks.studentQuery = {
      currentData: { id: 41, isEnrolled: false },
      originalArgs: "41",
      isLoading: false,
      isFetching: false,
      isUninitialized: false,
      error: undefined,
      refetch: vi.fn(),
    }
    renderRouter("/workspace/learning/class/42")
    expect(container.querySelector('[data-testid="private-child"]')).toBeNull()
    expect(container.querySelector('[data-testid="public-class"]')).toBeTruthy()
  })

  it("shows an unavailable message with a return action instead of silently redirecting on 404", () => {
    mocks.studentQuery = {
      currentData: undefined,
      originalArgs: "42",
      isLoading: false,
      isFetching: false,
      isUninitialized: false,
      error: { status: 404 },
      refetch: vi.fn(),
    }

    renderRouter("/workspace/learning/class/42")

    expect(container.textContent).toContain("This course is no longer available")
    expect(container.querySelector('[data-testid="private-child"]')).toBeNull()
    const exploreLink = container.querySelector('a[href="/workspace/explore-courses"]')
    expect(exploreLink).toBeTruthy()

    act(() => {
      exploreLink.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(container.querySelector('[data-testid="explore"]')).toBeTruthy()
  })

  it.each([
    ["FINISHED", /Lớp học đã kết thúc/],
    ["ARCHIVED", /Lớp đã lưu trữ/],
  ])(
    "shows a dedicated %s class notice for learners, even when enrolled",
    (status, pattern) => {
      for (const isEnrolled of [false, true]) {
        mocks.studentQuery = {
          currentData: { id: 42, isEnrolled, status },
          originalArgs: "42",
          isLoading: false,
          isFetching: false,
          isUninitialized: false,
          error: undefined,
          refetch: vi.fn(),
        }

        renderRouter("/workspace/learning/class/42")

        expect(container.textContent).toMatch(pattern)
        expect(container.textContent).toContain("Back to catalog")
        expect(container.querySelector('[data-testid="private-child"]')).toBeNull()

        if (status === "ARCHIVED") {
          const joinButton = [...container.querySelectorAll("button")].find(
            (button) => button.textContent === "Vào phòng",
          )
          expect(joinButton).toBeTruthy()
          expect(joinButton.disabled).toBe(true)
        }
      }
    },
  )
})
