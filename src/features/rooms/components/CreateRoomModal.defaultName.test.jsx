// @vitest-environment happy-dom
import { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import viRooms from "@/shared/i18n/locales/vi/components/rooms"
import enRooms from "@/shared/i18n/locales/en/components/rooms"
import jaRooms from "@/shared/i18n/locales/ja/components/rooms"
import zhRooms from "@/shared/i18n/locales/zh/components/rooms"
import {
  ROOM_NAME_MAX_LENGTH,
  resolveDefaultRoomName,
  validateRoomName,
} from "../utils/roomNameValidation"
import CreateRoomFormFields from "./ui/CreateRoomFormFields"
import { useCreateRoomForm } from "../hooks/useCreateRoomForm"
import { useCreateCustomRoomForm } from "../hooks/useCreateCustomRoomForm"

const state = vi.hoisted(() => ({
  user: { fullName: "Lan Nguyen" },
  lang: "vi",
  t: { rooms: {} },
  createRoom: vi.fn(),
  createAdvancedRoom: vi.fn(),
}))

vi.mock("react-router-dom", () => ({
  useParams: () => ({ lang: state.lang }),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: state.t, language: state.lang }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: state.user }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useCreateRoomMutation: () => [state.createRoom, { isLoading: false }],
  useCreateCustomRoomMutation: () => [vi.fn(), { isLoading: false }],
  useCreateAdvancedRoomMutation: () => [
    state.createAdvancedRoom,
    { isLoading: false },
  ],
  useGetMyCustomRoomsQuery: () => ({
    data: { canCreateCustomRoom: true },
    isLoading: false,
  }),
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("@/shared/hooks/usePlanFeatures", () => ({
  usePlanFeatures: () => ({
    isPro: true,
    limits: { maxParticipantsInCustomRooms: 50 },
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const renderHook = (useHook) => {
  const capture = vi.fn()
  const Probe = () => {
    const hook = useHook()
    useEffect(() => {
      capture(hook)
    }, [hook])
    return null
  }
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<Probe />)
  })
  return {
    get hook() {
      return capture.mock.calls.at(-1)[0]
    },
    cleanup: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

describe("BA-BUG-03: room name optional with default fallback", () => {
  beforeEach(() => {
    state.user = { fullName: "Lan Nguyen" }
    state.lang = "vi"
    state.t = { rooms: viRooms }
    state.createRoom
      .mockReset()
      .mockResolvedValue({ unwrap: () => Promise.resolve({ roomId: 0 }) })
    state.createAdvancedRoom.mockReset().mockResolvedValue({
      unwrap: () => Promise.resolve({ data: { roomId: 0 } }),
    })
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  describe("resolveDefaultRoomName", () => {
    it("prefers fullName, then nickname, then username, then fallback", () => {
      expect(
        resolveDefaultRoomName(
          { fullName: " Full ", nickname: "Nick", username: "user" },
          { rooms: viRooms },
        ),
      ).toBe("Phòng họp của Full")
      expect(
        resolveDefaultRoomName(
          { nickname: "Nick", username: "user" },
          { rooms: viRooms },
        ),
      ).toBe("Phòng họp của Nick")
      expect(
        resolveDefaultRoomName({ username: "user" }, { rooms: viRooms }),
      ).toBe("Phòng họp của user")
      expect(resolveDefaultRoomName({}, { rooms: viRooms })).toBe(
        "Phòng họp của người dùng",
      )
      expect(resolveDefaultRoomName(null, null)).toBe(
        "Phòng họp của người dùng",
      )
    })

    it.each([
      ["vi", viRooms, "Phòng họp của Lan"],
      ["en", enRooms, "Lan's Meeting Room"],
      ["ja", jaRooms, "Lanのミーティングルーム"],
      ["zh", zhRooms, "Lan的会议室"],
    ])("uses the localized template for %s", (_lang, rooms, expected) => {
      expect(resolveDefaultRoomName({ fullName: "Lan" }, { rooms })).toBe(
        expected,
      )
    })

    it("clamps the resolved name cleanly to maxLength", () => {
      const resolved = resolveDefaultRoomName(
        { fullName: "Lan Nguyen" },
        { rooms: viRooms },
        10,
      )
      expect(resolved.length).toBeLessThanOrEqual(10)
      expect(resolved).toBe(resolved.trimEnd())
      expect(resolved.startsWith("Phòng họp")).toBe(true)
    })
  })

  describe("validateRoomName stays backward compatible", () => {
    it("allows empty names when not required and still enforces 50 chars", () => {
      expect(validateRoomName("")).toBe("")
      expect(validateRoomName("", { required: true })).toBe(
        "Room name is required",
      )
      expect(validateRoomName("x".repeat(ROOM_NAME_MAX_LENGTH))).toBe("")
      expect(validateRoomName("x".repeat(ROOM_NAME_MAX_LENGTH + 1))).toBe(
        "Room name must be 50 characters or fewer",
      )
    })
  })

  describe("CreateRoomFormFields", () => {
    it("renders the room name input without a required marker", () => {
      const container = document.createElement("div")
      document.body.appendChild(container)
      const root = createRoot(container)
      act(() => {
        root.render(
          <CreateRoomFormFields
            mode="group"
            formData={{
              name: "",
              topics: [],
              selectedLevel: "",
              isPrivate: false,
              password: "",
            }}
            thumbnailFile={null}
            setThumbnailFile={vi.fn()}
            handleChange={vi.fn()}
            handleTopicChange={vi.fn()}
            isQuotaFull={false}
            selectedLanguage="English"
            nameError=""
            passwordError=""
            t={{ rooms: viRooms }}
          />,
        )
      })

      const input = container.querySelector("#room-name")
      expect(input).not.toBeNull()
      expect(input.hasAttribute("required")).toBe(false)
      expect(container.textContent).not.toContain("*")

      act(() => root.unmount())
      container.remove()
    })
  })

  describe("Group mode", () => {
    it("submits the localized default name when the name is empty", async () => {
      const controller = renderHook(() => useCreateRoomForm())

      await act(async () => {
        await controller.hook.submitCreate()
      })

      expect(state.createRoom).toHaveBeenCalledTimes(1)
      const payload = state.createRoom.mock.calls[0][0]
      expect(payload.get("Name")).toBe("Phòng họp của Lan Nguyen")
      expect(controller.hook.nameError).toBe("")

      controller.cleanup()
    })

    it("keeps an explicitly typed room name", async () => {
      const controller = renderHook(() => useCreateRoomForm())

      act(() => {
        controller.hook.handleChange("name", "My Own Room")
      })
      expect(controller.hook.formData.name).toBe("My Own Room")
      await act(async () => {
        await controller.hook.submitCreate()
      })

      const payload = state.createRoom.mock.calls[0][0]
      expect(payload.get("Name")).toBe("My Own Room")

      controller.cleanup()
    })
  })

  describe("Custom PRO mode", () => {
    it("submits the localized default name when the name is empty", async () => {
      const controller = renderHook(() => useCreateCustomRoomForm(true))

      await act(async () => {
        await controller.hook.submitCreate()
      })

      expect(state.createAdvancedRoom).toHaveBeenCalledTimes(1)
      const payload = state.createAdvancedRoom.mock.calls[0][0]
      expect(payload.get("name")).toBe("Phòng họp của Lan Nguyen")
      expect(controller.hook.nameError).toBe("")

      controller.cleanup()
    })

    it("preserves a selected maxParticipants of 4 and requiredLevel of B1", async () => {
      const controller = renderHook(() => useCreateCustomRoomForm(true))

      act(() => {
        controller.hook.handleChange("maxParticipants", 4)
      })
      act(() => {
        controller.hook.handleChange("selectedLevel", "B1")
      })

      await act(async () => {
        await controller.hook.submitCreate()
      })

      expect(state.createAdvancedRoom).toHaveBeenCalledTimes(1)
      const payload = state.createAdvancedRoom.mock.calls[0][0]
      expect(payload.get("maxParticipants")).toBe("4")
      expect(payload.get("requiredLevel")).toBe("B1")

      controller.cleanup()
    })

    it("still rejects names longer than 50 characters", async () => {
      const controller = renderHook(() => useCreateCustomRoomForm(true))

      act(() => {
        controller.hook.handleChange("name", "x".repeat(51))
      })
      await act(async () => {
        await controller.hook.submitCreate()
      })

      expect(state.createAdvancedRoom).not.toHaveBeenCalled()
      expect(controller.hook.nameError).toBe(viRooms.customRooms.nameMaxLength)

      controller.cleanup()
    })
  })

  describe("RC-10: custom room max participants lower bound", () => {
    const renderCustomFields = (overrides = {}) => {
      const handleChange = vi.fn()
      const formData = {
        name: "",
        topics: [],
        selectedLevel: "B1",
        isPrivate: false,
        password: "",
        maxParticipants: 4,
        description: "",
        languageType: "",
        ...overrides.formData,
      }
      const container = document.createElement("div")
      document.body.appendChild(container)
      const root = createRoot(container)
      act(() => {
        root.render(
          <CreateRoomFormFields
            mode="custom"
            formData={formData}
            thumbnailFile={null}
            setThumbnailFile={vi.fn()}
            handleChange={overrides.handleChange ?? handleChange}
            handleTopicChange={vi.fn()}
            isQuotaFull={false}
            selectedLanguage="English"
            nameError=""
            passwordError=""
            t={{ rooms: viRooms }}
          />,
        )
      })
      return {
        container,
        root,
        handleChange: overrides.handleChange ?? handleChange,
      }
    }

    const cleanup = ({ container, root }) => {
      act(() => root.unmount())
      container.remove()
    }

    it("sets min=2 on both the slider and the number input", () => {
      const utils = renderCustomFields()

      expect(
        utils.container
          .querySelector("#custom-room-max-participants")
          .getAttribute("min"),
      ).toBe("2")
      expect(
        utils.container
          .querySelector("#custom-room-max-participants-input")
          .getAttribute("min"),
      ).toBe("2")

      cleanup(utils)
    })

    it("keeps a valid value like 4 untouched on blur", () => {
      const handleChange = vi.fn()
      const utils = renderCustomFields({
        formData: { maxParticipants: 4 },
        handleChange,
      })
      const input = utils.container.querySelector(
        "#custom-room-max-participants-input",
      )

      act(() => {
        input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }))
      })

      expect(handleChange).not.toHaveBeenCalled()
      cleanup(utils)
    })

    it("clamps a value below 2 up to 2 (never up to 5) on blur", () => {
      const handleChange = vi.fn()
      const utils = renderCustomFields({
        formData: { maxParticipants: 1 },
        handleChange,
      })
      const input = utils.container.querySelector(
        "#custom-room-max-participants-input",
      )

      act(() => {
        input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }))
      })

      expect(handleChange).toHaveBeenCalledWith("maxParticipants", 2)
      cleanup(utils)
    })
  })
})
