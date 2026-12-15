// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import CatalogClassCard from "./CatalogClassCard"
import PublicClassEnrollmentRow from "./public-class/PublicClassEnrollmentRow"
import CourseDetailClassCard from "../pages/StudentCourseDetailPageElement/CourseDetailClassCard"
import { defaultCourseThumbnail } from "../utils/courseUtils"

import viCourses from "@/shared/i18n/locales/vi/courses"
import enCourses from "@/shared/i18n/locales/en/courses"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  language: "vi",
  t: { courses: { student: {}, workspaceUi: {} } },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: mocks.t, language: mocks.language }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateMonth: () => "01/09",
    formatScheduleTime: () => "19:00",
    formatScheduleDays: (days, fallback) => days?.length ? "T2, T4" : fallback,
  }),
}))

let root = null

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("M3A CatalogClassCard safe media URL filtering & broken image fallbacks", () => {
  it("rejects unsafe javascript: and protocol-relative // URLs before rendering img src", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 1,
            name: "Safe Course Class",
            thumbnailUrl: "javascript:alert(1)",
            teacher: {
              name: "Minh Anh",
              avatarUrl: "//evil.example.com/avatar.png",
            },
          }}
        />,
      )
    })

    const imgs = Array.from(container.querySelectorAll("img"))
    expect(imgs.some((img) => (img.getAttribute("src") || "").includes("javascript:"))).toBe(false)
    expect(imgs.some((img) => (img.getAttribute("src") || "").includes("evil.example"))).toBe(false)
    expect(imgs[0]?.getAttribute("src")).toBe(defaultCourseThumbnail)
  })

  it("falls back to default thumbnail and teacher initials when image loading fails", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 2,
            name: "Broken Image Class",
            thumbnailUrl: "https://cdn.example.com/broken-cover.jpg",
            teacher: {
              name: "Lan Anh",
              avatarUrl: "https://cdn.example.com/broken-avatar.jpg",
            },
          }}
        />,
      )
    })

    const coverImg = container.querySelector('img[alt="Broken Image Class"]')
    const avatarImg = container.querySelector('img[src="https://cdn.example.com/broken-avatar.jpg"]')
    expect(coverImg).toBeTruthy()
    expect(avatarImg).toBeTruthy()

    act(() => {
      coverImg.dispatchEvent(new Event("error"))
      avatarImg.dispatchEvent(new Event("error"))
    })

    expect(container.querySelector('img[src="https://cdn.example.com/broken-avatar.jpg"]')).toBeNull()
    expect(container.textContent).toContain("L")
    const fallbackThumb = container.querySelector("img")
    expect(fallbackThumb?.getAttribute("src")).toBe(defaultCourseThumbnail)
  })

  it("uses singular '1 slot remaining' in en and localized share tooltip in vi", () => {    mocks.language = "en"
    mocks.t = { courses: enCourses }
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 3,
            name: "Singular Slot Class",
            remainingSlots: 1,
          }}
        />,
      )
    })
    expect(container.textContent).toContain("1 slot remaining")
    expect(container.textContent).not.toContain("1 slots remaining")

    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 4,
            name: "Plural Slot Class",
            remainingSlots: 2,
          }}
        />,
      )
    })
    expect(container.textContent).toContain("2 slots remaining")

    mocks.language = "vi"
    mocks.t = { courses: viCourses }
    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 5,
            name: "Vietnamese Share Class",
          }}
          onShare={vi.fn()}
        />,
      )
    })
    const shareBtn = container.querySelector('button[title="Sao chép liên kết"]')
    expect(shareBtn).toBeTruthy()
    expect(container.querySelector('button[title="Share"]')).toBeNull()
  })

  it("S4-BUG-06: derives the enrolled count from capacity and remainingSlots instead of showing 0", () => {
    mocks.language = "vi"
    mocks.t = { courses: viCourses }
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 6,
            name: "Public Class 9",
            capacity: 15,
            remainingSlots: 12,
            studentCount: 0,
          }}
        />,
      )
    })

    expect(container.textContent).toContain("3")
    expect(container.textContent).not.toContain("0 học viên")
  })

  it("S4-BUG-06: hides the count for a course with no open classes instead of showing 0", () => {
    mocks.language = "vi"
    mocks.t = { courses: viCourses }
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <CatalogClassCard
          cls={{
            id: 8,
            type: "Course",
            name: "Ongoing course",
            openClassCount: 0,
            studentCount: 0,
            remainingSlots: 0,
          }}
        />,
      )
    })

    expect(container.textContent).not.toContain("0 học viên")
    expect(container.textContent).toContain("Đã đóng đăng ký")
  })
})

describe("R5-BUG-01/R5-BUG-04: CourseDetailClassCard", () => {
  const renderStudentCard = (cls, isExpanded = false) => {
    mocks.language = "vi"
    mocks.t = { courses: viCourses }
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <CourseDetailClassCard
          cls={cls}
          isExpanded={isExpanded}
          c={viCourses}
          sc={viCourses.student}
          scd={viCourses.studentCourseDetail}
          ui={viCourses.workspaceUi}
          navigate={vi.fn()}
        />,
      )
    })
    return container
  }

  it("shows availability and schedule once when the class is expanded", () => {
    const container = renderStudentCard({
      id: 9,
      title: "Class 9",
      capacity: 15,
      remainingSlots: 12,
      studentCount: 0,
      tuitionFee: 1500000,
      rawSchedule: [{ dayOfWeek: "MONDAY", startTime: "09:00", endTime: "10:00" }],
    }, true)

    expect(container.textContent.match(/3 \/ 15 đã đăng ký/g)).toHaveLength(1)
    expect(container.textContent.match(/09:00/g)).toHaveLength(1)
    const details = container.querySelector("#class-details-9")
    expect(details.textContent).not.toContain("3 / 15 đã đăng ký")
    expect(details.textContent).not.toContain("09:00")
  })

  it("disables the enroll CTA and shows the started notice before checkout", () => {
    const container = renderStudentCard({
      id: 10,
      title: "Started Class",
      status: "OPEN",
      capacity: 10,
      remainingSlots: 5,
      firstSessionStartUtc: "2026-01-10T10:00:00.000Z",
      tuitionFee: 1500000,
    })

    const notice = container.querySelector('[role="status"]')
    expect(notice?.textContent).toMatch(/started|bắt đầu/i)

    const registerButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.includes("Đã đóng đăng ký"),
    )
    expect(registerButton).toBeTruthy()
    expect(registerButton.disabled).toBe(true)
  })

  it("keeps the class workspace entry for already-enrolled students", () => {
    const container = renderStudentCard({
      id: 11,
      title: "Finished but enrolled",
      isEnrolled: true,
      status: "FINISHED",
      firstSessionStartUtc: "2026-01-10T10:00:00.000Z",
      capacity: 10,
      remainingSlots: 5,
    })

    expect(container.querySelector('[role="status"]')).toBeNull()
    const enterButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.includes("Vào học"),
    )
    expect(enterButton).toBeTruthy()
    expect(enterButton.disabled).toBe(false)
  })

  it("disables the public-class checkout and shows the started notice", () => {
    mocks.language = "vi"
    mocks.t = { courses: viCourses }
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <PublicClassEnrollmentRow
          classData={{
            id: 99,
            status: "OPEN",
            capacity: 10,
            remainingSlots: 5,
            firstSessionStartUtc: "2026-01-10T10:00:00.000Z",
            tuitionFee: 1000000,
          }}
          isEnrolled={false}
          onEnroll={vi.fn()}
        />,
      )
    })

    const notice = container.querySelector('[role="status"]')
    expect(notice?.textContent).toMatch(/started|bắt đầu/i)

    const checkoutButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.includes("Đã đóng đăng ký"),
    )
    expect(checkoutButton).toBeTruthy()
    expect(checkoutButton.disabled).toBe(true)
  })
})


describe("Wave 2 S2/S8: class status pill, enrollment tone and keyboard access", () => {
  const renderCard = (cls, props = {}) => {
    mocks.language = "vi"
    mocks.t = { courses: viCourses }
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<CatalogClassCard cls={cls} {...props} />)
    })
    return container
  }

  it("renders ARCHIVED as a neutral pill and never as emerald 'Còn chỗ'", () => {
    const container = renderCard({
      id: 12,
      name: "Archived Class",
      status: "ARCHIVED",
      capacity: 10,
      remainingSlots: 5,
    })

    const pill = [...container.querySelectorAll("span")].find(
      (node) => node.textContent === viCourses.archivedStatus,
    )
    expect(pill).toBeTruthy()
    expect(pill.className).not.toContain("emerald")
    expect(pill.className).toContain("gray")

    expect(container.textContent).toContain(viCourses.studentCourseDetail.enrollmentClosed)
    expect(container.textContent).not.toContain("Còn 5 chỗ")

    const slots = [...container.querySelectorAll("span")].find(
      (node) => node.textContent === viCourses.studentCourseDetail.enrollmentClosed,
    )
    expect(slots.className).not.toContain("emerald")
    expect(slots.className).toContain("text-secondary")
  })

  it("maps FINISHED to a real label instead of 'Không xác định'", () => {
    const container = renderCard({
      id: 13,
      name: "Finished Class",
      status: "FINISHED",
      remainingSlots: 3,
    })

    expect(container.textContent).toContain("Đã kết thúc")
    expect(container.textContent).not.toContain(viCourses.statusUnknown)
  })

  it("uses a neutral label for a full class", () => {
    const container = renderCard({
      id: 14,
      name: "Full Class",
      status: "OPEN",
      remainingSlots: 0,
    })

    const fullLabel = [...container.querySelectorAll("span")].find(
      (node) => node.textContent === viCourses.studentCourseDetail.classFull,
    )
    expect(fullLabel?.className).toContain("text-secondary")
  })

  it.each([[4, 8], [12, 0]])("shows enrolled seats out of capacity with %i seats remaining", (remainingSlots, enrolled) => {
    const container = renderCard({
      id: 18,
      name: "Open Class",
      status: "OPEN",
      remainingSlots,
      capacity: 12,
      totalSessions: 6,
    })
    const seatMetric = container.querySelector(".lucide-users")?.parentElement
    expect(seatMetric?.textContent).toBe(`${enrolled} / 12 đã đăng ký`)
    const details = container.querySelector(".lucide-clock")?.parentElement.parentElement
    expect(details?.classList.contains("flex-col")).toBe(true)
    expect(details?.children).toHaveLength(4)

    const statusLabels = [...container.querySelectorAll("span")].filter(
      (node) => node.textContent === viCourses.openEnrollmentStatus,
    )
    expect(statusLabels).toHaveLength(1)
    expect(statusLabels[0].parentElement.textContent).toContain(viCourses.tuition)
  })

  it("keeps all four detail rows when class data is missing", () => {
    const container = renderCard({ id: 19, name: "Incomplete Class" })
    const details = container.querySelector(".lucide-clock")?.parentElement.parentElement
    expect(Array.from(details.children, (row) => row.textContent)).toEqual([
      viCourses.scheduleNotSet,
      viCourses.detailsNotUpdated,
      viCourses.detailsNotUpdated,
      viCourses.detailsNotUpdated,
    ])
  })

  it("exposes the share control with an accessible label and touch-sized target", () => {
    const container = renderCard(
      { id: 15, name: "Shareable", status: "OPEN", remainingSlots: 4 },
      { onShare: vi.fn() },
    )

    const share = container.querySelector('button[aria-label="Sao chép liên kết"]')
    expect(share).toBeTruthy()
    expect(share.className).toContain("h-12")
    expect(share.className).toContain("w-12")
    expect(share.querySelector(".lucide-link-2")).toBeTruthy()
  })

  it("is keyboard-operable (role, tabindex, Enter)", () => {
    const onClick = vi.fn()
    const container = renderCard(
      { id: 16, name: "Keyboard Class", status: "OPEN", remainingSlots: 4 },
      { onClick },
    )

    const card = container.querySelector('[role="button"][tabindex="0"]')
    expect(card).toBeTruthy()

    act(() => {
      card.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      )
    })
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
