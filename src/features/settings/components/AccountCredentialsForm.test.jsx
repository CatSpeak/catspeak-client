import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import AccountCredentialsForm from "./AccountCredentialsForm"

const renderForm = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AccountCredentialsForm
        formData={{ username: "learner", fullName: "Lee", email: "a@example.com" }}
        editingField={null}
        isUpdating={false}
        onEdit={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onChange={vi.fn()}
        errors={{}}
        t={{
          profile: {
            personalInfo: {
              accountCredentialsTitle: "Tên tài khoản & Hiển thị",
              fullName: "Họ và tên",
              username: "Tên đăng nhập",
            },
          },
        }}
        {...props}
      />
    </MemoryRouter>,
  )

describe("AccountCredentialsForm", () => {
  it("renders fullName and username for students without duplicating email", () => {
    const html = renderForm({ isTeacher: false })

    expect(html).toContain('value="Lee"')
    expect(html).toContain('value="learner"')
    expect(html).not.toContain('value="a@example.com"')
  })

  it("hides fullName for teachers to avoid duplicating instructor profile fields", () => {
    const html = renderForm({ isTeacher: true })

    expect(html).not.toContain('value="Lee"')
    expect(html).toContain('value="learner"')
  })
})
