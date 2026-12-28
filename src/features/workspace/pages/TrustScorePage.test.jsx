// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("framer-motion", async () => {
  const React = await import("react")
  return {
    AnimatePresence: ({ children }) => children,
    useReducedMotion: () => true,
    motion: new Proxy(
      {},
      {
        get: () =>
          React.forwardRef(({ children, ...rest }, ref) =>
            React.createElement("div", { ref, ...rest }, children),
          ),
      },
    ),
  }
})

const mockState = vi.hoisted(() => {
  const copy = {
    page: {
      title: "Trust Score",
      subtitle: "How your trust score works",
      backToDashboard: "Back to dashboard",
      loading: "Loading...",
      errorTitle: "Unable to load trust score",
      errorDesc: "Please try again.",
      retry: "Retry",
      tabs: { history: "History", appeals: "Appeals" },
    },
    summary: {
      currentScore: "Current trust score",
      statusPublished: "Published",
      statusUpdating: "Updating",
      noScoreYet: "No score yet",
      outOf: "/100",
      tiers: {
        excellent: "Excellent",
        good: "Good",
        fair: "Fair",
        needsImprovement: "Needs improvement",
      },
      lastCalculated: "Last calculated",
      lastSession: "Last session",
      pendingAppeals: "Pending appeals",
      appealWindow: "Appeal window",
      appealWindowDays: "{{days}} days",
      safetyGateTitle: "Safety gate applied",
      safetyGateCap79: "Capped at 79 pending safety review.",
      safetyGateCap74: "Capped at 74.",
      criteriaTitle: "Criteria",
      criteria: {
        qualificationExpertise: "Qualifications & expertise",
        teachingPerformance: "Teaching performance & learner satisfaction",
        reliabilityProfessionalism: "Reliability & professionalism",
      },
      updatingTitle: "Score is being updated",
      updatingDesc: "More sessions and learners are needed.",
      sessionsUnit: "Sessions",
      learnersUnit: "Learners",
      progressSessions: "{{current}} / {{total}} sessions",
      progressLearners: "{{current}} / {{total}} learners",
    },
    history: {
      title: "Score history",
      subtitle: "Recent changes",
      filters: {
        fromDate: "From",
        toDate: "To",
        criteriaGroup: "Group",
        changeType: "Type",
        allGroups: "All groups",
        allTypes: "All types",
      },
      groups: { Reliability: "Reliability", Performance: "Performance" },
      changeTypes: {
        Decrease: "Decrease",
        Increase: "Increase",
        Initial: "Initial",
        StatusChange: "Status change",
      },
      columns: {
        date: "Date",
        group: "Group",
        change: "Change",
        score: "Score",
        reason: "Reason",
        action: "Action",
      },
      clearFilters: "Clear filters",
      empty: "No history yet",
      emptyFiltered: "No matching history",
      appealBtn: "Appeal",
      viewAppeal: "View appeal",
      windowExpired: "Window expired",
      detailTitle: "Details",
      closeDetail: "Close",
      previousScore: "Previous score",
      newScore: "New score",
      delta: "Delta",
      triggerSource: "Trigger source",
      sourceId: "Source ID",
      reasonCode: "Reason code",
      appealStatus: "Appeal status",
      appealedLabel: "Appealed",
      notAppealable: "Not appealable",
      statusChanged: "Status changed",
    },
    appeals: {
      title: "Appeals",
      subtitle: "Your appeals",
      allStatuses: "All statuses",
      statuses: {
        Pending: "Pending",
        Approved: "Approved",
        Rejected: "Rejected",
      },
      empty: "No appeals yet",
      emptyFiltered: "No matching appeals",
      submittedAt: "Submitted at",
      reasonLabel: "Reason",
      reviewedAt: "Reviewed at",
      resolutionAction: "Resolution",
      adminNote: "Admin note",
      evidencesTitle: "Evidence",
      noEvidences: "No evidence",
      previewEvidence: "Preview",
      downloadEvidence: "Download",
      previewClose: "Close",
      sourceTypes: { SessionCancellation: "Session cancellation" },
    },
    appealModal: {
      title: "Submit appeal",
      subtitle: "Explain why this change should be reviewed",
      cancel: "Cancel",
      submit: "Send appeal",
      submitting: "Submitting...",
      sourceLabel: "Source",
      reasonLabel: "Reason",
      reasonPlaceholder: "Explain your appeal",
      reasonHint: "Minimum 10 characters",
      evidenceLabel: "Evidence",
      evidenceHint: "Optional files",
      addFiles: "Add files",
      fileCount: "{{count}} files",
      fileTypeError: "Unsupported file type.",
      fileSizeError: "File too large ({{maxSize}} MB).",
      maxFilesError: "You can attach at most {{max}} files.",
      reasonMinError: "Reason must be at least {{min}} characters.",
      reasonMaxError: "Reason must be at most {{max}} characters.",
      successTitle: "Appeal submitted",
      successDesc: "We will review your appeal.",
    },
    pagination: {
      prev: "Previous",
      next: "Next",
      pageInfo: "{{page}} / {{totalPages}}",
    },
  }
  return {
    copy,
    summary: null,
    history: null,
    appeals: null,
    refetchSummary: vi.fn(),
    refetchHistory: vi.fn(),
    refetchAppeals: vi.fn(),
    submitAppeal: vi.fn(),
    downloadEvidence: vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
  }
})

vi.mock("@/store/api/teacherTrustApi", () => ({
  useGetTeacherTrustSummaryQuery: () => mockState.summary,
  useGetTeacherTrustHistoryQuery: () => mockState.history,
  useGetTeacherTrustAppealsQuery: () => mockState.appeals,
  useSubmitTeacherTrustAppealMutation: () => [
    mockState.submitAppeal,
    { isLoading: false },
  ],
  useLazyDownloadTeacherTrustAppealEvidenceQuery: () => [
    mockState.downloadEvidence,
    { isLoading: false },
  ],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: { trustScore: mockState.copy },
    language: "vi",
  }),
}))

import TrustScorePage from "./TrustScorePage"

const CRITERIA = [
  "QUALIFICATION_EXPERTISE",
  "TEACHING_PERFORMANCE",
  "RELIABILITY_PROFESSIONALISM",
]

const makePublishedSummary = () => ({
  status: "PUBLISHED",
  displayedScore: 89,
  tier: "GOOD",
  trustLevel: "GOOD",
  safetyGateApplied: "Cap79",
  criteriaCodes: CRITERIA,
  calculatedAtUtc: "2026-12-01T10:00:00Z",
  lastSessionAtUtc: "2026-11-30T10:00:00Z",
  pendingAppealsCount: 4,
  appealWindowDays: 14,
})

const makeUpdatingSummary = () => ({
  status: "UPDATING",
  displayedScore: null,
  tier: null,
  trustLevel: null,
  safetyGateApplied: null,
  criteriaCodes: CRITERIA,
  calculatedAtUtc: "2026-12-01T10:00:00Z",
  lastSessionAtUtc: "2026-11-30T10:00:00Z",
  pendingAppealsCount: 4,
  appealWindowDays: 14,
  eligibleSessionsCount: 2,
  minEligibleSessions: 5,
  eligibleLearnersCount: 3,
  minEligibleLearners: 5,
})

const makeHistoryData = (items = []) => ({
  items,
  page: 1,
  totalPages: 1,
  totalCount: items.length,
})

const makeEmptyQuery = (refetch, data) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch,
})

let root = null
let container = null

beforeEach(() => {
  mockState.refetchSummary.mockReset()
  mockState.refetchHistory.mockReset()
  mockState.refetchAppeals.mockReset()
  mockState.submitAppeal.mockReset()

  mockState.summary = {
    data: makePublishedSummary(),
    isLoading: false,
    isError: false,
    refetch: mockState.refetchSummary,
  }
  mockState.history = makeEmptyQuery(
    mockState.refetchHistory,
    makeHistoryData(),
  )
  mockState.appeals = makeEmptyQuery(mockState.refetchAppeals, makeHistoryData())
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  container = null
  document.body.innerHTML = ""
})

const renderPage = (initialEntries = ["/workspace/trust-score"]) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={initialEntries}>
        <TrustScorePage />
      </MemoryRouter>,
    )
  })
  return container
}

const findButtonByText = (text, scope = document) =>
  [...scope.querySelectorAll("button")].find(
    (button) => button.textContent.trim() === text,
  )

describe("TrustScorePage", () => {
  it("renders published summary score and safety gate Cap79 callout", () => {
    renderPage()

    const text = document.body.textContent
    expect(text).toContain("89")
    expect(text).toContain("Good")
    expect(text).toContain(mockState.copy.summary.safetyGateTitle)
    expect(text).toContain(mockState.copy.summary.safetyGateCap79)
  })

  it("renders UPDATING state with en-dash and progress bars without 0 score", () => {
    mockState.summary = {
      data: makeUpdatingSummary(),
      isLoading: false,
      isError: false,
      refetch: mockState.refetchSummary,
    }
    renderPage()

    const ring = document.querySelector('[aria-label="No score yet"]')
    expect(ring).toBeTruthy()
    expect(ring.textContent.trim()).toBe("\u2013")
    expect(ring.textContent).not.toContain("0")

    const progressBars = document.querySelectorAll('[role="progressbar"]')
    expect(progressBars).toHaveLength(2)
    expect(progressBars[0].getAttribute("aria-valuenow")).toBe("2")
    expect(progressBars[1].getAttribute("aria-valuenow")).toBe("3")

    const text = document.body.textContent
    expect(text).toContain(mockState.copy.summary.updatingTitle)
    expect(text).toContain(mockState.copy.summary.statusUpdating)
    expect(text).not.toContain("0/100")
  })

  it("switches between history and appeals tabs", () => {
    renderPage()

    const historyTab = document.querySelector("#trust-tab-history")
    const appealsTab = document.querySelector("#trust-tab-appeals")
    expect(historyTab.getAttribute("aria-selected")).toBe("true")
    expect(document.querySelector("#trust-panel-history")).toBeTruthy()

    act(() => {
      appealsTab.click()
    })
    expect(
      document.querySelector("#trust-tab-appeals").getAttribute("aria-selected"),
    ).toBe("true")
    expect(document.querySelector("#trust-panel-appeals")).toBeTruthy()
    expect(document.querySelector("#trust-panel-history")).toBeNull()

    act(() => {
      document.querySelector("#trust-tab-history").click()
    })
    expect(
      document.querySelector("#trust-tab-history").getAttribute("aria-selected"),
    ).toBe("true")
    expect(document.querySelector("#trust-panel-history")).toBeTruthy()
    expect(document.querySelector("#trust-panel-appeals")).toBeNull()
  })

  it("respects ?tab=appeals&appealId=7 deep-link", () => {
    mockState.appeals = makeEmptyQuery(mockState.refetchAppeals, {
      items: [
        {
          id: 7,
          status: "Pending",
          triggerSourceType: "SessionCancellation",
          triggerSourceId: 99,
          submittedAtUtc: "2026-12-02T10:00:00Z",
          reason: "I had a valid reason.",
          evidences: [],
        },
      ],
      page: 1,
      totalPages: 1,
      totalCount: 1,
    })
    renderPage(["/workspace/trust-score?tab=appeals&appealId=7"])

    expect(
      document.querySelector("#trust-tab-appeals").getAttribute("aria-selected"),
    ).toBe("true")
    const panel = document.querySelector("#trust-panel-appeals")
    expect(panel).toBeTruthy()
    expect(document.querySelector("#trust-panel-history")).toBeNull()
    const article = panel.querySelector("article")
    expect(article).toBeTruthy()
    expect(article.className).toContain("border-cath-red-600")
  })

  it("opens appeal modal and validates reason and evidence files", () => {
    mockState.history = makeEmptyQuery(mockState.refetchHistory, {
      items: [
        {
          id: 11,
          criteriaGroup: "Reliability",
          changeType: "Decrease",
          createdAtUtc: "2026-12-01T10:00:00Z",
          previousDisplayedScore: 90,
          newDisplayedScore: 85,
          displayedDelta: -5,
          reasonSummary: "Late cancellation",
          canAppealNow: true,
          isAppealable: true,
          triggerSourceType: "SessionCancellation",
          triggerSourceId: 99,
        },
      ],
      page: 1,
      totalPages: 1,
      totalCount: 1,
    })
    renderPage()

    const appealBtn = findButtonByText(
      mockState.copy.history.appealBtn,
      container,
    )
    expect(appealBtn).toBeTruthy()
    act(() => {
      appealBtn.click()
    })

    const getDialog = () => document.querySelector('[role="dialog"]')
    let dialog = getDialog()
    expect(dialog).toBeTruthy()
    expect(dialog.textContent).toContain(mockState.copy.appealModal.title)

    const textarea = dialog.querySelector("textarea")
    expect(textarea).toBeTruthy()
    const valueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value",
    ).set
    act(() => {
      valueSetter.call(textarea, "too short")
      textarea.dispatchEvent(new Event("input", { bubbles: true }))
    })

    dialog = getDialog()
    expect(dialog.textContent).toContain("9 / 2000")
    const submitBtn = findButtonByText(
      mockState.copy.appealModal.submit,
      dialog,
    )
    expect(submitBtn).toBeTruthy()
    act(() => {
      submitBtn.click()
    })
    dialog = getDialog()
    expect(dialog.textContent).toContain(
      "Reason must be at least 10 characters.",
    )
    expect(mockState.submitAppeal).not.toHaveBeenCalled()

    const setFiles = (files) => {
      const fileInput = document.querySelector(
        '[role="dialog"] input[type="file"]',
      )
      expect(fileInput).toBeTruthy()
      Object.defineProperty(fileInput, "files", {
        value: files,
        configurable: true,
      })
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
    }

    act(() => {
      setFiles([new File(["x"], "notes.exe")])
    })
    dialog = getDialog()
    expect(dialog.textContent).toContain(
      mockState.copy.appealModal.fileTypeError,
    )

    act(() => {
      setFiles([
        new File(["a"], "a.pdf"),
        new File(["b"], "b.jpg"),
        new File(["c"], "c.png"),
        new File(["d"], "d.webp"),
      ])
    })
    dialog = getDialog()
    expect(dialog.textContent).toContain(
      mockState.copy.appealModal.maxFilesError.replace("{{max}}", "3"),
    )
    expect(mockState.submitAppeal).not.toHaveBeenCalled()
  })

  it("shows a distinct error view with a working retry button when summary fails", () => {
    mockState.summary = {
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mockState.refetchSummary,
    }
    renderPage()

    const alert = document.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain(mockState.copy.page.errorTitle)
    expect(document.querySelector('[aria-label="No score yet"]')).toBeNull()

    const retryBtn = findButtonByText(mockState.copy.page.retry, alert)
    expect(retryBtn).toBeTruthy()
    act(() => {
      retryBtn.click()
    })
    expect(mockState.refetchSummary).toHaveBeenCalledTimes(1)
  })

  it("renders pagination controls when backend returns { data, pagination } shape", () => {
    mockState.history = makeEmptyQuery(mockState.refetchHistory, {
      data: [
        {
          id: 21,
          criteriaGroup: "Reliability",
          changeType: "Decrease",
          createdAtUtc: "2026-12-01T10:00:00Z",
          previousDisplayedScore: 90,
          newDisplayedScore: 85,
          displayedDelta: -5,
          reasonSummary: "Late cancellation",
          canAppealNow: false,
          isAppealable: false,
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 45, totalPages: 3 },
    })
    mockState.appeals = makeEmptyQuery(mockState.refetchAppeals, {
      data: [
        {
          id: 31,
          status: "Pending",
          triggerSourceType: "SessionCancellation",
          triggerSourceId: 101,
          submittedAtUtc: "2026-12-02T10:00:00Z",
          reason: "Valid excuse.",
          evidences: [],
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 45, totalPages: 3 },
    })

    renderPage()

    const historyPanel = document.querySelector("#trust-panel-history")
    expect(historyPanel).toBeTruthy()
    expect(historyPanel.textContent).toContain("1 / 3")
    const historyNextBtn = findButtonByText(
      mockState.copy.pagination.next,
      historyPanel,
    )
    expect(historyNextBtn).toBeTruthy()
    expect(historyNextBtn.disabled).toBe(false)

    act(() => {
      document.querySelector("#trust-tab-appeals").click()
    })

    const appealsPanel = document.querySelector("#trust-panel-appeals")
    expect(appealsPanel).toBeTruthy()
    expect(appealsPanel.textContent).toContain("1 / 3")
    const appealsNextBtn = findButtonByText(
      mockState.copy.pagination.next,
      appealsPanel,
    )
    expect(appealsNextBtn).toBeTruthy()
    expect(appealsNextBtn.disabled).toBe(false)
  })
})
