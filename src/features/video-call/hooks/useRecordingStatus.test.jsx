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

import { useRecordingStatus, computeServerClockOffsetMs } from "./useRecordingStatus"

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

  it("estimates storage growth matching 1628 kbps Egress encoding (~0.1987 MB/s)", async () => {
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

    // 1628 kbps = 203.5 KB/s ~= 0.1987 MB/s -> 100s ~= 19.87 MB
    expect(resultBox.current.totalUsedMb).toBeGreaterThanOrEqual(18)
    expect(resultBox.current.totalUsedMb).toBeLessThanOrEqual(22)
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

  it("anchors elapsed timer to recordingStartTime including HH:MM:SS formatting", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-30T05:00:05.000Z"))

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={vi.fn()}
          sessionId={100}
          options={{
            isRecordingStarter: false,
            recordingStartTime: "2026-12-30T04:58:00.000Z",
          }}
        />,
      )
    })

    expect(resultBox.current.elapsedSeconds).toBe(125)
    expect(resultBox.current.formattedTime).toBe("02:05")

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={vi.fn()}
          sessionId={100}
          options={{
            isRecordingStarter: false,
            recordingStartTime: "2026-12-30T04:00:00.000Z",
          }}
        />,
      )
    })

    expect(resultBox.current.elapsedSeconds).toBe(3605)
    expect(resultBox.current.formattedTime).toBe("01:00:05")
  })

  it("disables auto-stop and quota warnings when server marks session isClassExempt/isUnlimited", async () => {
    vi.useFakeTimers()
    storageState.data = {
      usedMb: 500,
      limitMb: 500,
      isClassExempt: true,
      isUnlimited: true,
    }
    const onStop = vi.fn()

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={onStop}
          sessionId={100}
          options={{
            isRecordingStarter: true,
            isClassRoom: true,
            isHost: true,
          }}
        />,
      )
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })

    expect(resultBox.current.isClassExempt).toBe(true)
    expect(resultBox.current.isDanger).toBe(false)
    expect(resultBox.current.isWarning).toBe(false)
    expect(resultBox.current.totalUsedMb).toBe(0)
    expect(onStop).not.toHaveBeenCalled()
  })

  it("grants pre-storage class exemption only to class host/Record co-host, never visiting teacher alone", async () => {
    await act(async () => {
      root.render(
        <Harness
          isRecording={false}
          onStopRecording={vi.fn()}
          sessionId={100}
          options={{
            isRecordingStarter: false,
            isClassRoom: true,
            isHost: false,
            canSharedRecord: false,
          }}
        />,
      )
    })
    expect(resultBox.current.isClassExempt).toBe(false)

    await act(async () => {
      root.render(
        <Harness
          isRecording={false}
          onStopRecording={vi.fn()}
          sessionId={100}
          options={{
            isRecordingStarter: false,
            isClassRoom: true,
            isHost: false,
            canSharedRecord: true,
          }}
        />,
      )
    })
    expect(resultBox.current.isClassExempt).toBe(true)
  })

  it("calibrates elapsed timer using serverClockOffsetMs to absorb client clock skew", async () => {
    vi.useFakeTimers()
    // Local device clock is 45 seconds ahead of server clock.
    vi.setSystemTime(new Date("2026-12-30T05:01:00.000Z"))
    const offsetMs = computeServerClockOffsetMs(
      "2026-12-30T05:00:15.000Z",
      Date.now(),
    )
    expect(offsetMs).toBe(-45_000)
    expect(computeServerClockOffsetMs(null, Date.now())).toBe(0)

    await act(async () => {
      root.render(
        <Harness
          isRecording={true}
          onStopRecording={vi.fn()}
          sessionId={100}
          options={{
            isRecordingStarter: false,
            recordingStartTime: "2026-12-30T05:00:00.000Z",
            serverClockOffsetMs: offsetMs,
          }}
        />,
      )
    })

    expect(resultBox.current.elapsedSeconds).toBe(15)
    expect(resultBox.current.formattedTime).toBe("00:15")
  })
})
