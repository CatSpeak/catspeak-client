// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  toastInfo: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    info: mocks.toastInfo,
  },
}))

import { useLoungeCameraPause } from "./useLoungeCameraPause"

function Harness(props) {
  useLoungeCameraPause(props)
  return null
}

describe("useLoungeCameraPause", () => {
  let container
  let root

  beforeEach(() => {
    mocks.toastInfo.mockReset()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("auto-pauses local camera on lounge entry, shows localized toast, and restores on exit", async () => {
    const localParticipant = {
      setCameraEnabled: vi.fn().mockResolvedValue(undefined),
    }
    const t = {
      rooms: {
        videoCall: {
          lounge: {
            cameraAutoPaused: "Camera auto-paused in 3D lounge.",
          },
        },
      },
    }

    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={t}
        />,
      )
    })
    expect(localParticipant.setCameraEnabled).not.toHaveBeenCalled()

    // Enter 3D Lounge while camera is ON -> auto-pause + toast
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={t}
        />,
      )
    })
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(1)
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledWith(false)
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      "Camera auto-paused in 3D lounge.",
      { id: "lounge-camera-auto-paused" },
    )

    // Auto-pause settles (camera reports false)
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={t}
        />,
      )
    })
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(1)

    // Exit 3D Lounge -> camera is restored automatically
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={t}
        />,
      )
    })
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(2)
    expect(localParticipant.setCameraEnabled).toHaveBeenLastCalledWith(true)
  })

  it("never fights user when camera is manually re-enabled inside lounge", async () => {
    const localParticipant = {
      setCameraEnabled: vi.fn().mockResolvedValue(undefined),
    }

    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={{}}
        />,
      )
    })

    // Enter lounge -> auto-paused
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={{}}
        />,
      )
    })
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledWith(false)
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      "Đã tự động tạm tắt camera trong không gian 3D để tiết kiệm băng thông. Bạn có thể bật lại bất cứ lúc nào.",
      { id: "lounge-camera-auto-paused" },
    )

    // Camera settles off
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={{}}
        />,
      )
    })

    // User manually turns camera back ON while in lounge
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={{}}
        />,
      )
    })
    // Must not re-pause camera
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(1)

    // User manually turns camera back OFF inside lounge, then exits
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={{}}
        />,
      )
    })
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={{}}
        />,
      )
    })
    // Ownership was released when user took over, so exit does NOT force cam ON
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(1)
  })

  it("does nothing when camera was already OFF before entering lounge", async () => {
    const localParticipant = {
      setCameraEnabled: vi.fn().mockResolvedValue(undefined),
    }

    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={{}}
        />,
      )
    })
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={{}}
        />,
      )
    })
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={false}
          t={{}}
        />,
      )
    })

    expect(localParticipant.setCameraEnabled).not.toHaveBeenCalled()
    expect(mocks.toastInfo).not.toHaveBeenCalled()
  })

  it("catches setCameraEnabled rejections safely and clears paused flag", async () => {
    const localParticipant = {
      setCameraEnabled: vi.fn().mockRejectedValue(new Error("camera busy")),
    }

    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={{}}
        />,
      )
    })
    await act(async () => {
      root.render(
        <Harness
          loungeVisible={true}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={{}}
        />,
      )
    })
    // Wait for rejected promise microtask to settle
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      root.render(
        <Harness
          loungeVisible={false}
          localParticipant={localParticipant}
          isCameraEnabled={true}
          t={{}}
        />,
      )
    })
    // Only the initial pause attempt happened; exit did not falsely restore
    expect(localParticipant.setCameraEnabled).toHaveBeenCalledTimes(1)
  })
})
