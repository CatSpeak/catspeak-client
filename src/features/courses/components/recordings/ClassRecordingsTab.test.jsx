// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viRecordings from "@/shared/i18n/locales/vi/recordings"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  publishedData: [],
  roomRecordingsData: [],
  roomQueryArgs: [],
  saveCalls: [],
  deletePublishedCalls: [],
  deleteUnpostedCalls: [],
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  playerProps: null,
  saveError: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: { recordings: viRecordings },
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    success: (...args) => mocks.toastSuccess(...args),
    error: (...args) => mocks.toastError(...args),
  },
}))

vi.mock("@/store/api/social/teacherRecordingApi", () => ({
  useGetClassRecordingsQuery: () => ({
    data: mocks.publishedData,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSaveClassRecordingMutation: () => [
    (arg) => {
      mocks.saveCalls.push(arg)
      return {
        unwrap: () =>
          mocks.saveError
            ? Promise.reject(mocks.saveError)
            : Promise.resolve({ id: 999 }),
      }
    },
    { isLoading: false },
  ],
  useDeleteClassRecordingMutation: () => [
    (arg) => {
      mocks.deletePublishedCalls.push(arg)
      return { unwrap: () => Promise.resolve({}) }
    },
    { isLoading: false },
  ],
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetClassRoomRecordingsQuery: (roomId, opts) => {
    mocks.roomQueryArgs.push({ roomId, opts })
    return {
      data: mocks.roomRecordingsData,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }
  },
  useDeleteClassRoomRecordingMutation: () => [
    (arg) => {
      mocks.deleteUnpostedCalls.push(arg)
      return { unwrap: () => Promise.resolve({}) }
    },
    { isLoading: false },
  ],
  useGetMyRecordingsQuery: () => {
    throw new Error("useGetMyRecordingsQuery must NOT be used in ClassRecordingsTab")
  },
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children, title }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}))

vi.mock("@/shared/components/ui/ConfirmationModal", () => ({
  default: ({ open, title, message, confirmText, onConfirm, onClose }) =>
    open ? (
      <div role="dialog" data-testid="confirm-delete-modal">
        <h3>{title}</h3>
        <p>{message}</p>
        <button type="button" onClick={onConfirm}>
          {confirmText}
        </button>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    ) : null,
}))

vi.mock("./RecordingPlayerModal", () => ({
  default: (props) => {
    mocks.playerProps = props
    return props.open ? (
      <div data-testid="mock-recording-player">
        {props.recording?.title || props.recording?.recordingId}
      </div>
    ) : null
  },
}))

vi.mock("@/shared/components/ui/buttons/PillButton", () => ({
  default: ({ children, onClick, type = "button", loading, icon, ...rest }) => (
    <button
      type={type}
      onClick={onClick}
      disabled={Boolean(loading || rest.disabled)}
      className={rest.className}
    >
      {icon}
      {children}
    </button>
  ),
}))

vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => <div>loading</div>,
}))

import ClassRecordingsTab from "./ClassRecordingsTab"

let container = null
let root = null

const classDataFixture = {
  id: 42,
  roomId: 88,
  name: "IELTS Speaking 7.0",
  sessions: [
    { id: 101, sessionNumber: 1, date: "2026-12-28T09:00:00Z" },
    { id: 102, sessionNumber: 2, date: "2026-12-30T09:00:00Z" },
  ],
}

const mountTab = async (overrideClassData = classDataFixture) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<ClassRecordingsTab classId={42} classData={overrideClassData} />)
  })
}

beforeEach(() => {
  mocks.publishedData = [
    {
      id: 10,
      recordingId: 501,
      title: "Session 1 Published",
      sessionNumber: 1,
      sessionDate: "2026-12-28",
      durationSeconds: 300,
      fileSizeBytes: 5242880,
      videoUrl: "/api/livekit/recordings/501/stream",
      createdAt: "2026-12-28T10:00:00Z",
    },
  ]
  mocks.roomRecordingsData = [
    {
      recordingId: 501,
      status: "completed",
      streamUrl: "/api/livekit/recordings/501/stream",
      durationSeconds: 300,
      createdAt: "2026-12-28T10:00:00Z",
    },
    {
      recordingId: 502,
      status: "completed",
      streamUrl: "/api/livekit/recordings/502/stream",
      durationSeconds: 420,
      fileSizeBytes: 7340032,
      createdAt: "2026-12-30T10:00:00Z",
    },
  ]
  mocks.roomQueryArgs = []
  mocks.saveCalls = []
  mocks.deletePublishedCalls = []
  mocks.deleteUnpostedCalls = []
  mocks.playerProps = null
  mocks.saveError = null
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
})

afterEach(async () => {
  if (root) {
    await act(async () => root.unmount())
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
})

describe("ClassRecordingsTab Slice 4C", () => {
  it("uses useGetClassRoomRecordingsQuery, deduplicates published recordings, and removes all Draft / Lecture Hall UI", async () => {
    await mountTab()

    expect(mocks.roomQueryArgs.at(-1)).toEqual({
      roomId: 88,
      opts: { skip: false },
    })

    const publishedCards = container.querySelectorAll(
      '[data-testid="published-recording-card"]',
    )
    const unpostedCards = container.querySelectorAll(
      '[data-testid="unposted-recording-card"]',
    )
    // Recording 501 appears ONLY in Đã đăng (no duplicate ghost card in Bản ghi chưa đăng)
    expect(publishedCards).toHaveLength(1)
    expect(unpostedCards).toHaveLength(1)

    const text = container.textContent
    expect(text).toContain("Đã đăng")
    expect(text).toContain("Bản ghi chưa đăng")
    expect(text).not.toContain("Bản nháp")
    expect(text).not.toContain("Lưu nháp")
    expect(text).not.toContain("Giảng đường")
    expect(text).not.toContain("Lecture Hall")
    expect(text).not.toContain("Thêm video bài giảng")
  })

  it("opens RecordingPlayerModal when clicking preview on an unposted recording", async () => {
    await mountTab()

    const unpostedCard = container.querySelector(
      '[data-testid="unposted-recording-card"]',
    )
    const previewBtn = Array.from(unpostedCard.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Xem trước"),
    )
    expect(previewBtn).toBeTruthy()

    await act(async () => {
      previewBtn.click()
    })

    expect(
      container.querySelector('[data-testid="mock-recording-player"]'),
    ).not.toBeNull()
    expect(mocks.playerProps.open).toBe(true)
    expect(mocks.playerProps.recording.recordingId).toBe(502)
  })

  it("opens 1-step publish modal with editable title & ClassSession dropdown and submits { classId, recordingId, title, classSessionId } only", async () => {
    await mountTab()

    const unpostedCard = container.querySelector(
      '[data-testid="unposted-recording-card"]',
    )
    const publishBtn = Array.from(unpostedCard.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Đăng",
    )
    expect(publishBtn).toBeTruthy()

    await act(async () => {
      publishBtn.click()
    })

    const titleInput = container.querySelector("#publish-recording-title")
    const sessionSelect = container.querySelector("#publish-recording-session")
    expect(titleInput).not.toBeNull()
    expect(sessionSelect).not.toBeNull()
    // No manual videoUrl or recordingId inputs
    expect(container.querySelector('input[name="videoUrl"]')).toBeNull()
    expect(container.querySelector('input[name="recordingId"]')).toBeNull()
    // Session 2 (2026-12-30) auto-preselected from recording.createdAt
    expect(sessionSelect.value).toBe("102")

    // Edit title and pick unassigned option (make-up session)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      ).set
      setter.call(titleInput, "Make-up Pronunciation")
      titleInput.dispatchEvent(new Event("input", { bubbles: true }))
      const selectSetter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype,
        "value",
      ).set
      selectSetter.call(sessionSelect, "")
      sessionSelect.dispatchEvent(new Event("change", { bubbles: true }))
    })

    const form = container.querySelector("#publish-class-recording-form")
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      )
    })

    expect(mocks.saveCalls).toHaveLength(1)
    expect(mocks.saveCalls[0]).toEqual({
      classId: 42,
      recordingId: 502,
      title: "Make-up Pronunciation",
      classSessionId: null,
    })
    expect(mocks.saveCalls[0].videoUrl).toBeUndefined()
    expect(mocks.saveCalls[0].fileSizeBytes).toBeUndefined()
    expect(mocks.saveCalls[0].durationSeconds).toBeUndefined()
  })

  it("requires permanent-deletion confirmation for both published and unposted recordings", async () => {
    await mountTab()

    // Delete published recording -> deleteClassRecording
    const pubCard = container.querySelector(
      '[data-testid="published-recording-card"]',
    )
    const pubDelBtn = pubCard.querySelector('button[title="Xóa"]')
    await act(async () => {
      pubDelBtn.click()
    })

    let modal = container.querySelector('[data-testid="confirm-delete-modal"]')
    expect(modal).not.toBeNull()
    expect(modal.textContent).toContain("xóa vĩnh viễn")
    await act(async () => {
      Array.from(modal.querySelectorAll("button"))
        .find((b) => b.textContent.includes("Xóa vĩnh viễn"))
        .click()
    })
    expect(mocks.deletePublishedCalls).toEqual([{ classId: 42, id: 10 }])

    // Delete unposted recording -> deleteClassRoomRecording
    const unpostedCard = container.querySelector(
      '[data-testid="unposted-recording-card"]',
    )
    const unpostedDelBtn = unpostedCard.querySelector('button[title="Xóa"]')
    await act(async () => {
      unpostedDelBtn.click()
    })

    modal = container.querySelector('[data-testid="confirm-delete-modal"]')
    expect(modal).not.toBeNull()
    expect(modal.textContent).toContain("xóa vĩnh viễn")
    await act(async () => {
      Array.from(modal.querySelectorAll("button"))
        .find((b) => b.textContent.includes("Xóa vĩnh viễn"))
        .click()
    })
    expect(mocks.deleteUnpostedCalls).toEqual([
      { roomId: 88, recordingId: 502 },
    ])
  })

  it("never shows unassigned badge when classSessionId is set (uses sessionNumber/sessionTitle/sessionDate) and shows it only when classSessionId is null", async () => {
    mocks.publishedData = [
      {
        id: 21,
        recordingId: 601,
        title: "Greeting Lesson",
        classSessionId: 201,
        sessionTitle: "Chào hỏi & giới thiệu tự nhiên",
        sessionDate: "2026-12-26T12:00:00Z",
        videoUrl: "/api/livekit/recordings/601/stream",
        createdAt: "2026-12-26T12:00:00Z",
      },
      {
        id: 22,
        recordingId: 602,
        title: "Make-up Lesson",
        classSessionId: null,
        sessionNumber: null,
        sessionDate: null,
        videoUrl: "/api/livekit/recordings/602/stream",
        createdAt: "2026-12-27T12:00:00Z",
      },
    ]
    mocks.roomRecordingsData = [
      {
        recordingId: 603,
        status: "completed",
        classSessionId: 101,
        streamUrl: "/api/livekit/recordings/603/stream",
        createdAt: "2026-12-28T10:00:00Z",
      },
    ]

    await mountTab()

    const pubCards = Array.from(
      container.querySelectorAll('[data-testid="published-recording-card"]'),
    )
    expect(pubCards).toHaveLength(2)

    const assignedBadge = pubCards
      .find((c) => c.textContent.includes("Greeting Lesson"))
      .querySelector('[data-testid="recording-session-badge"]')
    expect(assignedBadge.textContent).toBe("Chào hỏi & giới thiệu tự nhiên")

    const makeUpBadge = pubCards
      .find((c) => c.textContent.includes("Make-up Lesson"))
      .querySelector('[data-testid="recording-session-badge"]')
    expect(makeUpBadge.textContent).toBe("Buổi học bổ sung / ngoài lịch")

    // Unposted card with classSessionId=101 matches session 101 in classDataFixture (Buổi 1)
    const unpostedBadge = container
      .querySelector('[data-testid="unposted-recording-card"]')
      .querySelector('[data-testid="recording-session-badge"]')
    expect(unpostedBadge.textContent).toBe("Buổi 1")
  })
})
