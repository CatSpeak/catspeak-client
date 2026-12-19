// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import CustomRoomCard from "./CustomRoomCard"

const authState = { user: { accountId: 446 } }

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        customRooms: {
          editTitle: "Chỉnh sửa",
          delete: "Xóa phòng",
          moreActions: "Thao tác",
        },
        people: "người",
      },
    },
  }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => authState,
  useGetProfileQuery: () => ({ data: null }),
}))

vi.mock("@/features/co-host/useCoHostManager", () => ({
  useCoHostManager: () => ({
    hasCoHost: false,
    isPending: false,
    assignedName: "",
    assignedAvatar: "",
    assignedInitials: "",
    setModalOpen: vi.fn(),
    setConfirmOpen: vi.fn(),
  }),
}))

vi.mock("@/features/co-host/CoHostModals", () => ({ default: () => null }))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomCoHostQuery: () => ({ data: null }),
  useAssignRoomCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateRoomCoHostMutation: () => [vi.fn(), { isLoading: false }],
  useRevokeRoomCoHostMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/components/ui/ConfirmationModal", () => ({
  default: () => null,
}))

vi.mock("@/shared/components/ui/Popover", () => ({
  default: ({ trigger, content }) => (
    <div>
      {trigger}
      {typeof content === "function" ? content(() => {}) : content}
    </div>
  ),
}))

const room = {
  id: 11,
  name: "Room",
  creatorId: 446,
  roomType: 4,
  languageType: "English",
}

const renderCard = (overrides = {}) => {
  const html = renderToStaticMarkup(
    <CustomRoomCard
      room={room}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      {...overrides}
    />,
  )
  const container = document.createElement("div")
  container.innerHTML = html
  return container
}

describe("CustomRoomCard action affordances", () => {
  it("renders the Popover menu trigger with accessible label", () => {
    const container = renderCard()

    const triggerButton = container.querySelector(
      'button[aria-label="Thao tác"]',
    )
    expect(triggerButton).toBeTruthy()
    expect(triggerButton.getAttribute("title")).toBe("Thao tác")
  })

  it("shows Edit and Delete actions in the menu for the room owner", () => {
    const container = renderCard()

    const editButton = container.querySelector('button[title="Chỉnh sửa"]')
    const deleteButton = container.querySelector('button[title="Xóa phòng"]')

    expect(editButton).toBeTruthy()
    expect(deleteButton).toBeTruthy()
  })

  it("hides the edit action when the viewer is not the room owner", () => {
    authState.user = { accountId: 999 }

    const container = renderCard()

    expect(container.querySelector('button[title="Chỉnh sửa"]')).toBeNull()
    expect(container.querySelector('button[title="Xóa phòng"]')).toBeTruthy()

    authState.user = { accountId: 446 }
  })
})
