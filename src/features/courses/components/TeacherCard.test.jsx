// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import { afterEach, describe, expect, it } from "vitest"
import TeacherCard from "./TeacherCard"

const teacher = {
  id: 1,
  name: "Teacher One",
  avatarUrl: "",
  rating: 4.8,
  reviewCount: 12,
  totalStudents: 40,
  activeClassCount: 2,
}

const t = {
  teacherReviews: "{{count}} đánh giá",
  teacherNoReviews: "Chưa có đánh giá",
  teacherStudents: "{{count}} học viên",
  teacherOpenClasses: "{{count}} lớp đang mở",
  viewProfile: "Xem trang cá nhân",
  verifiedTeacher: "Đã xác minh",
}

const enT = {
  teacherReviewSingular: "{{count}} review",
  teacherReviews: "{{count}} reviews",
  teacherNoReviews: "No reviews yet",
  teacherStudentSingular: "{{count}} student",
  teacherStudents: "{{count}} students",
  teacherOpenClassSingular: "{{count}} open class",
  teacherOpenClasses: "{{count}} open classes",
  teacherNoOpenClasses: "No open classes",
  teacherLanguageHeadline: "{{languages}} teacher",
  defaultTeacherHeadline: "Language Teacher",
  languages: { English: "English" },
  viewProfile: "View profile",
  verifiedTeacher: "Verified",
}

const enTeacher = (count) => ({
  id: 2,
  name: "Teacher Two",
  avatarUrl: "",
  headline: "Giảng viên Tiếng Anh",
  languages: ["ENGLISH"],
  rating: 4.9,
  reviewCount: count,
  totalStudents: count,
  activeClassCount: count,
})

const renderCard = (props = {}) => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <TeacherCard teacher={teacher} t={t} {...props} />
    </MemoryRouter>,
  )
  const container = document.createElement("div")
  container.innerHTML = html
  return container.firstElementChild
}

const LocationProbe = () => {
  const location = useLocation()
  return <span data-testid="location">{location.pathname}</span>
}

let mountedRoot = null

const mountTeacherCard = (initialPath, teacherData = teacher) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  mountedRoot = createRoot(container)
  act(() => {
    mountedRoot.render(
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route
            path="*"
            element={<TeacherCard teacher={teacherData} t={t} />}
          />
        </Routes>
        <LocationProbe />
      </MemoryRouter>,
    )
  })
  return container
}

afterEach(() => {
  if (mountedRoot) {
    act(() => mountedRoot.unmount())
    mountedRoot = null
  }
  document.body.innerHTML = ""
})

describe("TASK-187: workspace-aware teacher navigation", () => {
  it("preserves the /workspace prefix for teacher profiles", () => {
    const container = mountTeacherCard("/workspace/explore-courses")

    act(() => {
      container
        .querySelector(".group")
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(container.querySelector('[data-testid="location"]').textContent).toBe(
      "/workspace/explore/teachers/1",
    )
  })

  it("uses the public teacher path outside the workspace", () => {
    const container = mountTeacherCard("/explore-courses")

    act(() => {
      container
        .querySelector(".group")
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(container.querySelector('[data-testid="location"]').textContent).toBe(
      "/explore/teachers/1",
    )
  })
})

describe("ISS-47: TeacherCard layout", () => {
  it("opens the portrait preview separately from the profile link", () => {
    const avatarUrl = "https://example.com/teacher-portrait.jpg"
    const container = mountTeacherCard("/explore-courses", { ...teacher, avatarUrl })
    const profile = container.querySelector("a")
    const preview = container.querySelector('button[aria-label="Teacher One"]')

    expect(profile.querySelector("img.object-contain")?.getAttribute("src")).toBe(avatarUrl)
    expect(preview.closest("a")).toBeNull()
    act(() => preview.click())
    expect(document.body.querySelector('img[alt="Teacher One"]')?.getAttribute("src")).toBe(avatarUrl)
    expect(container.querySelector('[data-testid="location"]').textContent).toBe("/explore-courses")

    act(() => document.body.querySelector('button[title="Close"]').click())
    act(() => profile.click())
    expect(container.querySelector('[data-testid="location"]').textContent).toBe("/explore/teachers/1")
  })

  it("keeps the vertical grid layout by default", () => {
    const card = renderCard()

    expect(card.className).toContain("flex-col")
    expect(card.className).toContain("text-left")
    expect(card.className).not.toContain("md:flex-row")
    expect(card.textContent).toContain("Teacher One")
  })
})

describe("TeacherCard EN i18n", () => {
  it("localizes synthesized headlines and singular counts", () => {
    const card = renderCard({
      teacher: enTeacher(1),
      t: enT,
      language: "en",
    })

    expect(card.textContent).toContain("English teacher")
    expect(card.textContent).not.toContain("Giảng viên Tiếng Anh")
    expect(card.textContent).toContain("1 review")
    expect(card.textContent).toContain("1 student")
    expect(card.textContent).toContain("1 open class")
    expect(card.textContent).not.toContain("1 reviews")
    expect(card.textContent).not.toContain("1 students")
    expect(card.textContent).not.toContain("1 open classes")
  })

  it("keeps plural units for multiple counts", () => {
    const card = renderCard({
      teacher: enTeacher(2),
      t: enT,
      language: "en",
    })

    expect(card.textContent).toContain("2 reviews")
    expect(card.textContent).toContain("2 students")
    expect(card.textContent).toContain("2 open classes")
  })
})

it("shows missing metrics and verification accurately", () => {
  const card = renderCard({
    teacher: { id: 3, name: "Teacher Three", reviewCount: 0, isVerified: false },
    t: enT,
    language: "en",
    detailsNotUpdated: "Not yet available",
  })

  expect(card.textContent).toContain("No reviews yet")
  expect([...card.querySelectorAll("li")].map((row) => row.textContent)).toEqual([
    "Not yet available",
    "Not yet available",
  ])
  expect(card.querySelector('[title="Verified"]')).toBeNull()

  const verified = renderCard({
    teacher: { id: 3, name: "Teacher Three", isVerified: true },
    t: enT,
  })
  expect(verified.querySelector('[title="Verified"]')).toBeNull()
  expect(verified.textContent).not.toContain("Verified")
})
