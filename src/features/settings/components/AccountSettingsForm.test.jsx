import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

import AccountSettingsForm from "./AccountSettingsForm"
import AccountSecuritySection from "./AccountSecuritySection"

const baseProps = {
  formData: {
    phonePrefix: "+84",
    fullName: "Nguyen Van A",
    email: "a@example.com",
    phoneNumber: "0912217479",
    dateOfBirth: "",
    bio: "",
  },
  editingField: null,
  isUpdating: false,
  onEdit: vi.fn(),
  onCancel: vi.fn(),
  onSave: vi.fn(),
  onChange: vi.fn(),
  onCountryChange: vi.fn(),
  errors: {},
  t: { profile: { personalInfo: {} } },
}

describe("ISS-56: account settings country/date row", () => {
  it("stacks nationality and date of birth on mobile", () => {
    const html = renderToStaticMarkup(<AccountSettingsForm {...baseProps} />)

    expect(html).toContain("grid grid-cols-1 sm:grid-cols-2 gap-4")
    expect(html).not.toContain('class="grid grid-cols-2 gap-4"')
  })
})

describe("Personal Bio (Q2): textarea, counter and validation UI", () => {
  it("renders the bio textarea with a x/300 counter and helper text", () => {
    const html = renderToStaticMarkup(
      <AccountSettingsForm
        {...baseProps}
        editingField="personalInfo"
        formData={{ ...baseProps.formData, bio: "Xin chào" }}
      />,
    )

    expect(html).toContain('name="bio"')
    expect(html).toContain("8/300")
    expect(html).toContain(
      "Hiển thị trên trang hồ sơ cá nhân bên dưới tên của bạn.",
    )
  })

  it("counts bio length using trimmed characters and flags 301 trimmed chars", () => {
    const paddedShortHtml = renderToStaticMarkup(
      <AccountSettingsForm
        {...baseProps}
        editingField="personalInfo"
        formData={{ ...baseProps.formData, bio: "  hello  " }}
      />,
    )
    expect(paddedShortHtml).toContain("5/300")
    expect(paddedShortHtml).not.toContain("text-red-500")

    const paddedLimitHtml = renderToStaticMarkup(
      <AccountSettingsForm
        {...baseProps}
        editingField="personalInfo"
        formData={{ ...baseProps.formData, bio: `  ${"x".repeat(300)}  ` }}
      />,
    )
    expect(paddedLimitHtml).toContain("300/300")
    expect(paddedLimitHtml).not.toContain("text-red-500")
  })

  it("marks the counter red and shows the inline error above 300 characters", () => {
    const html = renderToStaticMarkup(
      <AccountSettingsForm
        {...baseProps}
        editingField="personalInfo"
        formData={{ ...baseProps.formData, bio: "x".repeat(301) }}
        errors={{ bio: "Nội dung giới thiệu cá nhân không được vượt quá 300 ký tự." }}
      />,
    )

    expect(html).toContain("301/300")
    expect(html).toContain("text-red-500")
    expect(html).toContain(
      "Nội dung giới thiệu cá nhân không được vượt quá 300 ký tự.",
    )
  })

  it("renders bio as read-only text until personal info is being edited", () => {
    const readHtml = renderToStaticMarkup(<AccountSettingsForm {...baseProps} />)
    expect(readHtml).not.toContain('name="bio"')

    const editHtml = renderToStaticMarkup(
      <AccountSettingsForm {...baseProps} editingField="personalInfo" />,
    )
    expect(editHtml).toMatch(/<textarea[^>]*name="bio"/)
    expect(editHtml).not.toMatch(/<textarea[^>]*name="bio"[^>]*\sdisabled=/)
  })

  it("asks for the current password in the security editor (F17)", () => {
    const html = renderToStaticMarkup(
      <AccountSettingsForm {...baseProps} editingField="securityInfo" />,
    )

    expect(html).toContain('name="currentPassword"')
    expect(html).toContain('type="password"')
  })
})

describe("AccountSecuritySection: Contact & Verification badges", () => {
  it("renders default Vietnamese title and verified/linked badges", () => {
    const html = renderToStaticMarkup(
      <AccountSecuritySection
        {...baseProps}
        profileData={{
          email: "a@example.com",
          isEmailVerified: true,
          phoneNumber: "+84912217479",
        }}
      />,
    )

    expect(html).toContain("Liên hệ &amp; Xác minh")
    expect(html).toContain("Đã xác thực")
    expect(html).toContain("Đã liên kết")
  })

  it("renders localized English title and unverified/not-added badges", () => {
    const html = renderToStaticMarkup(
      <AccountSecuritySection
        {...baseProps}
        profileData={{
          email: "a@example.com",
          isEmailVerified: false,
          phoneNumber: "",
        }}
        t={{
          profile: {
            personalInfo: {
              contactAndVerification: "Contact & Verification",
              emailVerified: "Verified",
              emailUnverified: "Unverified",
              phoneLinked: "Linked",
              phoneNotAdded: "Not added",
            },
          },
        }}
      />,
    )

    expect(html).toContain("Contact &amp; Verification")
    expect(html).toContain("Unverified")
    expect(html).toContain("Not added")
  })
})
