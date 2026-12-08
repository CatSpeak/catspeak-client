// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("../VideoTile", () => ({
  default: ({ participant, compact }) => (
    <div
      data-testid="video-tile"
      data-identity={participant?.identity}
      data-compact={compact ? "true" : "false"}
    />
  ),
}))

vi.mock("../ScreenShareTile", () => ({
  default: () => <div data-testid="screen-tile" />,
}))

import PiPLayout from "./PiPLayout"

const localParticipant = {
  identity: "me",
  name: "Me",
  isLocal: true,
  participant: { identity: "me", isLocal: true },
}
const remoteParticipant = {
  identity: "other",
  name: "Other",
  isLocal: false,
}

let container
let root

beforeEach(() => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe("PiPLayout compact PiP tile", () => {
  it("renders the small floating PiP tile with compact=true", () => {
    act(() => {
      root.render(
        <PiPLayout
          spotlightItem={null}
          screenShareTracks={[]}
          participants={[remoteParticipant, localParticipant]}
          handleTileClick={() => {}}
        />,
      )
    })

    const tiles = Array.from(
      container.querySelectorAll('[data-testid="video-tile"]'),
    )
    expect(tiles).toHaveLength(2)

    const compactTiles = tiles.filter(
      (tile) => tile.getAttribute("data-compact") === "true",
    )
    expect(compactTiles).toHaveLength(1)
    // The local participant is the floating PiP tile.
    expect(compactTiles[0].getAttribute("data-identity")).toBe("me")

    const mainTile = tiles.find(
      (tile) => tile.getAttribute("data-compact") === "false",
    )
    expect(mainTile.getAttribute("data-identity")).toBe("other")
  })
})
