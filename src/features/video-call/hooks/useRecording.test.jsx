// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  user: { accountId: 50, accountType: "Teacher", isPro: false },
  startRecording: vi.fn(),
  stopRecording: vi.fn(),
  startTask: vi.fn(),
  toastCalls: [],
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  navigate: vi.fn(),
  dispatch: vi.fn(),
  hasFeature: vi.fn(() => false),
}))

vi.mock("react-redux", () => ({
  useDispatch: () => harness.dispatch,
  useSelector: (selector) => selector({ auth: { user: harness.user } }),
}))

vi.mock("react-hot-toast", () => {
  const fn = (renderer, opts) => {
    harness.toastCalls.push({ renderer, opts })
    return "toast-id"
  }
  fn.error = (...args) => harness.toastError(...args)
  fn.success = (...args) => harness.toastSuccess(...args)
  fn.dismiss = vi.fn()
  return { toast: fn, default: fn }
})

vi.mock("@/store/api/recordingsApi", () => ({
  useStartRecordingMutation: () => [harness.startRecording],
  useStopRecordingMutation: () => [harness.stopRecording],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/features/video-call/hooks/useNavigateRef", () => ({
  getNavigate: () => harness.navigate,
}))

vi.mock("@/shared/hooks/useGlobalTask.jsx", () => ({
  useGlobalTask: () => ({ startTask: harness.startTask }),
}))

vi.mock("@/shared/hooks/usePlanFeatures", () => ({
  usePlanFeatures: () => ({
    hasFeature: harness.hasFeature,
    isPro: false,
    isLoading: false,
  }),
}))

import { useRecording } from "./useRecording"

describe("useRecording class privilege & post-stop routing", () => {
  let container
  let root
  const resultBox = { current: null }

  function Harness({ lkRoom, syncState }) {
    const res = useRecording(lkRoom, syncState)
    React.useEffect(() => {
      resultBox.current = res
    })
    return null
  }

  const mountHook = (lkRoom, syncState) => {
    act(() => {
      root.render(<Harness lkRoom={lkRoom} syncState={syncState} />)
    })
    return resultBox.current
  }

  beforeEach(() => {
    harness.user = { accountId: 50, accountType: "Teacher", isPro: false }
    harness.startRecording = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          egressId: "EG_1",
          createdAt: "2026-12-30T03:00:00.000Z",
        }),
    }))
    harness.stopRecording = vi.fn(() => ({
      unwrap: () => Promise.resolve({}),
    }))
    harness.startTask.mockClear()
    harness.toastCalls = []
    harness.toastError.mockClear()
    harness.toastSuccess.mockClear()
    harness.navigate.mockClear()
    harness.dispatch.mockClear()
    harness.hasFeature = vi.fn(() => false)

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("denies visiting non-owner teacher without Record permission or Pro, and allows owning host or Record co-host", () => {
    const visiting = mountHook(
      { name: "class-42" },
      {
        isRecording: false,
        room: { id: "class-42", roomType: "Class", isClassRoom: true, classId: 42 },
        isHost: false,
        accountId: 50,
        coHost: null,
      },
    )
    expect(visiting.hasPersonalRecordPrivilege).toBe(false)
    expect(visiting.hasRecordPrivilege).toBe(false)

    const owner = mountHook(
      { name: "class-42" },
      {
        isRecording: false,
        room: { id: "class-42", roomType: "Class", isClassRoom: true, classId: 42 },
        isHost: true,
        accountId: 50,
        coHost: null,
      },
    )
    expect(owner.hasPersonalRecordPrivilege).toBe(false)
    expect(owner.hasRecordPrivilege).toBe(true)

    const coHostWithRecord = mountHook(
      { name: "class-42" },
      {
        isRecording: false,
        room: { id: "class-42", roomType: "Class", isClassRoom: true, classId: 42 },
        isHost: false,
        accountId: 50,
        coHost: { coHostAccountId: 50, permissions: ["record"] },
      },
    )
    expect(coHostWithRecord.hasRecordPrivilege).toBe(true)
  })

  it("routes post-stop toast action to class recordings tab in class rooms and workspace recordings otherwise", async () => {
    const classHook = mountHook(
      { name: "class-42" },
      {
        isRecording: true,
        egressId: "EG_CLASS",
        setEgressId: vi.fn(),
        setIsRecording: vi.fn(),
        setStartedByAccountId: vi.fn(),
        setRecordingStartTime: vi.fn(),
        room: { id: "class-42", roomType: "Class", isClassRoom: true, classId: 42 },
        isHost: true,
        accountId: 50,
      },
    )

    await act(async () => {
      await classHook.confirmStopRecording()
    })

    const classToastRenderer = harness.toastCalls.at(-1).renderer
    const toastHost = document.createElement("div")
    document.body.appendChild(toastHost)
    const toastRoot = createRoot(toastHost)
    act(() => {
      toastRoot.render(classToastRenderer({ id: "t-1" }))
    })
    act(() => {
      toastHost.querySelector("button").click()
    })
    expect(harness.navigate).toHaveBeenCalledWith(
      "/workspace/courses/class/42?tab=recordings",
    )
    act(() => toastRoot.unmount())
    toastHost.remove()

    harness.navigate.mockClear()
    const personalHook = mountHook(
      { name: "custom-7" },
      {
        isRecording: true,
        egressId: "EG_CUSTOM",
        setEgressId: vi.fn(),
        setIsRecording: vi.fn(),
        setStartedByAccountId: vi.fn(),
        setRecordingStartTime: vi.fn(),
        room: { id: 7, roomType: "Custom" },
        isHost: true,
        accountId: 50,
      },
    )

    await act(async () => {
      await personalHook.confirmStopRecording()
    })
    const personalToastRenderer = harness.toastCalls.at(-1).renderer
    const toastHost2 = document.createElement("div")
    document.body.appendChild(toastHost2)
    const toastRoot2 = createRoot(toastHost2)
    act(() => {
      toastRoot2.render(personalToastRenderer({ id: "t-2" }))
    })
    act(() => {
      toastHost2.querySelector("button").click()
    })
    expect(harness.navigate).toHaveBeenCalledWith("/workspace/recordings")
    act(() => toastRoot2.unmount())
    toastHost2.remove()
  })

  it("allows starting recording with zero published tracks (Teams-style)", async () => {
    const setEgressId = vi.fn()
    const setIsRecording = vi.fn()
    const setRecordingClockOffsetMs = vi.fn()
    harness.startRecording = vi.fn(() => ({
      unwrap: () =>
        Promise.resolve({
          egressId: "EG_ZERO_MEDIA",
          createdAt: "2026-12-30T03:00:00.000Z",
          serverNow: "2026-12-30T03:00:05.000Z",
        }),
    }))

    const hook = mountHook(
      {
        name: "class-42",
        localParticipant: { identity: "50", trackPublications: new Map() },
        remoteParticipants: new Map(),
      },
      {
        isRecording: false,
        setEgressId,
        setIsRecording,
        setStartedByAccountId: vi.fn(),
        setRecordingStartTime: vi.fn(),
        setRecordingClockOffsetMs,
        sessionId: 42,
        room: { id: "class-42", roomType: "Class", isClassRoom: true, classId: 42 },
        isHost: true,
        accountId: 50,
      },
    )

    await act(async () => {
      await hook.handleToggleRecording()
    })

    expect(harness.startRecording).toHaveBeenCalledWith({
      roomName: "class-42",
      sessionId: 42,
    })
    expect(setEgressId).toHaveBeenCalledWith("EG_ZERO_MEDIA")
    expect(setIsRecording).toHaveBeenCalledWith(true)
    expect(setRecordingClockOffsetMs).toHaveBeenCalledTimes(1)
    expect(harness.toastError).not.toHaveBeenCalled()
  })

  it("routes post-stop toast to class destination when roomType is Class even without isClassRoom flag", async () => {
    const classHook = mountHook(
      { name: "class-99" },
      {
        isRecording: true,
        egressId: "EG_CLASS_99",
        setEgressId: vi.fn(),
        setIsRecording: vi.fn(),
        setStartedByAccountId: vi.fn(),
        setRecordingStartTime: vi.fn(),
        room: { id: "class-99", roomType: "Class" },
        isHost: true,
        accountId: 50,
      },
    )

    await act(async () => {
      await classHook.confirmStopRecording()
    })

    const toastRenderer = harness.toastCalls.at(-1).renderer
    const toastHost = document.createElement("div")
    document.body.appendChild(toastHost)
    const toastRoot = createRoot(toastHost)
    act(() => {
      toastRoot.render(toastRenderer({ id: "t-class-99" }))
    })
    act(() => {
      toastHost.querySelector("button").click()
    })
    expect(harness.navigate).toHaveBeenCalledWith(
      "/workspace/courses/class/99?tab=recordings",
    )
    act(() => toastRoot.unmount())
    toastHost.remove()
  })
})
