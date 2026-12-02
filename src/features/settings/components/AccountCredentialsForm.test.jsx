import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import AccountCredentialsForm from "./AccountCredentialsForm"

const renderForm = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AccountCredentialsForm
        formData={{ username: "learner", nickname: "Lee", email: "a@example.com" }}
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
              title: "Thông tin cá nhân",
              emailReadOnly: "Email (chỉ đọc)",
              manageEmail: "Thay đổi email",
              manageEmailHint: "Email được thay đổi qua xác minh OTP.",
            },
          },
        }}
        {...props}
      />
    </MemoryRouter>,
  )

describe("AccountCredentialsForm read-only email", () => {
  it("renders the account email as a disabled read-only field", () => {
    const html = renderForm()

    expect(html).toContain('value="a@example.com"')
    expect(html).toContain("disabled")
    expect(html).toContain("readOnly")
    expect(html).toContain("Email (chỉ đọc)")
  })

  it("links students to /setting/account", () => {
    const html = renderForm({ isTeacher: false })
    expect(html).toContain('href="/setting/account"')
    expect(html).not.toContain('href="/setting/instructor"')
  })

  it("links teachers to /setting/instructor", () => {
    const html = renderForm({ isTeacher: true })
    expect(html).toContain('href="/setting/instructor"')
  })

  it("asks for the current password while editing credentials (F20)", () => {
    const html = renderForm({ editingField: "personalInfo" })

    expect(html).toContain('name="currentPassword"')
    expect(html).toContain('type="password"')
    expect(html).toContain("Quên mật khẩu")
  })
})
