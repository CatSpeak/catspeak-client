// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const motionPropsLog = vi.hoisted(() => [])

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal()
  const ReactMod = await import("react")
  return {
    ...actual,
    useReducedMotion: () => false,
    AnimatePresence: ({ children }) => ReactMod.createElement(ReactMod.Fragment, null, children),
    motion: {
      div: ({ layout, children, ...rest }) => {
        motionPropsLog.push(layout)
        return ReactMod.createElement("div", { "data-layout": String(layout), ...rest }, children)
      },
    },
  }
})

vi.mock("@/features/video-call/hooks/useGridParticipants", () => ({
  useGridParticipants: (allItems) => ({
    visibleItems: allItems,
    overflowItems: [],
    overflowCount: 0,
  }),
}))

vi.mock("@/features/video-call/hooks/useParticipantConnectionQualities", () => ({
  useParticipantConnectionQualities: () => ({}),
}))

vi.mock("../VideoTile", () => ({
  default: ({ participant }) => (
    <div data-testid={`tile-${participant.identity}`} />
  ),
}))

vi.mock("../ScreenShareTile", () => ({
  default: () => <div data-testid="screen-tile" />,
}))

vi.mock("../OverflowTile", () => ({
  default: () => <div data-testid="overflow-tile" />,
}))

import NormalVideoLayout from "./NormalVideoLayout"

const makeParticipants = (count) =>
  Array.from({ length: count }, (_, i) => ({
    identity: `p-${i + 1}`,
    name: `User ${i + 1}`,
  }))

describe("NormalVideoLayout layout animation gating", () => {
  let container
  let root
  let origHardwareConcurrency

  beforeEach(() => {
    motionPropsLog.length = 0
    origHardwareConcurrency = Object.getOwnPropertyDescriptor(
      navigator,
      "hardwareConcurrency",
    )
    Object.defineProperty(navigator, "hardwareConcurrency", {
      configurable: true,
      get: () => 8,
    })
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    if (origHardwareConcurrency) {
      Object.defineProperty(
        navigator,
        "hardwareConcurrency",
        origHardwareConcurrency,
      )
    }
    act(() => root.unmount())
    container.remove()
  })

  it("enables layout animation when totalItems < 4 on >4 core CPU", () => {
    act(() => {
      root.render(
        <NormalVideoLayout
          screenShareTracks={[]}
          participants={makeParticipants(3)}
          handleTileClick={vi.fn()}
          totalItems={3}
          maxTiles={9}
        />,
      )
    })

    expect(motionPropsLog.length).toBe(3)
    expect(motionPropsLog.every((v) => v === true)).toBe(true)
  })

  it("disables layout animation when totalItems >= 4", () => {
    act(() => {
      root.render(
        <NormalVideoLayout
          screenShareTracks={[]}
          participants={makeParticipants(4)}
          handleTileClick={vi.fn()}
          totalItems={4}
          maxTiles={9}
        />,
      )
    })

    expect(motionPropsLog.length).toBe(4)
    expect(motionPropsLog.every((v) => v === false)).toBe(true)
  })

  it("disables layout animation on <=4 core CPUs even with < 4 tiles", () => {
    Object.defineProperty(navigator, "hardwareConcurrency", {
      configurable: true,
      get: () => 4,
    })

    act(() => {
      root.render(
        <NormalVideoLayout
          screenShareTracks={[]}
          participants={makeParticipants(2)}
          handleTileClick={vi.fn()}
          totalItems={2}
          maxTiles={9}
        />,
      )
    })

    expect(motionPropsLog.every((v) => v === false)).toBe(true)
  })
})
