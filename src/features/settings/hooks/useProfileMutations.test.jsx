// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const updateProfile = vi.hoisted(() => vi.fn())
const updateSecurity = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const toastError = vi.hoisted(() => vi.fn())

vi.mock("@/store/api/userApi", () => ({
  useUpdateUserProfileMutation: () => [updateProfile, { isLoading: false }],
  useRequestUserProfileOtpMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateAvatarMutation: () => [vi.fn()],
  useUpdateSecurityProfileMutation: () => [updateSecurity, { isLoading: false }],
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: { success: toastSuccess, error: toastError },
}))

import { useProfileMutations } from "./useProfileMutations"

const t = {
  auth: {
    validationEmailRequired: "Vui lòng nhập email!",
    validationEmailInvalid: "Vui lòng nhập email hợp lệ!",
    validationPhoneInvalid: "Số điện thoại không đúng định dạng",
  },
  profile: {
    personalInfo: {
      accountUpdateSuccess: "Cập nhật thông tin tài khoản thành công!",
      phoneRateLimit: "Bạn chỉ có thể thực hiện 1 lần trong khoảng thời gian cho phép.",
    },
    bio: {
      updateSuccess: "Cập nhật thành công",
      deleteSuccess: "Đã xóa thành công",
      deleteError: "Chưa xóa thành công",
      tooLong: "Nội dung giới thiệu cá nhân không được vượt quá 300 ký tự.",
    },
  },
}

const profileData = {
  bio: "Old bio",
  email: "user@example.com",
  phoneNumber: "",
}

const makeHarness = ({ formData, editingField = "personalInfo" }) => {
  const capture = vi.fn()
  const setFormData = vi.fn()
  const setErrors = vi.fn()
  const setEditingField = vi.fn()

  const Probe = () => {
    const actions = useProfileMutations(
      t,
      profileData,
      {
        formData,
        setFormData,
        editingField,
        setEditingField,
        setErrors,
        setIsOtpModalOpen: vi.fn(),
        parsePhoneData: () => ({ phoneNumber: "", phonePrefix: "+84" }),
      },
      { idFiles: {}, resetIdFiles: vi.fn() },
    )
    useEffect(() => {
      capture(actions)
    }, [actions])
    return null
  }

  return { Probe, capture, setFormData, setErrors, setEditingField }
}

describe("useProfileMutations bio behaviour", () => {
  let container
  let root

  beforeEach(() => {
    updateProfile.mockReset()
    updateSecurity.mockReset()
    toastSuccess.mockClear()
    toastError.mockClear()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const render = async (options) => {
    const harness = makeHarness(options)
    await act(async () => {
      root.render(<harness.Probe />)
    })
    return { ...harness, actions: harness.capture.mock.calls.at(-1)[0] }
  }

  it("shows the bio update toast after a successful save", async () => {
    updateProfile.mockReturnValue({ unwrap: () => Promise.resolve({}) })
    const { actions } = await render({
      formData: { ...profileData, bio: "New bio" },
    })

    await act(async () => {
      await actions.handleSave()
    })

    expect(updateProfile).toHaveBeenCalledTimes(1)
    expect(toastSuccess).toHaveBeenCalledWith("Cập nhật thành công")
  })

  it("shows the bio delete toast when the bio is cleared", async () => {
    updateProfile.mockReturnValue({ unwrap: () => Promise.resolve({}) })
    const { actions } = await render({
      formData: { ...profileData, bio: "   " },
    })

    await act(async () => {
      await actions.handleSave()
    })

    expect(toastSuccess).toHaveBeenCalledWith("Đã xóa thành công")
  })

  it("restores the previous bio and shows the delete error when clearing fails", async () => {
    updateProfile.mockReturnValue({
      unwrap: () => Promise.reject({ data: { message: "server down" } }),
    })
    const { actions, setFormData, setErrors } = await render({
      formData: { ...profileData, bio: "" },
    })

    await act(async () => {
      await actions.handleSave()
    })

    expect(toastError).toHaveBeenCalledWith("Chưa xóa thành công")
    const updater = setFormData.mock.calls.at(-1)[0]
    expect(updater({ bio: "" })).toEqual({ bio: "Old bio" })
    expect(setErrors).toHaveBeenCalled()
  })

  it("maps backend bio validation errors to the bio field", async () => {
    const message =
      "Nội dung giới thiệu cá nhân không được vượt quá 300 ký tự."
    updateProfile.mockReturnValue({
      unwrap: () => Promise.reject({ data: { message } }),
    })
    const { actions, setErrors } = await render({
      formData: { ...profileData, bio: "A different bio" },
    })

    await act(async () => {
      await actions.handleSave()
    })

    expect(toastError).toHaveBeenCalledWith(message)
    const updater = setErrors.mock.calls.at(-1)[0]
    expect(updater({})).toEqual(expect.objectContaining({ bio: message }))
  })

  it("updates only draft formData on handleCountryChange without calling updateProfile", async () => {
    const { actions, setFormData } = await render({
      formData: { ...profileData, country: "Vietnam" },
    })

    act(() => {
      actions.handleCountryChange("Japan")
    })

    expect(updateProfile).not.toHaveBeenCalled()
    expect(setFormData).toHaveBeenCalledTimes(1)
    const updater = setFormData.mock.calls[0][0]
    expect(updater({ country: "Vietnam", bio: "Old bio" })).toEqual({
      country: "Japan",
      bio: "Old bio",
    })
  })

  it("formats phone with phonePrefix on handleOtpVerify and avoids double-prefixing", async () => {
    updateSecurity.mockReturnValue({ unwrap: () => Promise.resolve({}) })
    const { actions: withLocal } = await render({
      editingField: "securityInfo",
      formData: {
        ...profileData,
        phonePrefix: "+84",
        phoneNumber: "0912345678",
      },
    })

    await act(async () => {
      await withLocal.handleOtpVerify("123456", { setError: vi.fn() })
    })

    expect(updateSecurity).toHaveBeenCalledTimes(1)
    const fd1 = updateSecurity.mock.calls[0][0]
    expect(fd1.get("PhoneNumber")).toBe("+84912345678")
    expect(fd1.get("OtpCode")).toBe("123456")

    updateSecurity.mockClear()
    const { actions: alreadyPrefixed } = await render({
      editingField: "securityInfo",
      formData: {
        ...profileData,
        phonePrefix: "+84",
        phoneNumber: "+84912345678",
      },
    })

    await act(async () => {
      await alreadyPrefixed.handleOtpVerify("123456", { setError: vi.fn() })
    })

    expect(updateSecurity).toHaveBeenCalledTimes(1)
    const fd2 = updateSecurity.mock.calls[0][0]
    expect(fd2.get("PhoneNumber")).toBe("+84912345678")
  })

  it("includes fullName when saving personalInfo without requiring currentPassword", async () => {
    updateProfile.mockReturnValue({ unwrap: () => Promise.resolve({}) })
    const { actions, setErrors } = await render({
      editingField: "personalInfo",
      formData: {
        ...profileData,
        fullName: "Nguyen Van B",
        currentPassword: "",
      },
    })

    await act(async () => {
      await actions.handleSave()
    })

    expect(updateProfile).toHaveBeenCalledTimes(1)
    expect(updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: "Nguyen Van B",
        bio: "Old bio",
      }),
    )
    expect(setErrors).toHaveBeenCalledWith({})
  })
})
