// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  pending: null,
  isAuthenticated: true,
  currentUser: { id: 1, fullName: "Nguyễn Minh Anh" },
  token: null,
  lastQueryOptions: null,
  location: { pathname: "/workspace" },
  locationListeners: new Set(),
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) => {
    if (selector === "currentAccount") return mocks.currentUser
    if (selector === "currentToken") return mocks.token
    return mocks.isAuthenticated
  },
}))

vi.mock("@/store/slices/authSlice", () => ({
  selectIsAuthenticated: "isAuthenticated",
  selectCurrentUser: "currentAccount",
  selectCurrentToken: "currentToken",
  decodeJwtPayload: (token) => {
    if (!token || typeof token !== "string") return null
    try {
      const part = token.split(".")[1]
      return part ? JSON.parse(atob(part)) : null
    } catch {
      return null
    }
  },
}))

vi.mock("@/store/api/reviewApi", () => ({
  useGetPendingReviewQuery: (_arg, options) => {
    mocks.lastQueryOptions = options
    return { data: options?.skip ? undefined : mocks.pending }
  },
  useCreateTeacherReviewMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => mocks.navigate,
  getLocation: () => mocks.location,
  subscribeToLocation: (listener) => {
    mocks.locationListeners.add(listener)
    return () => mocks.locationListeners.delete(listener)
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { profile: { review: {} } } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (value) => value }),
}))

vi.mock("react-confetti", () => ({ default: () => null }))

vi.mock("framer-motion", async () => {
  const React = await import("react")
  const motionOnlyProps = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "variants",
  ])
  return {
    AnimatePresence: ({ children }) => children,
    motion: new Proxy(
      {},
      {
        get: () =>
          React.forwardRef(({ children, ...rest }, ref) => {
            const domProps = Object.fromEntries(
              Object.entries(rest).filter(
                ([key]) => !motionOnlyProps.has(key),
              ),
            )
            return React.createElement("div", { ref, ...domProps }, children)
          }),
      },
    ),
  }
})

import CompletionReviewPrompt from "./CompletionReviewPrompt"

const findButton = (text) =>
  Array.from(document.querySelectorAll("button")).find((button) =>
    button.textContent?.includes(text),
  )

describe("CompletionReviewPrompt", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.navigate.mockReset()
    mocks.isAuthenticated = true
    mocks.currentUser = { id: 1, fullName: "Nguyễn Minh Anh" }
    mocks.token = null
    mocks.lastQueryOptions = null
    mocks.location = { pathname: "/workspace" }
    mocks.locationListeners.clear()
    mocks.pending = {
      classId: 2,
      courseName: "IELTS Academic",
      teacherName: "Cô Linh Phương",
      completedAtUtc: "2026-03-01T00:00:00Z",
      hasClassReview: false,
      hasTeacherReview: false,
    }
    window.localStorage.clear()
    window.sessionStorage.clear()
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  // Regression: CompletionReviewPrompt is rendered by <AuthenticatedBackgroundFeatures />
  // OUTSIDE <AppRouter />, so neither it nor TeacherEvaluationModal may call
  // useNavigate(). This tree intentionally has no <Router> and no router mock.
  it("renders without a Router provider", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    const text = document.body.textContent
    expect(text).toContain("Chúc mừng Nguyễn Minh Anh đã hoàn thành khóa học!")
    expect(text).toContain("Thông tin khóa học")
    expect(text).toContain("IELTS Academic")
    expect(text).toContain("Cô Linh Phương")
    expect(findButton("Đánh giá lớp học")).toBeTruthy()
    expect(findButton("Đánh giá giảng viên")).toBeTruthy()
    expect(document.querySelector('img[aria-hidden="true"]')).toBeTruthy()
    expect(mocks.lastQueryOptions?.refetchOnFocus).toBe(true)
    expect(mocks.lastQueryOptions?.refetchOnReconnect).toBe(true)
  })

  it("W1-13: centers the mascot, keeps one primary CTA and pins actions outside the scroll area", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    const mascot = document.querySelector('img[aria-hidden="true"]')
    expect(mascot.className).toContain("mx-auto")
    expect(mascot.className).toContain("block")

    const isPrimaryCta = (button) =>
      Boolean(button?.querySelector("div")?.className.includes("bg-cath-red-700"))

    const classReviewBtn = findButton("Đánh giá lớp học")
    const teacherReviewBtn = findButton("Đánh giá giảng viên")
    const shareBtn = findButton("Chia sẻ")
    expect(classReviewBtn).toBeTruthy()
    expect(teacherReviewBtn).toBeTruthy()
    expect(shareBtn).toBeTruthy()

    const primaryButtons = Array.from(document.querySelectorAll("button")).filter(isPrimaryCta)
    expect(primaryButtons).toHaveLength(1)
    expect(primaryButtons[0].textContent).toContain("Đánh giá lớp học")
    expect(isPrimaryCta(shareBtn)).toBe(false)

    expect(classReviewBtn.closest('[class*="overflow-y-auto"]')).toBeNull()
    const scrollArea = document.querySelector('[class*="overflow-y-auto"]')
    expect(scrollArea).toBeTruthy()
    expect(scrollArea.className).toContain("flex-1")
  })

  it("W1-13: keeps exactly one primary CTA when the class review is already done", () => {
    mocks.pending = { ...mocks.pending, hasClassReview: true }

    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    const isPrimaryCta = (button) =>
      Boolean(button?.querySelector("div")?.className.includes("bg-cath-red-700"))

    const primaryButtons = Array.from(document.querySelectorAll("button")).filter(isPrimaryCta)
    expect(primaryButtons).toHaveLength(1)
    expect(primaryButtons[0].textContent).toContain("Đánh giá giảng viên")
  })

  it("opens the teacher evaluation modal without a Router provider", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    act(() => findButton("Đánh giá giảng viên").click())

    const text = document.body.textContent
    expect(text).toContain("Đánh giá giảng viên Cô Linh Phương")
    expect(findButton("Gửi đánh giá")).toBeTruthy()
  })

  it("navigates to the class review through the navigate ref", () => {
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    act(() => findButton("Đánh giá lớp học").click())

    expect(mocks.navigate).toHaveBeenCalledWith(
      "/workspace/learning/class/2/review",
    )
  })

  it("BUG-11: resolves userId from JWT when currentUser lacks id and clears legacy localStorage key", () => {
    window.localStorage.setItem("catspeak_dismissed_reviews_user", JSON.stringify({ 2: 12345 }))
    mocks.currentUser = null
    const payload = btoa(JSON.stringify({ sub: "99" }))
    mocks.token = `header.${payload}.sig`

    act(() => {
      root.render(<CompletionReviewPrompt />)
    })

    expect(window.localStorage.getItem("catspeak_dismissed_reviews_user")).toBeNull()
    expect(mocks.lastQueryOptions?.skip).toBe(false)
    expect(document.body.textContent).toContain("IELTS Academic")

    // Dismissing stores in sessionStorage scoped to user 99, never localStorage
    act(() => findButton("Để sau").click())
    expect(window.sessionStorage.getItem("catspeak_dismissed_reviews_99")).toContain('"2":"false:false"')
  })

  it("BUG-11: skips query when accountType is Teacher and re-opens when user or review progress changes", () => {
    mocks.currentUser = { id: 1, accountType: "Teacher" }
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(mocks.lastQueryOptions?.skip).toBe(true)
    expect(document.body.textContent).not.toContain("IELTS Academic")

    // Switch back to Student
    mocks.currentUser = { id: 1, accountType: "Student" }
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(mocks.lastQueryOptions?.skip).toBe(false)
    expect(document.body.textContent).toContain("IELTS Academic")

    // Dismiss, then update hasClassReview -> should re-open for remaining teacher review
    act(() => findButton("Để sau").click())
    expect(document.body.textContent).not.toContain("IELTS Academic")

    mocks.pending = { ...mocks.pending, hasClassReview: true }
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(document.body.textContent).toContain("IELTS Academic")
  })

  it("BUG-11: skips query before currentUser hydrates when JWT carries a Teacher role claim", () => {
    const teacherPayloads = [
      { sub: "55", accountType: "Teacher" },
      { sub: "56", role: "Teacher" },
      {
        sub: "57",
        "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": "Teacher",
      },
    ]

    for (const claims of teacherPayloads) {
      mocks.currentUser = null
      mocks.token = `header.${btoa(JSON.stringify(claims))}.sig`
      act(() => {
        root.render(<CompletionReviewPrompt />)
      })
      expect(mocks.lastQueryOptions?.skip).toBe(true)
      expect(document.body.textContent).not.toContain("IELTS Academic")
    }
  })

  it("suppresses the prompt on review routes so it never overlaps the review page", () => {
    for (const path of [
      "/workspace/learning/class/1/review",
      "/workspace/learning/class/1/review-teacher",
      "/review",
      "/review-teacher",
    ]) {
      act(() => {
        root.render(
          <MemoryRouter initialEntries={[path]}>
            <CompletionReviewPrompt />
          </MemoryRouter>,
        )
      })

      expect(document.body.textContent).not.toContain("IELTS Academic")
    }
  })

  it("still shows the prompt on a normal (non-review) route", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/1"]}>
          <CompletionReviewPrompt />
        </MemoryRouter>,
      )
    })

    expect(document.body.textContent).toContain("IELTS Academic")
  })

  it("S4-BUG-05: suppresses the queued next prompt while the success screen stays on a review route", () => {
    mocks.location = { pathname: "/workspace/learning/class/1/review" }

    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(document.body.textContent).not.toContain("IELTS Academic")

    // The success modal closes to the profile, which is no longer a review
    // route, so the queued class-2 prompt becomes eligible only then.
    act(() => {
      mocks.location = { pathname: "/workspace/profile" }
      mocks.locationListeners.forEach((listener) => listener(mocks.location))
    })
    expect(document.body.textContent).toContain("IELTS Academic")
  })


  it("C9-ROOM-04: defers the prompt while the learner is inside a live call", () => {
    mocks.location = { pathname: "/en/meet/class-2" }

    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(document.body.textContent).not.toContain("IELTS Academic")

    // Leaving the room re-queues the prompt on the next route.
    act(() => {
      mocks.location = { pathname: "/workspace/learning" }
      mocks.locationListeners.forEach((listener) => listener(mocks.location))
    })
    expect(document.body.textContent).toContain("IELTS Academic")
  })

  it("sanitizes thumbnailUrl and swaps broken thumbnail image to initial-letter box on error", () => {
    mocks.pending = {
      ...mocks.pending,
      courseThumbnailUrl: "javascript:alert(1)",
    }
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(document.querySelector('img[alt="IELTS Academic"]')).toBeNull()
    expect(document.querySelector('div[class*="bg-[#5C6AC4]"]')?.textContent).toBe("I")

    mocks.pending = {
      ...mocks.pending,
      courseThumbnailUrl: "https://cdn.example.com/course.png",
    }
    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    const thumbImg = document.querySelector('img[alt="IELTS Academic"]')
    expect(thumbImg).toBeTruthy()
    expect(thumbImg.getAttribute("src")).toBe("https://cdn.example.com/course.png")

    act(() => {
      thumbImg.dispatchEvent(new Event("error"))
    })
    expect(document.querySelector('img[alt="IELTS Academic"]')).toBeNull()
    expect(document.querySelector('div[class*="bg-[#5C6AC4]"]')?.textContent).toBe("I")
  })

  it("C9-ROOM-04: defers the prompt while the learner is inside a live call", () => {
    mocks.location = { pathname: "/en/meet/class-2" }

    act(() => {
      root.render(<CompletionReviewPrompt />)
    })
    expect(document.body.textContent).not.toContain("IELTS Academic")

    // Leaving the room re-queues the prompt on the next route.
    act(() => {
      mocks.location = { pathname: "/workspace/learning" }
      mocks.locationListeners.forEach((listener) => listener(mocks.location))
    })
    expect(document.body.textContent).toContain("IELTS Academic")
  })
})
