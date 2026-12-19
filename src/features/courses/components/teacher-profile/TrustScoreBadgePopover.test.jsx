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

import TrustScoreBadgePopover from "./TrustScoreBadgePopover"

const t = {
  profile: {
    trustScore: {
      title: "Trust Score",
      tiers: { excellent: "Xuất sắc" },
      criteria: { identityVerification: "Xác minh danh tính" },
      hint: "Điểm được tổng hợp từ nhiều tiêu chí.",
    },
  },
}

let root = null

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("TrustScoreBadgePopover", () => {
  it("renders an opaque, bordered panel above the cover image", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <TrustScoreBadgePopover
          trustScore={{
            score: 92,
            tier: "EXCELLENT",
            criteriaCodes: ["IDENTITY_VERIFICATION"],
          }}
          t={t}
        />,
      )
    })

    act(() => {
      container.querySelector('[role="button"]').click()
    })

    const panel = [...document.querySelectorAll("div")].find((element) =>
      element.classList.contains("w-[286px]"),
    )

    expect(panel).toBeTruthy()
    expect(panel.className).toContain("bg-white")
    expect(panel.className).toContain("dark:bg-[#1E1E1E]")
    expect(panel.className).toContain("rounded-2xl")
    expect(panel.className).toContain("border")
    expect(panel.className).toContain("shadow-xl")
    expect(document.body.textContent).toContain("Trust Score: 92/100")
    expect(document.body.textContent).toContain("Xác minh danh tính")
  })
})
