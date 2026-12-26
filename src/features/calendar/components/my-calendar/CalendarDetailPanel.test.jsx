// @vitest-environment happy-dom
import React, { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn(() => ({ remove: vi.fn(), removeLayer: vi.fn(), invalidateSize: vi.fn(), zoomIn: vi.fn(), zoomOut: vi.fn() })),
    tileLayer: vi.fn(() => ({ on: vi.fn(), addTo: vi.fn() })),
    divIcon: vi.fn((opts) => opts),
    marker: vi.fn(() => ({ addTo: vi.fn(), bindPopup: vi.fn(), openPopup: vi.fn() })),
  },
}))

import CalendarDayListPanel from "./CalendarDayListPanel"
import CalendarDetailPanel from "./CalendarDetailPanel"
import { EVENT_TYPE_KEYS } from "../../data/calendarConstants"
import viCal from "../../../../shared/i18n/locales/vi/pages/calendar"
import enCal from "../../../../shared/i18n/locales/en/pages/calendar"

let container
let root

const renderNode = (node) => {
  act(() => {
    root.render(<MemoryRouter>{node}</MemoryRouter>)
  })
}

const makeActions = () => ({
  onEdit: vi.fn(),
  onContinueDraft: vi.fn(),
  onViewRegistrations: vi.fn(),
  onViewFull: vi.fn(),
  onShare: vi.fn(),
  onCancelRegistration: vi.fn(),
  onDeleteOrCancel: vi.fn(),
  onManageSession: vi.fn(),
})

const makeBookmarkController = (saved = false) => ({
  getIsSaved: vi.fn(() => saved),
  isBookmarkPending: vi.fn(() => false),
  toggleBookmark: vi.fn(),
})

const findBtnByText = (text) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent.trim() === text)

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

describe("CalendarDetailPanel & CalendarDayListPanel", () => {
  it("drills down from Month day-list via card or chevron and returns via Back button", () => {
    const sampleEvents = [
      {
        id: "my-event-10",
        eventId: 10,
        occurrenceId: 101,
        eventType: EVENT_TYPE_KEYS.MY_EVENT,
        title: "Coffee Chat",
        startTime: "2026-05-06T09:00:00Z",
        endTime: "2026-05-06T10:30:00Z",
        creatorName: "Lan",
        creatorIsTeacher: true,
      },
    ]

    const Harness = () => {
      const [selected, setSelected] = useState(null)
      return selected ? (
        <CalendarDetailPanel
          event={selected}
          showBack={true}
          onBack={() => setSelected(null)}
          onClose={vi.fn()}
          actions={makeActions()}
        />
      ) : (
        <CalendarDayListPanel
          dateStr="2026-05-06"
          events={sampleEvents}
          onClose={vi.fn()}
          onSelectEvent={setSelected}
        />
      )
    }

    renderNode(<Harness />)
    expect(container.textContent).toContain("Coffee Chat")

    const chevronBtn = container.querySelector('button[aria-label="Xem chi tiết Coffee Chat"]')
    act(() => chevronBtn.click())

    const backBtn = container.querySelector('button[aria-label="Quay lại"]')
    expect(backBtn).toBeTruthy()
    expect(container.textContent).toContain("Coffee Chat")

    act(() => backBtn.click())
    expect(container.querySelector('button[aria-label="Quay lại"]')).toBeNull()
    expect(container.querySelector('button[aria-label="Xem chi tiết Coffee Chat"]')).toBeTruthy()
  })

  it("opens directly without back arrow when showBack is false", () => {
    renderNode(
      <CalendarDetailPanel
        event={{
          id: "my-event-11",
          eventId: 11,
          eventType: EVENT_TYPE_KEYS.MY_EVENT,
          title: "Direct Pill Event",
          startTime: "2026-05-06T09:00:00Z",
        }}
        showBack={false}
        onClose={vi.fn()}
        actions={makeActions()}
      />,
    )

    expect(container.querySelector('button[aria-label="Quay lại"]')).toBeNull()
    expect(container.querySelector('button[aria-label="Đóng chi tiết"]')).toBeTruthy()
  })

  it("renders Organizer with teacher badge only when creatorIsTeacher === true and never renders Speaker", () => {
    const baseEvent = {
      id: "reg-12",
      eventId: 12,
      eventType: EVENT_TYPE_KEYS.REGISTERED_EVENT,
      title: "Language Exchange",
      startTime: "2026-05-06T09:00:00Z",
      creatorName: "Minh Nguyen",
    }

    renderNode(
      <CalendarDetailPanel
        event={{ ...baseEvent, creatorIsTeacher: true }}
        onClose={vi.fn()}
        t={{ workspaceOrganizerLabel: "Organizer", workspaceTeacherBadge: "Giảng viên" }}
      />,
    )
    expect(container.textContent).toContain("Organizer: Minh Nguyen")
    expect(container.textContent).toContain("• Giảng viên")
    expect(container.textContent).not.toContain("Speaker")

    renderNode(
      <CalendarDetailPanel
        event={{ ...baseEvent, creatorIsTeacher: false }}
        onClose={vi.fn()}
        t={{ workspaceOrganizerLabel: "Organizer", workspaceTeacherBadge: "Giảng viên" }}
      />,
    )
    expect(container.textContent).toContain("Organizer: Minh Nguyen")
    expect(container.textContent).not.toContain("Giảng viên")
    expect(container.textContent).not.toContain("Speaker")
  })

  it("renders contextual actions for owned published, owned draft, waitlisted, saved-only, and class session items", () => {
    const actions = makeActions()
    const bookmarks = makeBookmarkController(false)
    const base = { startTime: "2026-05-06T09:00:00Z" }
    const renderDetail = (ev, opts = {}) =>
      renderNode(
        <CalendarDetailPanel event={{ ...base, ...ev }} locale={opts.locale || "vi"} t={opts.t || viCal} onClose={vi.fn()} bookmarkController={opts.bookmarks ?? bookmarks} actions={actions} />,
      )

    const ownedEv = { id: "my-event-21", eventId: 21, occurrenceId: 210, eventType: EVENT_TYPE_KEYS.MY_EVENT, title: "Owned Published", ticketPrice: 50000, registeredCount: 4, maxParticipants: 10 }
    renderDetail(ownedEv)
    expect(findBtnByText("Chỉnh sửa")).toBeTruthy()
    expect(findBtnByText("Xem danh sách đăng ký")).toBeTruthy()
    expect(container.querySelector('button[aria-label="Chia sẻ"]')).toBeTruthy()
    expect(findBtnByText("Xóa sự kiện")).toBeTruthy()
    const viewFullBtn = findBtnByText("Xem đầy đủ")
    expect(viewFullBtn).toBeTruthy()
    act(() => viewFullBtn.click())
    expect(actions.onViewFull).toHaveBeenCalledWith(expect.objectContaining({ eventId: 21 }))

    // Owned draft shows both Continue editing and Delete draft
    renderDetail({ id: "my-event-22", eventId: 22, eventType: EVENT_TYPE_KEYS.MY_EVENT, isDraft: true, title: "Owned Draft" })
    expect(findBtnByText("Tiếp tục chỉnh sửa")).toBeTruthy()
    expect(findBtnByText("Xóa bản nháp")).toBeTruthy()
    expect(findBtnByText("Chỉnh sửa")).toBeUndefined()
    expect(findBtnByText("Xem danh sách đăng ký")).toBeUndefined()
    expect(container.querySelector('button[aria-label="Chia sẻ"]')).toBeNull()

    // Flattened recurring single occurrence shows "Hủy buổi"
    renderDetail({ id: "my-event-22b", eventId: 220, recurringEventId: 220, isRecurringGroup: false, occurrenceId: 2201, eventType: EVENT_TYPE_KEYS.MY_EVENT, title: "Owned Recurring" })
    expect(findBtnByText("Hủy buổi")).toBeTruthy()
    expect(findBtnByText("Xóa sự kiện")).toBeUndefined()

    // Waitlisted online event (with position & null position)
    renderDetail({ id: "wait-23", eventId: 23, occurrenceId: 230, eventType: EVENT_TYPE_KEYS.WAITLISTED_EVENT, waitlistPosition: 4, isOnline: true, meetingUrl: "https://meet.google.com/abc-defg-hij", title: "Waitlisted Online" })
    expect(container.textContent).toContain("Chờ #4")
    expect(container.textContent).not.toContain("{{position}}")
    expect(container.querySelector('a[href="https://meet.google.com/abc-defg-hij"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Chia sẻ"]')).toBeTruthy()
    expect(findBtnByText("Hủy đăng ký")).toBeTruthy()
    expect(container.querySelector('button[aria-label="Lưu sự kiện"]')).toBeTruthy()
    expect(findBtnByText("Xem đầy đủ")).toBeTruthy()

    renderDetail({ id: "wait-23b", eventId: 231, occurrenceId: 2301, eventType: EVENT_TYPE_KEYS.WAITLISTED_EVENT, waitlistPosition: null, title: "Waitlisted No Pos" })
    expect(container.textContent).toContain("Danh sách chờ")
    expect(container.textContent).not.toContain("{{position}}")

    // Saved-only event
    renderDetail({ id: "saved-24", eventId: 24, occurrenceId: 240, eventType: EVENT_TYPE_KEYS.SAVED_EVENT, isSaved: true, title: "Saved Only" }, { bookmarks: makeBookmarkController(true) })
    expect(container.querySelector('button[aria-label="Bỏ lưu sự kiện"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Chia sẻ"]')).toBeTruthy()
    expect(findBtnByText("Xem đầy đủ")).toBeTruthy()
    expect(findBtnByText("Chỉnh sửa")).toBeUndefined()
    expect(findBtnByText("Xóa sự kiện")).toBeUndefined()
    expect(findBtnByText("Hủy đăng ký")).toBeUndefined()

    // Class Session
    renderDetail({ id: "teaching-42", classId: 42, eventType: EVENT_TYPE_KEYS.TEACHING_SCHEDULE, title: "IELTS Speaking", subtitle: "Buổi 3/10" })
    const enterRoomLink = container.querySelector('a[href="/vi/meet/class-42"]')
    expect(enterRoomLink).toBeTruthy()
    expect(enterRoomLink.textContent).toContain("Vào phòng")
    expect(container.textContent).not.toContain("Giá vé")
    expect(container.textContent).not.toContain("Người đăng ký")
    expect(findBtnByText("Xóa sự kiện")).toBeUndefined()
  })

  it("rejects unsafe meeting URLs and renders valid HTTPS meeting link with rel=noopener noreferrer", () => {
    const unsafeUrls = [
      "javascript:alert(1)",
      "//evil.com/room",
      "https://evil.com\\path",
      "https://meet.google.com/abc\ndef",
    ]

    for (const badUrl of unsafeUrls) {
      renderNode(
        <CalendarDetailPanel
          event={{
            id: `reg-bad-${badUrl}`,
            eventId: 30,
            eventType: EVENT_TYPE_KEYS.REGISTERED_EVENT,
            isOnline: true,
            meetingUrl: badUrl,
            title: "Unsafe Online",
            startTime: "2026-05-06T09:00:00Z",
          }}
          onClose={vi.fn()}
          t={viCal}
        />,
      )
      expect(container.querySelectorAll("a")).toHaveLength(0)
      expect(container.textContent).toContain("Chưa có liên kết phòng họp")
    }

    renderNode(
      <CalendarDetailPanel
        event={{
          id: "reg-safe-url",
          eventId: 31,
          eventType: EVENT_TYPE_KEYS.REGISTERED_EVENT,
          isOnline: true,
          meetingUrl: "https://meet.google.com/xyz-1234-uvw",
          title: "Safe Online",
          startTime: "2026-05-06T09:00:00Z",
        }}
        onClose={vi.fn()}
      />,
    )
    const meetingLinks = [...container.querySelectorAll('a[href="https://meet.google.com/xyz-1234-uvw"]')]
    expect(meetingLinks.length).toBeGreaterThanOrEqual(1)
    meetingLinks.forEach((link) => {
      expect(link.getAttribute("rel")).toBe("noopener noreferrer")
    })
  })

  it("shows themed fallback when offline event thumbnail is missing or errors", () => {
    renderNode(
      <CalendarDetailPanel
        event={{
          id: "off-thumb",
          eventId: 40,
          eventType: EVENT_TYPE_KEYS.MY_EVENT,
          isOnline: false,
          location: "Hanoi",
          thumbnailUrl: "https://cdn.example.com/broken.png",
          title: "Offline Broken Thumb",
          startTime: "2026-05-06T09:00:00Z",
        }}
        onClose={vi.fn()}
      />,
    )
    const img = container.querySelector("img")
    expect(img).toBeTruthy()
    act(() => {
      img.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector(".bg-rose-100\\/80")).toBeTruthy()
  })

  it("renders relative thumbnails via getSafeMediaUrl and rejects unsafe thumbnail schemes", () => {
    const base = { eventId: 41, eventType: EVENT_TYPE_KEYS.MY_EVENT, title: "Thumb", startTime: "2026-05-06T09:00:00Z" }
    renderNode(<CalendarDetailPanel event={{ ...base, id: "rel-thumb", thumbnailUrl: "uploads/events/test.png" }} locale="vi" t={viCal} onClose={vi.fn()} />)
    const img = container.querySelector("img")
    expect(img).toBeTruthy()
    expect(img.getAttribute("src")).toMatch(/^https?:\/\/.*\/uploads\/events\/test\.png$/)

    renderNode(<CalendarDetailPanel event={{ ...base, id: "bad-thumb", thumbnailUrl: "javascript:alert(1)" }} locale="vi" t={viCal} onClose={vi.fn()} />)
    expect(container.querySelector("img")).toBeNull()
  })

  it("renders English locale cleanly with zero Vietnamese leaks across detail and day-list panels", () => {
    const actions = makeActions()
    const bookmarks = makeBookmarkController(false)
    const base = { startTime: "2026-05-06T09:00:00Z" }
    const viLeakPattern =
      /Quay lại|Đóng|Chỉnh sửa|Xóa|Hủy|Lưu sự kiện|Bỏ lưu|Người tổ chức|Giảng viên|Trực tuyến|Trực tiếp|Vào phòng|Tham gia|Giá vé|Người đăng ký|Chờ #|Danh sách chờ|Đã lưu|Bản nháp|Đã hủy|Tiếp tục|Xem đầy đủ|Xem danh sách|Xem chi tiết|Chưa có liên kết|\{\{position\}\}/i
    const renderEn = (ev, extra = {}) =>
      renderNode(<CalendarDetailPanel event={{ ...base, ...ev }} locale="en" t={enCal} onClose={vi.fn()} bookmarkController={extra.bookmarks ?? bookmarks} actions={actions} {...extra} />)

    renderEn({ id: "en-occ", eventId: 50, recurringEventId: 50, isRecurringGroup: false, occurrenceId: 501, isCancelled: true, eventType: EVENT_TYPE_KEYS.MY_EVENT, creatorName: "Alex", creatorIsTeacher: true, title: "EN Occ" }, { showBack: true, onBack: vi.fn() })
    expect(findBtnByText("Cancel occurrence")).toBeTruthy()
    expect(findBtnByText("Edit")).toBeTruthy()
    expect(findBtnByText("View registrations")).toBeTruthy()
    expect(findBtnByText("View full details")).toBeTruthy()
    expect(container.textContent).toContain("Cancelled")
    expect(container.textContent).toContain("Organizer: Alex")
    expect(container.textContent).toContain("Teacher")
    expect(container.innerHTML).not.toMatch(viLeakPattern)

    renderEn({ id: "en-draft", eventId: 51, eventType: EVENT_TYPE_KEYS.MY_EVENT, isDraft: true, title: "EN Draft" })
    expect(container.textContent).toContain("Draft")
    expect(findBtnByText("Continue editing")).toBeTruthy()
    expect(findBtnByText("Delete draft")).toBeTruthy()
    expect(container.innerHTML).not.toMatch(viLeakPattern)

    renderEn({ id: "en-wait-pos", eventId: 52, occurrenceId: 520, eventType: EVENT_TYPE_KEYS.WAITLISTED_EVENT, waitlistPosition: 4, isSaved: true, isOnline: true, meetingUrl: "https://meet.google.com/en-room", title: "EN Wait" }, { bookmarks: makeBookmarkController(true) })
    expect(container.textContent).toContain("Waitlist #4")
    expect(container.textContent).toContain("Saved")
    expect(findBtnByText("Cancel registration")).toBeTruthy()
    expect(container.textContent).toContain("Join online")
    expect(container.querySelector('button[aria-label="Remove bookmark"]')).toBeTruthy()
    expect(container.innerHTML).not.toMatch(viLeakPattern)

    renderEn({ id: "en-wait-nopos", eventId: 53, occurrenceId: 530, eventType: EVENT_TYPE_KEYS.WAITLISTED_EVENT, waitlistPosition: null, title: "EN Wait Null" })
    expect(container.textContent).toContain("Waitlisted")
    expect(container.innerHTML).not.toMatch(viLeakPattern)

    renderEn({ id: "en-class-42", classId: 42, eventType: EVENT_TYPE_KEYS.TEACHING_SCHEDULE, title: "EN Class" })
    const enMeetLink = container.querySelector('a[href="/en/meet/class-42"]')
    expect(enMeetLink).toBeTruthy()
    expect(enMeetLink.textContent).toContain("Enter room")
    const enViewClassLink = container.querySelector('a[href="/workspace/courses/class/42"]')
    expect(enViewClassLink).toBeTruthy()
    expect(enViewClassLink.textContent).toContain("View class")
    expect(findBtnByText("Manage session")).toBeTruthy()
    expect(container.innerHTML).not.toMatch(viLeakPattern)

    renderNode(
      <CalendarDayListPanel
        dateStr="2026-05-06"
        locale="en"
        t={enCal}
        onClose={vi.fn()}
        onSelectEvent={vi.fn()}
        events={[
          { id: "day-wait-4", eventId: 60, eventType: EVENT_TYPE_KEYS.WAITLISTED_EVENT, waitlistPosition: 4, isSaved: true, title: "Morning Talk", startTime: "2026-05-06T09:00:00Z" },
          { id: "day-wait-null", eventId: 61, eventType: EVENT_TYPE_KEYS.WAITLISTED_EVENT, waitlistPosition: null, title: "Evening Talk", startTime: "2026-05-06T18:00:00Z" },
        ]}
      />,
    )
    expect(container.textContent).toContain("Waitlist #4")
    expect(container.textContent).toContain("Waitlisted")
    expect(container.querySelector('button[aria-label="View details for Morning Talk"]')).toBeTruthy()
    expect(container.querySelector('[aria-label="Saved"]')).toBeTruthy()
    expect(container.innerHTML).not.toMatch(viLeakPattern)
  })

  it("renders 'Xem lớp học' for both teaching and student sessions, but limits 'Quản lý buổi học' strictly to teaching sessions and locks when start <= now", () => {
    const actions = makeActions()
    const futureStart = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
    const futureEnd = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString()

    // Future teaching session -> "Xem lớp học" + enabled "Quản lý buổi học"
    renderNode(
      <CalendarDetailPanel
        event={{
          id: "teaching-10-1",
          sessionId: 101,
          classId: 10,
          eventType: EVENT_TYPE_KEYS.TEACHING_SCHEDULE,
          title: "Future Teaching",
          startTime: futureStart,
          endTime: futureEnd,
          rawStartTime: futureStart,
          rawEndTime: futureEnd,
        }}
        locale="vi"
        t={viCal}
        timeZone="Asia/Ho_Chi_Minh"
        onClose={vi.fn()}
        actions={actions}
      />,
    )
    const teacherClassLink = container.querySelector('a[href="/workspace/courses/class/10"]')
    expect(teacherClassLink).toBeTruthy()
    expect(teacherClassLink.textContent).toContain("Xem lớp học")

    const manageBtn = findBtnByText("Quản lý buổi học")
    expect(manageBtn).toBeTruthy()
    expect(manageBtn.disabled).toBe(false)
    act(() => manageBtn.click())
    expect(actions.onManageSession).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 101, classId: 10 }),
    )

    // Future student session -> "Xem lớp học" (/workspace/learning/class/20), NEVER "Quản lý buổi học"
    renderNode(
      <CalendarDetailPanel
        event={{
          id: "student-20-1",
          sessionId: 201,
          classId: 20,
          eventType: EVENT_TYPE_KEYS.STUDENT_SCHEDULE,
          title: "Future Student",
          startTime: futureStart,
          endTime: futureEnd,
          rawStartTime: futureStart,
          rawEndTime: futureEnd,
        }}
        locale="vi"
        t={viCal}
        timeZone="Asia/Ho_Chi_Minh"
        onClose={vi.fn()}
        actions={actions}
      />,
    )
    const studentClassLink = container.querySelector('a[href="/workspace/learning/class/20"]')
    expect(studentClassLink).toBeTruthy()
    expect(studentClassLink.textContent).toContain("Xem lớp học")
    expect(findBtnByText("Quản lý buổi học")).toBeUndefined()

    // In-progress / past teaching session (start <= now) -> locked/disabled
    const startedAt = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    renderNode(
      <CalendarDetailPanel
        event={{
          id: "teaching-10-2",
          sessionId: 102,
          classId: 10,
          eventType: EVENT_TYPE_KEYS.TEACHING_SCHEDULE,
          title: "In Progress Teaching",
          startTime: startedAt,
          endTime: futureEnd,
          rawStartTime: startedAt,
          rawEndTime: futureEnd,
        }}
        locale="vi"
        t={viCal}
        timeZone="Asia/Ho_Chi_Minh"
        onClose={vi.fn()}
        actions={actions}
      />,
    )
    const lockedManageBtn = findBtnByText("Quản lý buổi học")
    expect(lockedManageBtn).toBeTruthy()
    expect(lockedManageBtn.disabled).toBe(true)
    expect(lockedManageBtn.getAttribute("aria-disabled")).toBe("true")
    expect(container.textContent).toContain("không thể chỉnh sửa")
  })
})
