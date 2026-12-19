// @vitest-environment happy-dom
import React, { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import LearnerSection from "./LearnerSection"
import billing from "@/features/billing/i18n/en"
import common from "@/shared/i18n/locales/en/common"

const t = { ...common, ...billing }
const tc = t.billing.checkoutClass
const payer = { id: 1, name: "Mai Le", email: "mai@example.com", isPayer: true }
const friend = { id: 2, name: "Linh Nguyen", email: "linh@example.com" }

describe("LearnerSection", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const render = (props) => {
    act(() => root.render(<LearnerSection learners={[payer]} friendsList={[friend]} t={t} {...props} />))
  }

  const checkbox = (index) => container.querySelectorAll('[role="checkbox"]')[index]

  it("keeps the payer first and permanently checked", () => {
    const onRemoveLearner = vi.fn()
    render({ onRemoveLearner })
    expect(checkbox(0).getAttribute("aria-label")).toContain(tc.payer)
    expect(checkbox(0).getAttribute("aria-checked")).toBe("true")
    expect(checkbox(0).disabled).toBe(true)
    checkbox(0).click()
    expect(onRemoveLearner).not.toHaveBeenCalled()
    expect(checkbox(1).getAttribute("aria-checked")).toBe("false")
  })

  it("checks a friend only after eligibility succeeds and leaves their row in place when unchecked", async () => {
    let confirmEligibility
    const checkEligibility = vi.fn(() => new Promise((resolve) => {
      confirmEligibility = resolve
    }))

    const Harness = () => {
      const [learners, setLearners] = useState([payer])
      return (
        <LearnerSection
          t={t}
          learners={learners}
          friendsList={[friend]}
          onAddLearner={async (email) => {
            await checkEligibility(email)
            setLearners((current) => [...current, friend])
            return { success: true }
          }}
          onRemoveLearner={(id) => setLearners((current) => current.filter((learner) => learner.id !== id))}
        />
      )
    }

    act(() => root.render(<Harness />))
    const row = checkbox(1)
    act(() => row.click())
    expect(checkEligibility).toHaveBeenCalledWith(friend.email)
    expect(row.getAttribute("aria-busy")).toBe("true")
    expect(row.getAttribute("aria-checked")).toBe("false")

    await act(async () => confirmEligibility())
    expect(checkbox(1)).toBe(row)
    expect(row.getAttribute("aria-checked")).toBe("true")

    act(() => row.click())
    expect(checkbox(1)).toBe(row)
    expect(row.getAttribute("aria-checked")).toBe("false")
  })

  it("keeps a friend unchecked and displays the eligibility error", async () => {
    render({ onAddLearner: vi.fn(async () => ({ success: false, message: "Already enrolled" })) })

    await act(async () => checkbox(1).click())

    expect(checkbox(1).getAttribute("aria-checked")).toBe("false")
    expect(checkbox(1).disabled).toBe(false)
    expect(container.querySelector('[role="alert"]').textContent).toBe("Already enrolled")
  })

  it("accepts an email when there are no friends and allows an added non-friend to be unchecked", async () => {
    const onAddLearner = vi.fn(async () => ({ success: true }))
    const onRemoveLearner = vi.fn()
    const props = { friendsList: [], showNoFriends: true, onAddLearner, onRemoveLearner }
    render(props)

    const input = container.querySelector("input")
    expect(input.getAttribute("aria-label")).toBe(tc.emailPlaceholder)
    expect(container.textContent).toContain(tc.noFriends)
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set

    act(() => {
      setValue.call(input, friend.email)
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await act(async () => {
      container.querySelector(`button[aria-label="${tc.addLearner}"]`).click()
    })

    expect(onAddLearner).toHaveBeenCalledWith(friend.email)
    expect(input.value).toBe("")

    render({ ...props, learners: [payer, friend] })
    expect(checkbox(1).getAttribute("aria-checked")).toBe("true")
    act(() => checkbox(1).click())
    expect(onRemoveLearner).toHaveBeenCalledWith(friend.id)
  })
})
