// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const queryState = vi.hoisted(() => ({ current: null }))

vi.mock("@/store/api/roomsApi", () => ({
  useGetSpeakingStatsQuery: () => queryState.current,
}))

vi.mock("@/features/video-call/utils/participantIdentity", () => ({
  isNonHumanParticipant: () => false,
}))

import { isSpeakingStatsNotFound, useSpeakingStats } from "./useSpeakingStats"

const emptyQuery = () => ({
  data: undefined,
  fulfilledTimeStamp: undefined,
  isLoading: false,
  isFetching: false,
  isError: false,
  error: undefined,
  refetch: vi.fn(),
})

describe("F15: speaking stats 404 is an empty state", () => {
  it("recognizes RTK Query 404 statuses", () => {
    expect(isSpeakingStatsNotFound({ status: 404 })).toBe(true)
    expect(isSpeakingStatsNotFound({ originalStatus: 404 })).toBe(true)
  })

  it("recognizes the structured ROOM_NOT_FOUND payload", () => {
    expect(isSpeakingStatsNotFound({ data: { errorCode: "ROOM_NOT_FOUND" } })).toBe(true)
    expect(isSpeakingStatsNotFound({ data: { detail: { errorCode: "ROOM_NOT_FOUND" } } })).toBe(true)
  })

  it("does not treat other failures as an empty state", () => {
    expect(isSpeakingStatsNotFound({ status: 500 })).toBe(false)
    expect(isSpeakingStatsNotFound(undefined)).toBe(false)
  })

  describe("useSpeakingStats", () => {
    let container
    let root
    let latest

    const Probe = () => {
      latest = useSpeakingStats({ name: "room-1" }, 1)
      return null
    }

    beforeEach(() => {
      latest = null
      container = document.createElement("div")
      document.body.appendChild(container)
      root = createRoot(container)
    })

    afterEach(() => {
      act(() => root.unmount())
      container.remove()
    })

    const renderWith = async (state) => {
      queryState.current = { ...emptyQuery(), ...state }
      await act(async () => {
        root.render(React.createElement(Probe))
      })
      return latest
    }

    it("returns a clean empty state for 404 ROOM_NOT_FOUND", async () => {
      const result = await renderWith({
        isError: true,
        error: { status: 404, data: { detail: { errorCode: "ROOM_NOT_FOUND" } } },
      })

      expect(result.isError).toBe(false)
      expect(result.raw).toBeNull()
      expect(result.participantsList).toEqual([])
      expect(result.hasAnySpeechData).toBe(false)
    })

    it("keeps real failures visible for 500 responses", async () => {
      const result = await renderWith({
        isError: true,
        error: { status: 500 },
      })

      expect(result.isError).toBe(true)
    })
  })
})
