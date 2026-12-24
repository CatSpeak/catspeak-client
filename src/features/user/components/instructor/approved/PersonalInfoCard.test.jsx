// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import PersonalInfoCard from "./PersonalInfoCard"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}))

vi.mock("@/store/api/instructorApi", () => ({
  useUpdateInstructorBasicInfoMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/components/ui/Dropdown", () => ({
  default: ({ id, trigger, options = [], value }) => {
    const selectedOption = options.find((o) => o.value === value) || null
    return trigger
      ? trigger(false, selectedOption, () => {})
      : <div id={id}>{selectedOption?.label}</div>
  },
}))

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const profile = {
  fullName: "Cô Linh Phương",
  nationality: "Vietnam",
  nativeLanguage: "Vietnamese",
  address: "Hà Nội, Việt Nam",
  introduction: "Xin chào",
}

const findByText = (container, text) =>
  Array.from(container.querySelectorAll("button")).find((button) =>
    button.textContent.includes(text),
  )

const setInputValue = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set
  setter.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

describe("PersonalInfoCard localization", () => {
  it("renders nationality and native language in Vietnamese instead of raw English values", () => {
    const html = renderToStaticMarkup(
      <PersonalInfoCard profile={profile} t={{ courses: viCourses }} />,
    )

    expect(html).toContain("Việt Nam")
    expect(html).toContain("Tiếng Việt")
    expect(html).not.toContain(">Vietnam<")
    expect(html).not.toContain(">Vietnamese<")
  })
})

describe("PersonalInfoCard edit interactions", () => {
  let container
  let root

  const mount = (props = {}) => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <PersonalInfoCard profile={profile} t={{ courses: viCourses }} {...props} />,
      )
    })
    return container
  }

  afterEach(() => {
    act(() => {
      root?.unmount()
    })
    container?.remove()
    container = undefined
    root = undefined
  })

  it("preserves native language and localized nationality in edit mode", () => {
    const el = mount()
    const editButton = findByText(el, "Chỉnh sửa")
    expect(editButton).toBeTruthy()
    act(() => {
      editButton.click()
    })

    expect(el.textContent).toContain("Tiếng Việt")
    expect(el.textContent).toContain("Việt Nam")
    expect(el.textContent).not.toContain("Chọn ngôn ngữ mẹ đẻ")
    expect(el.textContent).not.toContain("Chọn quốc tịch")
    expect(el.textContent).not.toContain(">Vietnam<")
  })

  it("disables Save when form is not dirty and re-enables after editing address", () => {
    const el = mount()
    act(() => {
      findByText(el, "Chỉnh sửa").click()
    })

    let saveButton = findByText(el, "Lưu thay đổi")
    expect(saveButton).toBeTruthy()
    expect(saveButton.disabled).toBe(true)

    const addressInput = el.querySelector("#ins-pi-address")
    expect(addressInput).toBeTruthy()
    act(() => {
      setInputValue(addressInput, "Hà Nội, Việt Nam - 123")
    })
    saveButton = findByText(el, "Lưu thay đổi")
    expect(saveButton.disabled).toBe(false)

    act(() => {
      findByText(el, "Hủy").click()
    })
    act(() => {
      findByText(el, "Chỉnh sửa").click()
    })
    saveButton = findByText(el, "Lưu thay đổi")
    expect(saveButton.disabled).toBe(true)
  })

  it("binds every label to an existing form control via htmlFor/id", () => {
    const el = mount()
    act(() => {
      findByText(el, "Chỉnh sửa").click()
    })

    const labels = Array.from(el.querySelectorAll("label"))
    expect(labels.length).toBeGreaterThan(0)
    for (const label of labels) {
      expect(label.htmlFor).toBeTruthy()
      expect(el.querySelector(`#${label.htmlFor}`)).not.toBeNull()
    }
  })

  it("toggles Edit and Cancel without an onEdit prop", () => {
    const el = mount()
    expect(el.textContent).toContain("Cô Linh Phương")

    act(() => {
      findByText(el, "Chỉnh sửa").click()
    })
    expect(el.querySelector("#ins-pi-fullname")).not.toBeNull()

    act(() => {
      findByText(el, "Hủy").click()
    })
    expect(el.querySelector("#ins-pi-fullname")).toBeNull()
    expect(findByText(el, "Chỉnh sửa")).toBeTruthy()
  })
})
