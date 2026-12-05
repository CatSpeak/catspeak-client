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

vi.mock("@/store/api/social/teacherRecordingApi", () => ({
  useGetStudentClassRecordingsQuery: () => ({
    data: {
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
      pagination: { page: 1, pageSize: 9, total: 1, totalPages: 1 },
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
})
