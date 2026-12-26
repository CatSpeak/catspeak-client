// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

const roomApi = vi.hoisted(() => ({
  freshRoom: null,
  createInviteLink: vi.fn(() => ({
    unwrap: () => Promise.resolve({ inviteToken: "signed-token" }),
  })),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => () => {},
  useParams: () => ({ lang: "vi" }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      rooms: {
        waitingScreen: {
          roomFull: "Phòng đã đủ người (tối đa {{max}}).",
          joinNow: "Tham gia ngay",
          copyLink: "Copy Link",
        },
      },
    },
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useCreateRoomInviteLinkMutation: () => [roomApi.createInviteLink],
  useGetRoomByIdQuery: () => ({ data: roomApi.freshRoom }),
}))

vi.mock("@/features/video-call/utils/roomTypeHelpers", () => ({
  isRoomHost: (room, accountId) =>
    room?.creatorId != null && String(room.creatorId) === String(accountId),
}))

vi.mock("@/shared/components/ui/Dropdown", () => ({
  default: () => <div>dropdown</div>,
}))
vi.mock("@/shared/components/ui/buttons/PillButton", () => ({
  default: ({ children, onClick, disabled, title }) => (
    <button type="button" onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  ),
}))
vi.mock("@/shared/components/ui/ProgressBar", () => ({
  default: () => <div>progress</div>,
}))
vi.mock("./ParticipantsPreview", () => ({ default: () => <div>participants</div> }))
vi.mock("./VideoPreview", () => ({ default: () => <div>video-preview</div> }))
vi.mock("./RoomInformation", () => ({
  default: ({ participantCount }) => <div>count:{participantCount}</div>,
}))
vi.mock("./EditNickName", () => ({ default: () => <div>edit-nickname</div> }))
vi.mock("./EditNicknameModal", () => ({ default: () => null }))
vi.mock("./DeviceSettingsModal", () => ({ default: () => null }))
vi.mock("@/layouts/VideoCallLayout/FullscreenOverlayShell", () => ({
  default: ({ children }) => <div>{children}</div>,
}))
vi.mock("@/features/video-call/components/VirtualBackgroundModal", () => ({
  default: () => null,
}))
vi.mock("@/shared/utils/shareUtils", () => ({ copyRoomLink: vi.fn() }))
vi.mock("@/shared/utils/isWebView", () => ({ detectWebView: () => false }))
vi.mock("@/features/video-call/utils/participantIdentity", () => ({
  filterHumanParticipants: (list) => list ?? [],
}))

import RoomLobbyScreen from "./RoomLobbyScreen"
import { copyRoomLink } from "@/shared/utils/shareUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const renderScreen = (maxParticipants) =>
  renderToStaticMarkup(
    <RoomLobbyScreen
      session={{ participants: [] }}
      room={{ name: "Room", languageType: "English" }}
      participantCount={maxParticipants}
      user={{ name: "Learner" }}
      onToggleMic={() => {}}
      onToggleCam={() => {}}
      onJoin={() => {}}
      isFull
      maxParticipants={maxParticipants}
    />,
  )

describe("ISS-79: RoomLobbyScreen room-full copy uses maxParticipants", () => {
  it("renders the dynamic max for a 2-person room", () => {
    const html = renderScreen(2)

    expect(html).toContain("tối đa 2")
    expect(html).toContain("(2/2)")
    expect(html).not.toContain("tối đa 5")
  })

  it("renders a different max for a 10-person room", () => {
    const html = renderScreen(10)

    expect(html).toContain("tối đa 10")
    expect(html).not.toContain("tối đa 5")
  })
})

describe("RC-05/RC-08: fresh room snapshot and signed invite link", () => {
  let container
  let root

  afterEach(() => {
    act(() => {
      root?.unmount()
    })
    container?.remove()
    document.body.innerHTML = ""
    roomApi.freshRoom = null
    roomApi.createInviteLink.mockClear()
    copyRoomLink.mockClear()
  })

  const renderLobby = async (overrides = {}) => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(
        <RoomLobbyScreen
          session={{ participants: [] }}
          room={{
            id: 42,
            name: "Private room",
            languageType: "English",
            creatorId: 9,
            privacy: "Private",
          }}
          participantCount={1}
          user={{ accountId: 9 }}
          onToggleMic={() => {}}
          onToggleCam={() => {}}
          onJoin={() => {}}
          maxParticipants={5}
          {...overrides}
        />,
      )
    })
  }

  it("shows the freshly fetched participant count instead of the stale prop", async () => {
    roomApi.freshRoom = { currentParticipantCount: 3 }

    await renderLobby()

    expect(container.textContent).toContain("count:3")
    expect(container.textContent).not.toContain("count:1")
  })

  it("copies a signed invite link for the room host", async () => {
    await renderLobby()

    const button = [...container.querySelectorAll("button")].find((node) =>
      node.textContent.includes("Copy Link"),
    )
    await act(async () => {
      button.click()
    })

    const call = copyRoomLink.mock.calls.at(-1)[0]
    expect(call).toMatchObject({
      isHost: true,
      requestInviteLink: expect.any(Function),
    })

    const result = await call.requestInviteLink(42)
    expect(roomApi.createInviteLink).toHaveBeenCalledWith(42)
    expect(result).toEqual({ inviteToken: "signed-token" })
  })

  it("does not treat a non-host as the invite owner", async () => {
    await renderLobby({ user: { accountId: 10 } })

    const button = [...container.querySelectorAll("button")].find((node) =>
      node.textContent.includes("Copy Link"),
    )
    await act(async () => {
      button.click()
    })

    expect(copyRoomLink.mock.calls.at(-1)[0]).toMatchObject({ isHost: false })
  })
})


describe("RC-05/RC-08: fresh participant count and signed invite link", () => {
  let container
  let root

  const mount = async ({ room, user, participantCount = 0 }) => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(
        <RoomLobbyScreen
          session={{ participants: [] }}
          room={room}
          participantCount={participantCount}
          user={user}
          onToggleMic={() => {}}
          onToggleCam={() => {}}
          onJoin={() => {}}
        />,
      )
    })
  }

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    document.body.innerHTML = ""
    roomApi.freshRoom = null
    roomApi.createInviteLink.mockClear()
    vi.mocked(copyRoomLink).mockClear()
  })

  it("prefers the live API participant count over the stale prop", async () => {
    roomApi.freshRoom = { currentParticipantCount: 3, currentParticipants: [] }

    await mount({
      room: { id: 42, name: "Room", languageType: "English" },
      user: { accountId: 9 },
      participantCount: 1,
    })

    expect(container.textContent).toContain("count:3")
  })

  it("requests a signed invite link when the host copies a private room link", async () => {
    await mount({
      room: {
        id: 42,
        name: "Private",
        languageType: "English",
        privacy: "Private",
        creatorId: 9,
      },
      user: { accountId: 9 },
    })

    const button = [...container.querySelectorAll("button")].find((node) =>
      node.textContent.includes("Copy Link"),
    )
    await act(async () => button.click())
    await act(async () => {
      await Promise.resolve()
    })

    expect(vi.mocked(copyRoomLink)).toHaveBeenCalledWith(
      expect.objectContaining({
        isHost: true,
        requestInviteLink: expect.any(Function),
      }),
    )
    expect(roomApi.createInviteLink).not.toHaveBeenCalled()
  })
})
