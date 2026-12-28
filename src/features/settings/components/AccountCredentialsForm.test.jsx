import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import AccountCredentialsForm from "./AccountCredentialsForm"

const t = {
  profile: {
    personalInfo: {
      usernameSectionTitle: "Username",
      username: "Username",
      fullName: "Full Name",
      currentPassword: "Current password",
      usernameCooldownRemaining: "Available to change in {days} days",
      usernameAvailable: "You can change your username now",
      forgotPasswordHint: "Forgot your current password?",
      resetPasswordLink: "Reset password",
      edit: "Edit",
      save: "Save",
      cancel: "Cancel",
    },
  },
}

const renderForm = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AccountCredentialsForm
        formData={{
          username: "learner",
          fullName: "Lee",
          email: "a@example.com",
          currentPassword: "",
        }}
        profileData={{
          username: "learner",
          fullName: "Lee",
          lastUsernameUpdate: null,
        }}
        editingField={null}
        isUpdating={false}
        isDirty={false}
        onEdit={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onChange={vi.fn()}
        errors={{}}
        t={t}
        {...props}
      />
    </MemoryRouter>,
  )

describe("AccountCredentialsForm", () => {
  it("renders username in read mode without rendering fullName or email", () => {
    const html = renderForm()

    expect(html).toContain("@learner")
    expect(html).not.toContain("Lee")
    expect(html).not.toContain("Full Name")
    expect(html).not.toContain("a@example.com")
    expect(html).not.toContain("<input")
  })

  it("shows 30-day cooldown text when lastUsernameUpdate is within 30 days", () => {
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    const html = renderForm({
      profileData: {
        username: "learner",
        lastUsernameUpdate: fiveDaysAgo,
      },
    })

    expect(html).toMatch(/Available to change in (24|25|26) days/)
    expect(html).not.toContain("You can change your username now")
  })

  it("shows usernameAvailable when lastUsernameUpdate is null or older than 30 days", () => {
    const nullHtml = renderForm({
      profileData: { username: "learner", lastUsernameUpdate: null },
    })
    expect(nullHtml).toContain("You can change your username now")

    const thirtyTwoDaysAgo = new Date(
      Date.now() - 32 * 24 * 60 * 60 * 1000,
    ).toISOString()
    const oldHtml = renderForm({
      profileData: {
        username: "learner",
        lastUsernameUpdate: thirtyTwoDaysAgo,
      },
    })
    expect(oldHtml).toContain("You can change your username now")
  })

  it("renders bound labels, /reset-password link, and disabled Save when !isDirty in edit mode", () => {
    const html = renderForm({
      editingField: "credentials",
      isDirty: false,
    })

    expect(html).toContain('for="profile-username"')
    expect(html).toContain('id="profile-username"')
    expect(html).toContain('name="username"')

    expect(html).toContain('for="profile-username-password"')
    expect(html).toContain('id="profile-username-password"')
    expect(html).toContain('name="currentPassword"')

    expect(html).toContain('href="/reset-password"')
    expect(html).toContain("Reset password")
    expect(html).toMatch(/<button[^>]*\sdisabled=""[^>]*>Save<\/button>/)
  })

  it("enables Save button when isDirty is true in edit mode", () => {
    const html = renderForm({
      editingField: "credentials",
      isDirty: true,
    })

    expect(html).toContain(">Save</button>")
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""[^>]*>Save<\/button>/)
  })
})
