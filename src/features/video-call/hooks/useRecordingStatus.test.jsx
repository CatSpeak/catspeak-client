// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const storageState = vi.hoisted(() => ({
  data: { usedMb: 0, limitMb: 2048 },
  lastSkip: null,
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetStorageQuery: (_arg, opts) => {
    storageState.lastSkip = opts?.skip ?? false
    return { data: opts?.skip ? undefined : storageState.data }
  },
}))

vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
}))

import { useRecordingStatus } from "./useRecordingStatus"

describe("Bug 3 recording quota estimation & auto-stop guards — useRecordingStatus", () => {
  let container
  let root
  const resultBox = { current: null }

  function Harness({ isRecording, onStopRecording, sessionId, options }) {
    const status = useRecordingStatus(
      isRecording,
      onStopRecording,
      sessionId,
      options,
    )
    React.useEffect(() => {
      resultBox.current = status
    })
    return null
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    storageState.data = { usedMb: 0, limitMb: 2048 }
    storageState.lastSkip = null
    resultBox.current = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("estimates storage growth matching 2628 kbps Egress encoding (~0.3208 MB/s)", async () => {
    vi.useFakeTimers()
    const onStop = vi.fn()

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={onStop}
          sessionId={100}
          options={{ isRecordingStarter: true }}
        />,
      )
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100_000)
    })

    // 2628 kbps = 328.5 KB/s ~= 0.3208 MB/s -> 100s ~= 32.08 MB
    expect(resultBox.current.totalUsedMb).toBeGreaterThanOrEqual(30)
    expect(resultBox.current.totalUsedMb).toBeLessThanOrEqual(35)
    expect(onStop).not.toHaveBeenCalled()
  })

  it("does NOT trigger auto-stop or query personal quota for non-starter participants", async () => {
    vi.useFakeTimers()
    storageState.data = { usedMb: 500, limitMb: 500 }
    const onStop = vi.fn()

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={onStop}
          sessionId={100}
          options={{ isRecordingStarter: false }}
        />,
      )
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })

    expect(storageState.lastSkip).toBe(true)
    expect(onStop).not.toHaveBeenCalled()
  })

  it("fires onStopRecording at most ONCE when quota limit is reached across multiple ticks", async () => {
    vi.useFakeTimers()
    storageState.data = { usedMb: 200, limitMb: 200 }
    const onStop = vi.fn()

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={() => onStop()}
          sessionId={100}
          options={{ isRecordingStarter: true }}
        />,
      )
    })

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={() => onStop()}
          sessionId={100}
          options={{ isRecordingStarter: true }}
        />,
      )
      await vi.advanceTimersByTimeAsync(4_000)
    })

    expect(onStop).toHaveBeenCalledTimes(1)
  })
})
