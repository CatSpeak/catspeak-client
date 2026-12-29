// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const callState = vi.hoisted(() => ({ current: {} }))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => callState.current,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          jamboard: {
            title: "Jamboard",
            pageIndicator: "{{current}} / {{total}}",
            addPage: "Add page",
            background: "Background",
            bgScreen: "Live screen",
            bgChalkboard: "Chalkboard",
            bgBlank: "Blank",
            snapScreenBtn: "Snap to board",
            noScreenShareTitle: "No screen share is active",
            startScreenShareBtn: "Share screen",
            lockedByHost: "Host locked editing (View-only)",
            toolSticky: "Sticky note",
            stickyModalTitle: "Sticky note",
            stickyPlaceholder: "Type note...",
            save: "Save",
            cancel: "Cancel",
          },
        },
      },
    },
  }),
}))

import JamboardTile from "./JamboardTile"

const createMockJamboard = (overrides = {}) => ({
  currentPage: {
    id: "page-1",
    background: "blank",
    items: [
      {
        id: "st-1",
        kind: "sticky",
        stickyColor: "#fef08a",
        text: "Existing note",
        x: 0.1,
        y: 0.1,
        authorId: "1",
        authorName: "Host",
      },
    ],
  },
  currentPageIndex: 0,
  pages: [{ id: "page-1", background: "blank", items: [] }],
  isFollowingLivePage: true,
  boardLocked: false,
  liveStrokes: [],
  draftShape: null,
  lasers: [],
  authorId: "1",
  canEditJamboard: true,
  canModerateJamboard: true,
  isPeerCollaborativeRoom: false,
  canCloseJamboard: true,
  canManagePages: true,
  canToggleLock: true,
  setBoardLocked: vi.fn(),
  addPage: vi.fn(),
  deletePage: vi.fn(),
  selectPage: vi.fn(),
  syncToLivePage: vi.fn(),
  setPageBackground: vi.fn(),
  beginStroke: vi.fn(),
  extendStroke: vi.fn(),
  endStroke: vi.fn(),
  beginShape: vi.fn(),
  extendShape: vi.fn(),
  endShape: vi.fn(),
  commitText: vi.fn(),
  upsertSticky: vi.fn(),
  moveSticky: vi.fn(),
  deleteSticky: vi.fn(),
  sendLaserMove: vi.fn(),
  eraseAt: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  clearScope: vi.fn(),
  exportCurrentPage: vi.fn(),
  snapScreenShareToJamboard: vi.fn(),
  isSnappingScreen: false,
  minimizeJamboard: vi.fn(),
  closeJamboard: vi.fn(),
  ...overrides,
})

let mounted = null

const renderTile = async (props, jamboard, extraCallState = {}) => {
  callState.current = { jamboard, ...extraCallState }
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<JamboardTile {...props} />)
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  mounted = null
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    rect: vi.fn(),
    ellipse: vi.fn(),
    quadraticCurveTo: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 40 })),
  }))
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("JamboardTile", () => {
  it("renders main toolbar, supports page add, chalkboard switch, and sticky creation", async () => {
    const jb = createMockJamboard()
    const { container } = await renderTile({ isMain: true }, jb)

    expect(container.querySelector('[role="toolbar"]')).not.toBeNull()

    // Add page
    await act(async () => {
      container.querySelector('button[aria-label="Add page"]').click()
    })
    expect(jb.addPage).toHaveBeenCalledTimes(1)

    // Switch background to chalkboard
    await act(async () => {
      container.querySelector('button[aria-label="Background"]').click()
    })
    const chalkboardItem = [...container.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent.includes("Chalkboard"),
    )
    await act(async () => chalkboardItem.click())
    expect(jb.setPageBackground).toHaveBeenCalledWith("chalkboard", "page-1")

    // Open sticky modal and save a note
    await act(async () => {
      container.querySelector('button[aria-label="Sticky note"]').click()
    })
    const textarea = container.querySelector('[role="dialog"] textarea')
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      ).set
      setter.call(textarea, "Vocab: hello")
      textarea.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await act(async () => {
      ;[...container.querySelectorAll('[role="dialog"] button')]
        .find((b) => b.textContent.trim() === "Save")
        .click()
    })
    expect(jb.upsertSticky).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Vocab: hello" }),
    )
  })

  it("shows read-only banner when locked and member cannot edit", async () => {
    const jb = createMockJamboard({
      canEditJamboard: false,
      boardLocked: true,
      canModerateJamboard: false,
    })
    const { container } = await renderTile({ isMain: true }, jb)

    expect(container.querySelector('[role="toolbar"]')).toBeNull()
    expect(container.textContent).toContain("Host locked editing (View-only)")
  })

  it("renders compact clickable preview in sidebar mode", async () => {
    const onClick = vi.fn()
    const jb = createMockJamboard()
    const { container } = await renderTile({ isMain: false, onClick }, jb)

    expect(container.textContent).toContain("Jamboard · 1 / 1")
    await act(async () => {
      container.querySelector('[role="button"]').click()
    })
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it("shows live screen background option, empty-state CTA, and snap button when screen sharing", async () => {
    const origW = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth")
    const origH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight")
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 800 })
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 450 })

    try {
      const handleToggleScreenShare = vi.fn()
      const jb = createMockJamboard({
        currentPage: { id: "page-1", background: "screen", items: [] },
      })

      // Without active screen share -> shows empty state CTA
      const empty = await renderTile(
        { isMain: true },
        jb,
        {
          screenShareTrackRef: null,
          canShareScreen: true,
          handleToggleScreenShare,
        },
      )
      expect(empty.container.textContent).toContain("No screen share is active")
      await act(async () => {
        ;[...empty.container.querySelectorAll("button")]
          .find((b) => b.textContent.includes("Share screen"))
          .click()
      })
      expect(handleToggleScreenShare).toHaveBeenCalledTimes(1)
      await act(async () => empty.root.unmount())
      empty.container.remove()

      // With active screen share -> shows Snap button and Live screen menu option
      const active = await renderTile(
        { isMain: true },
        jb,
        {
          screenShareTrackRef: {
            publication: { trackSid: "TR_1", track: null },
            isMockScreen: false,
          },
          presenterDisplayName: "Teacher A",
        },
      )
      await act(async () => {
        active.container
          .querySelector('button[aria-label="Snap to board"]')
          .click()
      })
      expect(jb.snapScreenShareToJamboard).toHaveBeenCalledTimes(1)

      await act(async () => {
        active.container
          .querySelector('button[aria-label="Background"]')
          .click()
      })
      const liveItem = [...active.container.querySelectorAll('[role="menuitem"]')].find(
        (el) => el.textContent.includes("Live screen"),
      )
      expect(liveItem).toBeDefined()
    } finally {
      if (origW) Object.defineProperty(HTMLElement.prototype, "clientWidth", origW)
      if (origH) Object.defineProperty(HTMLElement.prototype, "clientHeight", origH)
    }
  })
})
