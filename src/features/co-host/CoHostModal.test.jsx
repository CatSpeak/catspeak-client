// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? (
      <div data-testid="cohost-modal">
        {typeof title === "string" ? <h2>{title}</h2> : title}
        <div>{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}))

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set(["initial", "animate", "exit", "transition", "whileHover", "whileTap"])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(Object.entries(props).filter(([k]) => !MOTION_KEYS.has(k)))
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    useReducedMotion: () => false,
    motion: new Proxy(
      {},
      {
        get: (_, key) => createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

import CoHostModal from "./CoHostModal"
import {
  CO_HOST_ALL,
  CO_HOST_PERMISSIONS,
  CO_HOST_PERMISSION_LABELS,
  CO_HOST_PERMISSION_LABELS_ROOM,
} from "./constants"

let mounted = null

const renderCoHostModal = async (props) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<CoHostModal {...props} />)
  })
  mounted = { container, root }
  return container
}

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

const CANDIDATES = [{ accountId: 42, name: "An Nguyen", email: "an@catspeak.test" }]
const AI_SUMMARY_LABEL_ROOM = CO_HOST_PERMISSION_LABELS_ROOM[CO_HOST_PERMISSIONS.AI_SUMMARY]
const AI_SUMMARY_LABEL_CLASS = CO_HOST_PERMISSION_LABELS[CO_HOST_PERMISSIONS.AI_SUMMARY]

describe("CoHostModal ai_summary roomType gating", () => {
  it('shows ai_summary permission as selectable when roomType="room" and submits it', async () => {
    const onSubmit = vi.fn()
    const container = await renderCoHostModal({
      open: true,
      onClose: vi.fn(),
      roomName: "English Coffee Room",
      roomType: "room",
      candidates: CANDIDATES,
      initialAccountId: 42,
      initialPermissions: [],
      onSubmit,
    })

    expect(container.textContent).toContain("(0/20 quyền)")
    const aiSummaryCheckbox = Array.from(container.querySelectorAll('button[role="checkbox"]')).find(
      (btn) => btn.textContent.includes(AI_SUMMARY_LABEL_ROOM),
    )
    expect(aiSummaryCheckbox).toBeDefined()
    expect(aiSummaryCheckbox.getAttribute("aria-checked")).toBe("false")

    await act(async () => aiSummaryCheckbox.click())
    expect(aiSummaryCheckbox.getAttribute("aria-checked")).toBe("true")
    expect(container.textContent).toContain("(1/20 quyền)")

    const submitBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent.includes("Phân công Co-host"),
    )
    expect(submitBtn).toBeDefined()
    expect(submitBtn.disabled).toBe(false)
    await act(async () => submitBtn.click())

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({
      coHostAccountId: 42,
      permissions: [CO_HOST_PERMISSIONS.AI_SUMMARY],
    })
  })

  it('hides ai_summary permission when roomType="class" and strips it from Preset ALL and initialPermissions on submit', async () => {
    const onSubmit = vi.fn()
    const container = await renderCoHostModal({
      open: true,
      onClose: vi.fn(),
      roomName: "IELTS Class 101",
      roomType: "class",
      candidates: CANDIDATES,
      initialAccountId: 42,
      initialPermissions: [CO_HOST_PERMISSIONS.MIC_TOGGLE, CO_HOST_PERMISSIONS.AI_SUMMARY],
      onSubmit,
    })

    // ai_summary is hidden and stripped from initialPermissions
    expect(container.textContent).not.toContain(AI_SUMMARY_LABEL_CLASS)
    expect(container.textContent).not.toContain(AI_SUMMARY_LABEL_ROOM)
    expect(container.textContent).toContain("(1/19 quyền)")

    // Select Preset ALL -> only 19 permissions allowed in class, excluding ai_summary
    const selectAllPresetBtn = Array.from(container.querySelectorAll("button[aria-pressed]")).find(
      (btn) => btn.textContent.includes("Chọn tất cả"),
    )
    expect(selectAllPresetBtn).toBeDefined()
    await act(async () => selectAllPresetBtn.click())

    expect(container.textContent).toContain("(19/19 quyền)")

    const submitBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent.includes("Phân công Co-host"),
    )
    expect(submitBtn).toBeDefined()
    expect(submitBtn.disabled).toBe(false)
    await act(async () => submitBtn.click())

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const submitted = onSubmit.mock.calls[0][0]
    expect(submitted.coHostAccountId).toBe(42)
    expect(submitted.permissions).toHaveLength(CO_HOST_ALL.length - 1)
    expect(submitted.permissions).not.toContain(CO_HOST_PERMISSIONS.AI_SUMMARY)
  })
})
