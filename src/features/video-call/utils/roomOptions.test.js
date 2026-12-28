import { describe, expect, it } from "vitest"
import {
  FAST_RECONNECT_DELAYS_MS,
  buildRoomOptions,
  createFastReconnectPolicy,
} from "./roomOptions"

describe("Fast-Start reconnect policy", () => {
  it("returns the fast retry delay sequence then null on invalid or exhausted retry counts", () => {
    const policy = createFastReconnectPolicy()

    expect(FAST_RECONNECT_DELAYS_MS).toEqual([
      0, 300, 1000, 2000, 4000, 7000,
    ])

    for (let retryCount = 0; retryCount < FAST_RECONNECT_DELAYS_MS.length; retryCount += 1) {
      expect(policy.nextRetryDelayInMs({ retryCount })).toBe(
        FAST_RECONNECT_DELAYS_MS[retryCount],
      )
    }

    expect(
      policy.nextRetryDelayInMs({ retryCount: FAST_RECONNECT_DELAYS_MS.length }),
    ).toBeNull()
    expect(policy.nextRetryDelayInMs({ retryCount: -1 })).toBeNull()
    expect(policy.nextRetryDelayInMs({ retryCount: 1.5 })).toBeNull()
    expect(policy.nextRetryDelayInMs({ retryCount: Number.NaN })).toBeNull()
    expect(policy.nextRetryDelayInMs()).toBe(0)
  })

  it("attaches reconnectPolicy to buildRoomOptions", () => {
    const options = buildRoomOptions({})

    expect(options.reconnectPolicy).toBeDefined()
    expect(
      typeof options.reconnectPolicy.nextRetryDelayInMs,
    ).toBe("function")
    expect(options.reconnectPolicy.nextRetryDelayInMs({ retryCount: 0 })).toBe(0)
    expect(options.reconnectPolicy.nextRetryDelayInMs({ retryCount: 3 })).toBe(
      2000,
    )
  })
})
