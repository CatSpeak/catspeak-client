// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  context: null,
  roomStateArgs: [],
  updateHighQuality: vi.fn(),
  updateSelfUnmute: vi.fn(),
  endLive: vi.fn(),
}))

vi.mock("react-redux", () => ({
  useDispatch: () => () => {},
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          general: {
            allowHighQuality: "High-quality mode (720p)",
          },
          participantList: {
            groupStudentPermissions: "Student permissions",
            groupRoomSecurity: "Room & recording",
            allowSelfUnmute: "Allow self unmute",
            allowSelfCamera: "Allow self camera",
            allowStudentShare: "Allow screen share",
            allowMemberRecording: "Allow recording",
            lockRoom: "Lock room",
            endLive: "End session",
            endLiveSuccess: "Ended",
          },
        },
      },
    },
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomStateQuery: (arg, opts) => {
    harness.roomStateArgs.push({ arg, opts })
    return { data: { settings: {} } }
  },
  useUpdateSelfUnmutePolicyMutation: () => [
    harness.updateSelfUnmute,
    { isLoading: false },
  ],
  useUpdateSelfCameraPolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdateRoomLockMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useEndLiveSessionMutation: () => [harness.endLive, { isLoading: false }],
  useUpdateStudentSharePolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdateMemberRecordingPolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdateAnnotationPolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdateGamePolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdateHighQualityPolicyMutation: () => [
    harness.updateHighQuality,
    { isLoading: false },
  ],
  useUpdateRequireApprovalPolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdateMemberPrivateAiPolicyMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
}))

import RoomPoliciesTab from "./RoomPoliciesTab"

describe("RoomPoliciesTab numeric apiRoomId", () => {
  let container
  let root

  beforeEach(() => {
    harness.roomStateArgs = []
    harness.updateHighQuality = vi.fn(() => ({ unwrap: async () => ({}) }))
    harness.updateSelfUnmute = vi.fn(() => ({ unwrap: async () => ({}) }))
    harness.endLive = vi.fn(() => ({ unwrap: async () => ({}) }))
    harness.context = {
      apiRoomId: 42,
      id: "class-42",
      room: { id: "class-42", creatorId: 7, roomType: "Class" },
      user: { accountId: 7 },
      lkRoom: { localParticipant: { publishData: vi.fn() } },
      isHost: true,
      roomHighQuality: false,
      setRoomHighQuality: vi.fn(),
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("uses numeric apiRoomId (42) for getRoomState and updateHighQualityPolicy instead of class-42", async () => {
    await act(async () => {
      root.render(<RoomPoliciesTab coHost={null} />)
    })

    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })

    const checkboxes = Array.from(
      container.querySelectorAll('input[type="checkbox"]'),
    )
    const hqCheckbox = checkboxes.at(-1)
    expect(hqCheckbox).toBeTruthy()

    await act(async () => {
      hqCheckbox.click()
      await Promise.resolve()
    })

    expect(harness.updateHighQuality).toHaveBeenCalledWith({
      id: 42,
      enabled: true,
    })
  })

  it("skips getRoomState and blocks updateHighQualityPolicy when apiRoomId is null", async () => {
    harness.context.apiRoomId = null

    await act(async () => {
      root.render(<RoomPoliciesTab coHost={null} />)
    })

    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })

    const checkboxes = Array.from(
      container.querySelectorAll('input[type="checkbox"]'),
    )
    const hqCheckbox = checkboxes.at(-1)

    await act(async () => {
      hqCheckbox.click()
      await Promise.resolve()
    })

    expect(harness.updateHighQuality).not.toHaveBeenCalled()
  })
})
