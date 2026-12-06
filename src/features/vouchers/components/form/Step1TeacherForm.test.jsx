// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import Step1TeacherForm from "./Step1TeacherForm"
import { INITIAL_VOUCHER_FORM } from "../../hooks/useVoucherFormState"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetCommissionTiersQuery: () => ({
    data: { data: [{ commissionPercent: 0.1 }] },
  }),
}))

const teacherClasses = [
  { id: 26, name: "Lớp IELTS 6.5", price: 3000000, courseId: 3 },
]
const teacherCourses = [
  { id: 3, name: "IELTS Intensive", price: 5000000 },
  { id: 4, name: "Course without classes", price: 0 },
]

const renderForm = (url, { form, ...props } = {}) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <Step1TeacherForm
        form={
          form || { ...INITIAL_VOUCHER_FORM, code: "GV-ABC123", title: "Voucher" }
        }
        errors={{}}
        onChange={() => {}}
        onBlur={() => {}}
        onAutoGenerateCode={() => {}}
        isGeneratingCode={false}
        teacherClasses={teacherClasses}
        teacherCourses={teacherCourses}
        {...props}
      />
    </MemoryRouter>,
  )

const findButton = (container, text) =>
  [...container.querySelectorAll("button")].find((button) =>
    button.textContent.includes(text),
  )

describe("ISS-29: scope selector visibility", () => {
  it("shows the scope picker on a bare /workspace/vouchers/create URL", () => {
    const html = renderForm("/workspace/vouchers/create")

    expect(html).toContain("Phạm vi áp dụng")
    expect(html).toContain("Tất cả khóa học của tôi")
    expect(html).toContain("Khóa học cụ thể")
    expect(html).toContain("Lớp học cụ thể")
  })

  it("hides the scope picker when opened from a class tab", () => {
    const html = renderForm("/workspace/vouchers/create?classId=26")

    expect(html).not.toContain("Phạm vi áp dụng")
  })

  it("hides the scope picker when opened from a course tab", () => {
    const html = renderForm("/workspace/vouchers/create?courseId=3")

    expect(html).not.toContain("Phạm vi áp dụng")
  })

  it("hides the scope picker while editing an existing voucher", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/workspace/vouchers/create"]}>
        <Step1TeacherForm
          form={{ ...INITIAL_VOUCHER_FORM }}
          errors={{}}
          onChange={() => {}}
          onBlur={() => {}}
          onAutoGenerateCode={() => {}}
          isGeneratingCode={false}
          teacherClasses={teacherClasses}
          teacherCourses={teacherCourses}
          isEditing
        />
      </MemoryRouter>,
    )

    expect(html).not.toContain("Phạm vi áp dụng")
  })

  it("shows the scope picker while editing a draft voucher", () => {
    const html = renderForm("/workspace/vouchers/edit/1", {
      isEditing: true,
      isDraft: true,
    })

    expect(html).toContain("Phạm vi áp dụng")
    expect(html).toContain("Lớp học cụ thể")
  })

  it("hides the scope picker while editing a non-draft voucher", () => {
    const html = renderForm("/workspace/vouchers/edit/1", {
      isEditing: true,
      isDraft: false,
    })

    expect(html).not.toContain("Phạm vi áp dụng")
  })

  it("shows the scope picker when creating a voucher", () => {
    const html = renderForm("/workspace/vouchers/create", {
      isEditing: false,
      isDraft: false,
    })

    expect(html).toContain("Phạm vi áp dụng")
  })

  it("keeps the draft's prefilled class selected and estimates from its tuition", () => {
    const html = renderForm("/workspace/vouchers/edit/1", {
      isEditing: true,
      isDraft: true,
      form: {
        ...INITIAL_VOUCHER_FORM,
        classIds: [26],
        discountValue: 10,
      },
    })

    expect(html).toContain("Học phí lớp mẫu:")
    expect(html).toContain("3.000.000")
  })

  it("lets a draft pick a class from the multi-select and updates the estimate", async () => {
    const ReactDOM = await import("react-dom/client")
    const { act } = await import("react")
    const onChangeSpy = vi.fn()

    const Wrapper = () => {
      const [form, setForm] = React.useState({ ...INITIAL_VOUCHER_FORM })
      const handleChange = (field, value) => {
        onChangeSpy(field, value)
        setForm((prev) => ({ ...prev, [field]: value }))
      }
      return (
        <MemoryRouter initialEntries={["/workspace/vouchers/edit/1"]}>
          <Step1TeacherForm
            form={form}
            errors={{}}
            onChange={handleChange}
            onBlur={() => {}}
            onAutoGenerateCode={() => {}}
            isGeneratingCode={false}
            teacherClasses={teacherClasses}
            teacherCourses={teacherCourses}
            isEditing
            isDraft
          />
        </MemoryRouter>
      )
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = ReactDOM.createRoot(container)
    await act(async () => {
      root.render(<Wrapper />)
    })

    expect(container.textContent).toContain("Học phí lớp mẫu:0")

    await act(async () => {
      findButton(container, "Lớp IELTS 6.5").dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      )
    })

    expect(onChangeSpy).toHaveBeenCalledWith("classIds", [26])
    expect(onChangeSpy).toHaveBeenCalledWith("lowestTuition", 3000000)
    expect(container.textContent).toContain("Học phí lớp mẫu:3.000.000")

    await act(async () => root.unmount())
    container.remove()
  })

  it("toggles multi-selected targets and resets lowestTuition when clearing or switching scope", async () => {
    const ReactDOM = await import("react-dom/client")
    const { act } = await import("react")
    const onChangeSpy = vi.fn()

    const Wrapper = () => {
      const [form, setForm] = React.useState({
        ...INITIAL_VOUCHER_FORM,
        scopeType: "SpecificClasses",
      })
      const handleChange = (field, value) => {
        onChangeSpy(field, value)
        setForm((prev) => ({ ...prev, [field]: value }))
      }
      return (
        <MemoryRouter initialEntries={["/workspace/vouchers/create"]}>
          <Step1TeacherForm
            form={form}
            errors={{}}
            onChange={handleChange}
            onBlur={() => {}}
            onAutoGenerateCode={() => {}}
            isGeneratingCode={false}
            teacherClasses={teacherClasses}
            teacherCourses={teacherCourses}
          />
        </MemoryRouter>
      )
    }

    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = ReactDOM.createRoot(container)
    await act(async () => {
      root.render(<Wrapper />)
    })

    // Select the class -> writes its real tuition.
    await act(async () => {
      findButton(container, "Lớp IELTS 6.5").dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      )
    })
    expect(onChangeSpy).toHaveBeenCalledWith("classIds", [26])
    expect(onChangeSpy).toHaveBeenCalledWith("lowestTuition", 3000000)

    // Deselecting the same class clears selection and tuition.
    onChangeSpy.mockClear()
    await act(async () => {
      findButton(container, "Lớp IELTS 6.5").dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      )
    })
    expect(onChangeSpy).toHaveBeenCalledWith("classIds", [])
    expect(onChangeSpy).toHaveBeenCalledWith("lowestTuition", 0)

    // Switching scope resets the tuition before the new scope is chosen.
    onChangeSpy.mockClear()
    await act(async () => {
      findButton(container, "Khóa học cụ thể").dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      )
    })
    expect(onChangeSpy).toHaveBeenCalledWith("lowestTuition", 0)

    // A course with no matching classes still writes 0 (no guard drops it).
    onChangeSpy.mockClear()
    await act(async () => {
      findButton(container, "Course without classes").dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      )
    })
    expect(onChangeSpy).toHaveBeenCalledWith("lowestTuition", 0)

    await act(async () => root.unmount())
    container.remove()
  })
})
