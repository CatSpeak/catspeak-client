// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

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

vi.mock("react-router-dom", async () => {
  const React = await import("react")
  return {
    Link: ({ to, children, ...rest }) =>
      React.createElement("a", { href: to, ...rest }, children),
  }
})

import TrustScoreBadgePopover from "./TrustScoreBadgePopover"

const t = {
  profile: {
    trustScore: {
      title: "Trust Score",
      outOf: "/100",
      hint: "Score is based on multiple criteria.",
      criteriaHeading: "Criteria",
      tiers: {
        excellent: "Excellent",
        good: "Good",
        fair: "Fair",
        needsImprovement: "Needs improvement",
      },
      criteria: {
        qualificationExpertise: "Qualifications & expertise",
        teachingPerformance: "Teaching performance & learner satisfaction",
        reliabilityProfessionalism: "Reliability & professionalism",
        identityVerification: "Identity verification",
      },
      updating: "Updating",
      updatingDesc: "More sessions and learners are needed.",
      errorTitle: "Unable to load Trust Score",
      errorDesc: "Please try again later.",
      viewDetails: "View details",
    },
  },
}

const CRITERIA = [
  "QUALIFICATION_EXPERTISE",
  "TEACHING_PERFORMANCE",
  "RELIABILITY_PROFESSIONALISM",
]

let root = null

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

const renderBadge = (props, parentHandlers = {}) => {
  const handlers =
    typeof parentHandlers === "function"
      ? { onClick: parentHandlers }
      : parentHandlers
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <div {...handlers}>
        <TrustScoreBadgePopover t={t} {...props} />
      </div>,
    )
  })
  return container
}

const getTrigger = (container) =>
  container.querySelector('button[aria-label]')

const openPanel = (container) => {
  const trigger = getTrigger(container)
  act(() => {
    trigger.click()
  })
  return [...document.querySelectorAll("div")].find((element) =>
    element.classList.contains("w-[288px]"),
  )
}

describe("TrustScoreBadgePopover", () => {
  it("renders published EXCELLENT score with integer, arc, star and 3 criteria groups only", () => {
    const container = renderBadge({
      trustScore: {
        status: "PUBLISHED",
        score: 96,
        tier: "EXCELLENT",
        criteriaCodes: CRITERIA,
      },
    })

    const trigger = getTrigger(container)
    expect(trigger.textContent).toContain("96")
    expect(trigger.querySelector("svg circle")).toBeTruthy()
    expect(trigger.querySelector(".lucide-star")).toBeTruthy()

    const panel = openPanel(container)
    expect(panel).toBeTruthy()
    expect(panel.className).toContain("bg-white")
    expect(panel.className).toContain("dark:bg-[#1E1E1E]")
    expect(panel.className).toContain("rounded-2xl")
    expect(panel.className).toContain("border")
    expect(panel.className).toContain("shadow-xl")

    const text = panel.textContent
    expect(text).toContain("96")
    expect(text).toContain("Excellent")
    expect(text).toContain("Qualifications & expertise")
    expect(text).toContain("Teaching performance & learner satisfaction")
    expect(text).toContain("Reliability & professionalism")
    expect(panel.querySelector(".lucide-star")).toBeTruthy()
    expect(panel.querySelectorAll("li")).toHaveLength(3)
    expect(text).not.toContain("Identity verification")
    expect(text.toLowerCase()).not.toContain("weight")
    expect(text).not.toContain("%")
  })

  it("renders published GOOD score without star icon and shows Good tier pill", () => {
    const container = renderBadge({
      trustScore: {
        status: "PUBLISHED",
        score: 89,
        tier: "GOOD",
        criteriaCodes: CRITERIA,
      },
    })

    const trigger = getTrigger(container)
    expect(trigger.textContent).toContain("89")
    expect(trigger.querySelector(".lucide-star")).toBeNull()

    const panel = openPanel(container)
    expect(panel).toBeTruthy()
    expect(panel.textContent).toContain("89")
    expect(panel.textContent).toContain("Good")
    expect(panel.querySelector(".lucide-star")).toBeNull()
  })

  it("renders UPDATING state with en-dash, dashed ring and never 0", () => {
    const container = renderBadge({
      trustScore: { status: "UPDATING", score: null },
    })

    const trigger = getTrigger(container)
    expect(trigger.textContent).toBe("\u2013")
    expect(trigger.textContent).not.toContain("0")
    const badgeClasses = trigger.querySelector("span").className
    expect(badgeClasses).toContain("border-dashed")
    expect(badgeClasses).toContain("border-gray-400")
    expect(badgeClasses).toContain("dark:border-gray-400")
    expect(badgeClasses).toContain("text-gray-600")
    expect(badgeClasses).toContain("dark:text-gray-200")
    expect(badgeClasses).toContain("bg-white")
    expect(badgeClasses).toContain("dark:bg-[#1E1E1E]")

    const panel = openPanel(container)
    expect(panel).toBeTruthy()
    expect(panel.textContent).toContain("Updating")
    expect(panel.textContent).not.toContain("0")
    expect(document.body.textContent).not.toContain("0")
  })

  it("renders a distinct ERROR state without 0 or updating copy", () => {
    const container = renderBadge({
      trustScore: { status: "ERROR", score: null },
    })

    const trigger = getTrigger(container)
    expect(trigger.textContent).not.toContain("0")
    expect(trigger.querySelector("span").className).toContain("border-amber-400")

    const panel = openPanel(container)
    expect(panel).toBeTruthy()
    expect(panel.textContent).toContain("Unable to load Trust Score")
    expect(panel.textContent).toContain("Please try again later.")
    expect(panel.textContent).not.toContain("0")
    expect(panel.textContent).not.toContain("Not Enough Data")
    expect(panel.textContent).not.toContain("Updating")
  })

  it("shows the details link for the owner view", () => {
    const container = renderBadge({
      trustScore: {
        status: "PUBLISHED",
        score: 96,
        tier: "EXCELLENT",
        criteriaCodes: CRITERIA,
      },
      isOwnProfile: true,
    })

    const panel = openPanel(container)
    const link = panel.querySelector('a[href="/workspace/trust-score"]')
    expect(link).toBeTruthy()
    expect(link.textContent).toContain("View details")
  })

  it("hides the details link for guest/learner view", () => {
    const container = renderBadge({
      trustScore: {
        status: "PUBLISHED",
        score: 96,
        tier: "EXCELLENT",
        criteriaCodes: CRITERIA,
      },
      isOwnProfile: false,
    })

    const panel = openPanel(container)
    expect(panel.querySelector('a[href="/workspace/trust-score"]')).toBeNull()
  })

  it("does not invoke parent onClick when stopPropagation is enabled", () => {
    const parentOnClick = vi.fn()
    const container = renderBadge(
      {
        trustScore: {
          status: "PUBLISHED",
          score: 90,
          tier: "EXCELLENT",
          criteriaCodes: CRITERIA,
        },
        stopPropagation: true,
      },
      parentOnClick,
    )

    const panel = openPanel(container)
    expect(parentOnClick).not.toHaveBeenCalled()

    act(() => {
      getTrigger(container).click()
    })
    expect(parentOnClick).not.toHaveBeenCalled()

    if (panel) {
      act(() => {
        panel.click()
      })
    }
    expect(parentOnClick).not.toHaveBeenCalled()
  })

  it("prevents default and stops click, mousedown, and keydown bubbling on trigger without blocking owner link", () => {
    const parentOnClick = vi.fn()
    const parentOnMouseDown = vi.fn()
    const parentOnKeyDown = vi.fn()
    const container = renderBadge(
      {
        trustScore: {
          status: "PUBLISHED",
          score: 96,
          tier: "EXCELLENT",
          criteriaCodes: CRITERIA,
        },
        isOwnProfile: true,
        stopPropagation: true,
      },
      {
        onClick: parentOnClick,
        onMouseDown: parentOnMouseDown,
        onKeyDown: parentOnKeyDown,
      },
    )

    const trigger = getTrigger(container)
    const mouseDownEvent = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
    })
    act(() => {
      trigger.dispatchEvent(mouseDownEvent)
    })
    expect(parentOnMouseDown).not.toHaveBeenCalled()

    const clickEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    })
    act(() => {
      trigger.dispatchEvent(clickEvent)
    })
    expect(clickEvent.defaultPrevented).toBe(true)
    expect(parentOnClick).not.toHaveBeenCalled()

    const panel = [...document.querySelectorAll("div")].find((element) =>
      element.classList.contains("w-[288px]"),
    )
    expect(panel).toBeTruthy()
    const ownerLink = panel.querySelector('a[href="/workspace/trust-score"]')
    expect(ownerLink).toBeTruthy()

    const linkClickEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    })
    act(() => {
      ownerLink.dispatchEvent(linkClickEvent)
    })
    expect(linkClickEvent.defaultPrevented).toBe(false)
    expect(parentOnClick).not.toHaveBeenCalled()

    const enterKeyEvent = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    })
    const otherKeyEvent = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    })
    act(() => {
      trigger.dispatchEvent(enterKeyEvent)
      trigger.dispatchEvent(otherKeyEvent)
    })
    expect(parentOnKeyDown).not.toHaveBeenCalled()
  })
})
