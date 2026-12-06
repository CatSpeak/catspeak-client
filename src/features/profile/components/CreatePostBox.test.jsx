// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import CreatePostBox from "./CreatePostBox"

const mocks = vi.hoisted(() => ({
  isAuthenticated: false,
  user: { nickname: "Meo Con" },
  openAuthModal: vi.fn(),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.user,
    isAuthenticated: mocks.isAuthenticated,
  }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({ data: null }),
}))

vi.mock("@/store/api/social/profilePostsApi", () => ({
  useCreatePostMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: mocks.openAuthModal }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      profile: {
        home: {
          whatOnYourMind: "What's on your mind?",
          guestCtaTitle: "Share what's on your mind",
          guestCtaSubtitle: "Sign in to post with the CatSpeak community.",
          guestCtaButton: "Write post",
          photo: "Photo",
          video: "Video",
          document: "Document",
        },
        post: { editor: { loadingEditor: "Opening the editor..." } },
      },
    },
  }),
}))

vi.mock("@/shared/components/ui/Avatar", () => ({
  default: () => <span data-testid="avatar" />,
}))

vi.mock("./PostEditorModal", () => ({
  default: ({ isOpen }) =>
    isOpen ? <div data-testid="post-editor" /> : null,
}))

const renderBox = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<CreatePostBox />)
  })
  return { container, root }
}

const cleanup = ({ container, root }) => {
  act(() => {
    root.unmount()
  })
  container.remove()
}

beforeEach(() => {
  mocks.isAuthenticated = false
  mocks.openAuthModal.mockClear()
})

describe("CreatePostBox guest view", () => {
  it("shows a compact sign-in CTA instead of a pseudo-composer", () => {
    const rendered = renderBox()
    const { container } = rendered

    expect(container.textContent).toContain("Share what's on your mind")
    expect(container.textContent).toContain("Write post")
    expect(container.innerHTML).not.toContain("bg-cath-red-700")

    // No media trigger buttons and no file inputs for guests.
    expect(container.querySelectorAll("button")).toHaveLength(1)
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0)

    cleanup(rendered)
  })

  it("keeps the existing login-modal redirect behaviour on click", () => {
    const rendered = renderBox()
    const { container } = rendered

    const cta = container.querySelector("button")
    expect(cta).toBeTruthy()

    act(() => {
      cta.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.openAuthModal).toHaveBeenCalledWith("login")
    expect(container.querySelector('[data-testid="post-editor"]')).toBeNull()

    cleanup(rendered)
  })
})

describe("CreatePostBox signed-in composer", () => {
  it("keeps the full composer with media triggers for authenticated users", () => {
    mocks.isAuthenticated = true
    const rendered = renderBox()
    const { container } = rendered

    expect(container.textContent).toContain("What's on your mind?")
    expect(container.textContent).toContain("Photo")
    expect(container.textContent).toContain("Video")
    expect(container.textContent).toContain("Document")
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(3)

    cleanup(rendered)
  })
})
