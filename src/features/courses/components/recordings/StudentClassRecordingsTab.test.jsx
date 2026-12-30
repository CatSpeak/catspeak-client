// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import enRecordings from "@/shared/i18n/locales/en/recordings"
import jaRecordings from "@/shared/i18n/locales/ja/recordings"

const languageState = vi.hoisted(() => ({ language: "en", t: {} }))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => languageState,
}))

const apiState = vi.hoisted(() => ({
  recordings: [
    {
      id: 7,
      title: "Algebra Basics",
      sessionNumber: 3,
      createdAt: "2026-01-02T00:00:00Z",
      durationSeconds: 65,
      fileSizeBytes: 1048576,
    },
  ],
}))

vi.mock("@/store/api/social/teacherRecordingApi", () => ({
  useGetStudentClassRecordingsQuery: () => ({
    data: {
      recordings: apiState.recordings,
      pagination: {
        page: 1,
        pageSize: 9,
        total: apiState.recordings.length,
        totalPages: 1,
      },
    },
    isLoading: false,
    isFetching: false,
    error: undefined,
    refetch: () => {},
  }),
}))

vi.mock("./RecordingPlayerModal", () => ({ default: () => null }))

vi.mock("@/shared/components/ui/buttons/PillButton", () => ({
  default: ({ children }) => <button type="button">{children}</button>,
}))

vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => <div>loading</div>,
}))

import StudentClassRecordingsTab from "./StudentClassRecordingsTab"

const renderTab = () =>
  renderToStaticMarkup(
    <StudentClassRecordingsTab
      classId={9}
      classData={{ name: "IELTS 6.5" }}
    />,
  )

describe("StudentClassRecordingsTab i18n", () => {
  beforeEach(() => {
    languageState.language = "en"
    languageState.t = { recordings: enRecordings }
    apiState.recordings = [
      {
        id: 7,
        title: "Algebra Basics",
        sessionNumber: 3,
        createdAt: "2026-01-02T00:00:00Z",
        durationSeconds: 65,
        fileSizeBytes: 1048576,
      },
    ]
  })

  it("renders English copy from t.recordings.studentClass", () => {
    const html = renderTab()

    expect(html).toContain("Class Lecture Videos")
    expect(html).toContain("IELTS 6.5")
    expect(html).toContain("Total: 1 videos")
    expect(html).toContain("Session 3")
    expect(html).toContain("Watch lecture")
    expect(html).not.toContain("Video Bài Giảng Lớp Học")
  })

  it("renders Japanese copy when the interface language is ja", () => {
    languageState.language = "ja"
    languageState.t = { recordings: jaRecordings }

    const html = renderTab()

    expect(html).toContain("クラス講義動画")
    expect(html).toContain("セッション 3")
    expect(html).toContain("講義を見る")
    expect(html).not.toContain("Watch lecture")
  })

  it("formats the recording date with the active locale", () => {
    languageState.language = "en"
    languageState.t = { recordings: enRecordings }
    const expected = new Date("2026-01-02T00:00:00Z").toLocaleDateString("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })

    expect(renderTab()).toContain(expected)
  })

  it("renders unassigned make-up recordings cleanly without Invalid Date and offers stream-only playback (no Download)", () => {
    apiState.recordings = [
      {
        id: 8,
        title: "",
        classSessionId: null,
        sessionNumber: null,
        sessionDate: null,
        createdAt: null,
        durationSeconds: 120,
      },
    ]

    const html = renderTab()
    expect(html).toContain("Make-up / off-schedule session")
    expect(html).not.toContain("Invalid Date")
    expect(html).not.toContain("NaN")
    expect(html.toLowerCase()).not.toContain("download")
  })

  it("displays sessionTitle/session fallback when classSessionId is set without sessionNumber, never Make-up badge", () => {
    apiState.recordings = [
      {
        id: 9,
        title: "Lesson 1 Recording",
        classSessionId: 101,
        sessionTitle: "Chào hỏi & giới thiệu tự nhiên",
        sessionDate: "2026-12-26T12:00:00Z",
        createdAt: "2026-12-26T12:00:00Z",
        durationSeconds: 180,
      },
    ]

    const html = renderTab()
    expect(html).toContain("Chào hỏi &amp; giới thiệu tự nhiên")
    expect(html).not.toContain("Make-up / off-schedule session")
  })
})
