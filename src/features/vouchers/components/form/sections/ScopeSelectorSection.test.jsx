// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import ScopeSelectorSection from "./ScopeSelectorSection"
import { INITIAL_VOUCHER_FORM } from "../../../hooks/useVoucherFormState"
import { SCOPE_TYPES } from "../../../constants/voucherConstants"
import { validateInstructorVoucherForm } from "../../../utils/voucherUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

const teacherCourses = [
  { id: 3, name: "IELTS Intensive", price: 5000000 },
  { id: 4, name: "Course without classes", price: 0 },
]
const teacherClasses = [
  { id: 26, name: "IELTS 6.5", price: 3000000, courseId: 3 },
]

const baseForm = {
  ...INITIAL_VOUCHER_FORM,
  code: "GV-ABC123",
  title: "Voucher",
}

let container
let root

const renderInteractive = () => {
  const Wrapper = () => {
    const [form, setForm] = React.useState({
      ...baseForm,
      scopeType: SCOPE_TYPES.SPECIFIC_COURSES,
    })
    const handleChange = (field, value) =>
      setForm((prev) => ({ ...prev, [field]: value }))

    return (
      <ScopeSelectorSection
        form={form}
        errors={{}}
        onChange={handleChange}
        teacherClasses={teacherClasses}
        teacherCourses={teacherCourses}
      />
    )
  }

  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<Wrapper />))
  return { container, root }
}

const findButton = (c, text) =>
  [...c.querySelectorAll("button")].find((button) =>
    button.textContent.includes(text),
  )

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  document.body.innerHTML = ""
})

describe("BA-TASK-02: ScopeSelectorSection", () => {
  it("renders three scope cards", () => {
    const html = renderToStaticMarkup(
      <ScopeSelectorSection
        form={baseForm}
        errors={{}}
        onChange={() => {}}
        teacherClasses={teacherClasses}
        teacherCourses={teacherCourses}
      />,
    )

    expect(html).toContain("Tất cả khóa học của tôi")
    expect(html).toContain("Khóa học cụ thể")
    expect(html).toContain("Lớp học cụ thể")
  })

  it("multi-selects searchable courses instead of a single select", () => {
    const { container: c } = renderInteractive()

    expect(c.querySelector("select")).toBeNull()
    expect(c.querySelector('input[aria-label="Tìm kiếm khóa học..."]')).toBeTruthy()

    act(() => {
      findButton(c, "IELTS Intensive").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })
    act(() => {
      findButton(c, "Course without classes").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      )
    })

    const checked = [...c.querySelectorAll('button[role="checkbox"]')].filter(
      (node) => node.getAttribute("aria-checked") === "true",
    )
    expect(checked.length).toBe(2)
  })

  it("lets a Draft be saved without any linked target (BR-VOU-005)", () => {
    const draftResult = validateInstructorVoucherForm(
      {
        ...baseForm,
        scopeType: SCOPE_TYPES.SPECIFIC_COURSES,
        courseIds: [],
        classIds: [],
      },
      true,
    )

    expect(draftResult.isValid).toBe(true)
  })

  it("still requires at least one target before depositing", () => {
    const submitResult = validateInstructorVoucherForm(
      {
        ...baseForm,
        scopeType: SCOPE_TYPES.SPECIFIC_CLASSES,
        courseIds: [],
        classIds: [],
        discountValue: 10000,
        totalUsageLimit: 5,
        validTo: "2999-01-01",
      },
      false,
    )

    expect(submitResult.isValid).toBe(false)
    expect(submitResult.errors.classIds).toBeTruthy()
  })
})
