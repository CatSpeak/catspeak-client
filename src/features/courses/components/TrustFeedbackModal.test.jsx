// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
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
    modalTitle: "Session feedback",
    modalSubtitle: "Rate this session",
    anonymousNotice: "Your feedback is anonymous.",
    sessionMeta: "Session details",
    teacherLabel: "Teacher",
    expiresInHours: "Expires in {{hours}} hours",
    expired: "This feedback request has expired.",
    ratingLabel: "Your rating",
    ratingAria: "{{dimension}}",
    dimensions: {
      clarity: "Clarity",
      organization: "Organization",
      interaction: "Interaction",
      support: "Support",
    },
    dimensionHints: {
      clarity: "Clear explanations",
      organization: "Well organized",
      interaction: "Engaging",
      support: "Supportive",
    },
    requiredError: "Please rate all dimensions before submitting.",
    submit: "Submit feedback",
    submitting: "Submitting...",
    skip: "Skip",
    close: "Close",
    successTitle: "Thank you for your feedback!",
    successDesc: "Your feedback has been submitted successfully.",
    errors: {
      alreadySubmitted: "You have already submitted feedback for this session.",
      expired: "This feedback request has expired.",
      forbidden: "You are not allowed to submit feedback.",
      notFound: "This session could not be found.",
      validation: "Please check your ratings and try again.",
      generic: "Something went wrong. Please try again.",
    },
  }
  return {
    copy,
    submitFeedback: vi.fn(),
  }
})

vi.mock("@/store/api/teacherTrustApi", () => ({
  useSubmitStudentTrustFeedbackMutation: () => [
    mockState.submitFeedback,
    { isLoading: false },
  ],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: { trustScore: { feedback: mockState.copy } },
    language: "vi",
  }),
}))

import TrustFeedbackModal from "./TrustFeedbackModal"

const makeInvite = () => ({
  inviteId: 55,
  classTitle: "IELTS Intensive",
  sessionNumber: 12,
  sessionDate: "2026-12-01",
  sessionStartTime: "18:00",
  sessionEndTime: "19:30",
  teacherDisplayName: "Ms. Lan",
  expiresAtUtc: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
})

let root = null
let container = null

beforeEach(() => {
  mockState.submitFeedback.mockReset()
  mockState.submitFeedback.mockReturnValue({
    unwrap: () => Promise.resolve({}),
  })
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  container = null
  document.body.innerHTML = ""
})

const renderModal = (onSubmitted = vi.fn()) => {
  const invite = makeInvite()
  const onClose = vi.fn()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <TrustFeedbackModal
        open
        invite={invite}
        onClose={onClose}
        onSubmitted={onSubmitted}
      />,
    )
  })
  return { invite, onClose, onSubmitted }
}

const findButtonByText = (text) =>
  [...document.querySelectorAll("button")].find(
    (button) => button.textContent.trim() === text,
  )

const selectRatings = (values) => {
  const groups = document.querySelectorAll('[role="radiogroup"]')
  expect(groups).toHaveLength(4)
  values.forEach((value, index) => {
    const radios = groups[index].querySelectorAll('[role="radio"]')
    expect(radios).toHaveLength(5)
    radios[value - 1].click()
  })
}

describe("TrustFeedbackModal", () => {
  it("renders session metadata, anonymous notice and 4 dimensions with 1..5 buttons", () => {
    renderModal()

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()
    const text = dialog.textContent
    expect(text).toContain("IELTS Intensive")
    expect(text).toContain("#12")
    expect(text).toContain("2026-12-01")
    expect(text).toContain("18:00 \u2013 19:30")
    expect(text).toContain("Ms. Lan")
    expect(text).toContain(mockState.copy.anonymousNotice)

    const groups = dialog.querySelectorAll('[role="radiogroup"]')
    expect(groups).toHaveLength(4)
    expect(dialog.querySelectorAll('[role="radio"]')).toHaveLength(20)
    Object.values(mockState.copy.dimensions).forEach((label) => {
      expect(text).toContain(label)
    })
    groups.forEach((group) => {
      expect(group.querySelectorAll('[role="radio"]')).toHaveLength(5)
    })
    expect(
      dialog.querySelector('[role="radio"][aria-label="Clarity 1/5"]'),
    ).toBeTruthy()
  })

  it("prevents submit when any dimension is unset and shows requiredError", () => {
    renderModal()

    const submitBtn = findButtonByText(mockState.copy.submit)
    expect(submitBtn).toBeTruthy()
    act(() => {
      submitBtn.click()
    })

    expect(document.body.textContent).toContain(
      mockState.copy.requiredError,
    )
    expect(mockState.submitFeedback).not.toHaveBeenCalled()
  })

  it("submits the four dimension scores and calls onSubmitted", async () => {
    const { onSubmitted } = renderModal()

    act(() => {
      selectRatings([4, 5, 3, 4])
    })

    const submitBtn = findButtonByText(mockState.copy.submit)
    await act(async () => {
      submitBtn.click()
      await Promise.resolve()
    })

    expect(mockState.submitFeedback).toHaveBeenCalledTimes(1)
    expect(mockState.submitFeedback).toHaveBeenCalledWith({
      inviteId: 55,
      clarityScore: 4,
      organizationScore: 5,
      interactionScore: 3,
      supportScore: 4,
    })
    expect(onSubmitted).toHaveBeenCalledTimes(1)
    expect(onSubmitted).toHaveBeenCalledWith(55)
    expect(document.body.textContent).toContain(mockState.copy.successTitle)
  })

  it("displays localized error message on 409 already submitted", async () => {
    mockState.submitFeedback.mockReturnValue({
      unwrap: () => Promise.reject({ status: 409 }),
    })
    const { onSubmitted } = renderModal()

    act(() => {
      selectRatings([5, 5, 5, 5])
    })

    const submitBtn = findButtonByText(mockState.copy.submit)
    await act(async () => {
      submitBtn.click()
      await Promise.resolve()
    })

    expect(document.body.textContent).toContain(
      mockState.copy.errors.alreadySubmitted,
    )
    expect(onSubmitted).not.toHaveBeenCalled()
  })

  it("displays localized error message on 410 expired", async () => {
    mockState.submitFeedback.mockReturnValue({
      unwrap: () => Promise.reject({ status: 410 }),
    })
    const { onSubmitted } = renderModal()

    act(() => {
      selectRatings([5, 5, 5, 5])
    })

    const submitBtn = findButtonByText(mockState.copy.submit)
    await act(async () => {
      submitBtn.click()
      await Promise.resolve()
    })

    expect(document.body.textContent).toContain(mockState.copy.errors.expired)
    expect(onSubmitted).not.toHaveBeenCalled()
  })
})
