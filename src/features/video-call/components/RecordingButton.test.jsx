// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const toastMock = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: toastMock,
}))

const callState = vi.hoisted(() => ({ current: {} }))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => callState.current,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      recordings: {
        errors: {
          noMedia:
            "Please turn on your camera, microphone, or share your screen before recording.",
        },
      },
      rooms: { videoCall: { controls: {} } },
    },
  }),
}))

import RecordingButton from "./RecordingButton"

let mounted = null

const renderButton = async (handleToggleRecording, overrides = {}) => {
  callState.current = {
    isRecording: false,
    isTogglingRecording: false,
    hasPersonalRecordPrivilege: true,
    handleToggleRecording,
    recordingStatus: null,
    micOn: false,
    cameraOn: false,
    isLocalScreenShare: false,
    ...overrides,
  }
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<RecordingButton />)
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  toastMock.error.mockClear()
  toastMock.success.mockClear()
  mounted = null
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

// RC-10: clicking Record with mic, camera and screen share all off must show
// clear guidance instead of silently doing nothing.
describe("RecordingButton media edge case", () => {
  it("shows the noMedia guidance when every media source is off", async () => {
    const handleToggleRecording = vi.fn()
    const { container } = await renderButton(handleToggleRecording)

    await act(async () => container.querySelector("button").click())

    expect(handleToggleRecording).not.toHaveBeenCalled()
    expect(toastMock.error).toHaveBeenCalledWith(
      expect.stringContaining("camera"),
    )
  })

  it("starts recording when the microphone is on", async () => {
    const handleToggleRecording = vi.fn()
    const { container } = await renderButton(handleToggleRecording, {
      micOn: true,
    })

    await act(async () => container.querySelector("button").click())

    expect(toastMock.error).not.toHaveBeenCalled()
    expect(handleToggleRecording).toHaveBeenCalledTimes(1)
  })

  it("hides Pro lock badge and MB quota bar when isClassExempt is true, keeping them for personal recordings", async () => {
    await renderButton(vi.fn(), {
      isRecording: false,
      hasPersonalRecordPrivilege: false,
      isClassExempt: false,
    })
    expect(
      mounted.container.querySelector('[data-testid="recording-pro-lock-badge"]'),
    ).not.toBeNull()

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    await renderButton(vi.fn(), {
      isRecording: false,
      hasPersonalRecordPrivilege: false,
      isClassExempt: true,
    })
    expect(
      mounted.container.querySelector('[data-testid="recording-pro-lock-badge"]'),
    ).toBeNull()

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    await renderButton(vi.fn(), {
      isRecording: true,
      isClassExempt: true,
      recordingStatus: {
        formattedTime: "01:23",
        totalUsedMb: 0,
        limitMb: null,
        usagePercent: 0,
        isDanger: false,
        isWarning: false,
      },
    })
    expect(
      mounted.container.querySelector('[data-testid="recording-class-unlimited"]'),
    ).not.toBeNull()
    expect(mounted.container.textContent).not.toContain("0.0MB")
  })
})
