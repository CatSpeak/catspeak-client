// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import PostEditorModal from "./PostEditorModal"

const mocks = vi.hoisted(() => ({
  user: {
    accountId: 12,
    fullName: "Meo Con",
    avatarImageUrl: "",
  },
  editorCopy: {
    titleLabel: "Post title",
    titlePlaceholder: "Enter post title...",
    contentLabel: "Post content",
    attachmentsLabel: "Attachments",
    editTitle: "Edit Post",
    createTitle: "Create Post",
    placeholder: "What's on your mind?",
    editPlaceholder: "Edit your post...",
    cancel: "Cancel",
    post: "Post",
    saveChanges: "Save Changes",
    selectPrivacy: "Select privacy",
    selectCommunity: "Select community",
    communityLabel: "Community",
    allCommunities: "All communities",
    privacyLabel: "Privacy",
    shareTitle: "Share post",
    share: "Share",
    sharingPost: "Sharing post...",
    shareCommentLabel: "Add a comment (optional)",
    shareCommentPlaceholder: "What would you like to say about this post?",
    scopeHint: "Visible in the {community} community · {privacy}",
    attachmentsQuota: "{count} / {max} files • {size} / {total} MB",
    loadingEditor: "Opening the editor...",
    discardTitle: "Discard draft?",
    discardMessage: "You have unsaved changes. Close and lose this draft?",
    discardConfirm: "Discard draft",
    discardCancel: "Keep editing",
    fileLimitHint: "Max 25MB per file",
    privacy: { public: "Public", friendsOnly: "Friends", private: "Only me" },
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      cancel: "Cancel",
      confirm: "Confirm",
      header: {
        countries: {
          english: "English",
          china: "Chinese",
          japan: "Japanese",
          vietnam: "Vietnamese",
        },
      },
      profile: { post: { editor: mocks.editorCopy } },
    },
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false, resolvedTheme: "light" }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: mocks.user, isAuthenticated: true }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock("@tinymce/tinymce-react", () => ({
  Editor: ({ value, onEditorChange, init }) => (
    <textarea
      data-testid="tinymce-editor"
      data-height={init?.height}
      value={value}
      onChange={(e) => onEditorChange(e.target.value)}
    />
  ),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, onClose, title, children, footer }) =>
    open ? (
      <div role="dialog" aria-modal="true">
        <h2>{title}</h2>
        <button type="button" aria-label="close-modal" onClick={onClose}>
          close-modal
        </button>
        <div>{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}))

vi.mock("@/shared/components/ui/Dropdown", () => ({
  default: ({ options = [], value, trigger }) => {
    const selected = options.find((option) => option.value === value) || null
    return (
      <div
        data-testid="dropdown"
        data-options={options.map((option) => option.value).join(",")}
      >
        {trigger?.(false, selected, vi.fn())}
      </div>
    )
  },
}))

vi.mock("@/shared/components/ui/Avatar", () => ({
  default: ({ name }) => <span data-testid="author-avatar">{name}</span>,
}))

const renderModal = (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const onClose = vi.fn()
  act(() => {
    root.render(
      <PostEditorModal
        isOpen
        onClose={onClose}
        onSubmit={vi.fn()}
        {...props}
      />,
    )
  })
  return { container, root, onClose }
}

const cleanup = ({ container, root }) => {
  act(() => {
    root.unmount()
  })
  container.remove()
}

const setInputValue = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set
  setter.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ""
  localStorage.clear()
})

describe("PostEditorModal author header and baseline", () => {
  it("shows the signed-in author and the community/visibility scope hint", () => {
    const rendered = renderModal()
    const { container } = rendered

    expect(container.textContent).toContain("Meo Con")
    expect(container.textContent).toContain(
      "Visible in the English community · Public",
    )

    cleanup(rendered)
  })

  it("labels the privacy dropdown so both dropdowns share a baseline", () => {
    const rendered = renderModal()
    const { container } = rendered

    expect(container.textContent).toContain("Privacy")
    expect(container.textContent).toContain("Community")

    cleanup(rendered)
  })

  it("uses the taller editor height and the live quota indicator", () => {
    const rendered = renderModal()
    const { container } = rendered

    const editor = container.querySelector('[data-testid="tinymce-editor"]')
    expect(editor.dataset.height).toBe("240")

    expect(container.textContent).toContain("0 / 5 files • 0.0 / 50 MB")

    cleanup(rendered)
  })
})

describe("PostEditorModal dirty-draft confirmation", () => {
  it("closes immediately when the draft is clean", () => {
    const rendered = renderModal()
    const { container, onClose } = rendered

    const closeButton = container.querySelector(
      'button[aria-label="close-modal"]',
    )
    act(() => {
      closeButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(container.textContent).not.toContain("Discard draft?")

    cleanup(rendered)
  })

  it("asks before discarding unsaved content and only closes on confirm", () => {
    const rendered = renderModal()
    const { container, onClose } = rendered

    const titleInput = container.querySelector(
      'input[placeholder="Enter post title..."]',
    )
    act(() => {
      setInputValue(titleInput, "My draft title")
    })

    const closeButton = container.querySelector(
      'button[aria-label="close-modal"]',
    )
    act(() => {
      closeButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onClose).not.toHaveBeenCalled()
    expect(container.textContent).toContain("Discard draft?")
    expect(container.textContent).toContain(
      "You have unsaved changes. Close and lose this draft?",
    )

    const confirmButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent.trim() === "Discard draft")
    expect(confirmButton).toBeTruthy()

    act(() => {
      confirmButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onClose).toHaveBeenCalledTimes(1)

    cleanup(rendered)
  })

  it("does not prompt when the modal is submitting", () => {
    const rendered = renderModal({ isSubmitting: true })
    const { container, onClose } = rendered

    const titleInput = container.querySelector(
      'input[placeholder="Enter post title..."]',
    )
    act(() => {
      setInputValue(titleInput, "My draft title")
    })

    const closeButton = container.querySelector(
      'button[aria-label="close-modal"]',
    )
    act(() => {
      closeButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onClose).not.toHaveBeenCalled()
    expect(container.textContent).not.toContain("Discard draft?")

    cleanup(rendered)
  })
})

describe("PostEditorModal community default", () => {
  it("defaults a new post to the currently viewed community", () => {
    localStorage.setItem("communityLanguage", "vi")
    const rendered = renderModal({ initialLanguageCommunity: "All" })
    expect(rendered.container.textContent).toContain(
      "Visible in the Vietnamese community · Public",
    )
    expect(rendered.container.querySelectorAll('[data-testid="dropdown"]')[1].dataset.options)
      .not.toContain("All")
    cleanup(rendered)
  })

  it("falls back to English if the stored community is All", () => {
    localStorage.setItem("communityLanguage", "All")
    const rendered = renderModal({ initialLanguageCommunity: "All" })
    expect(rendered.container.textContent).toContain(
      "Visible in the English community · Public",
    )
    expect(rendered.container.querySelectorAll('[data-testid="dropdown"]')[1].dataset.options)
      .not.toContain("All")
    cleanup(rendered)
  })

  it("defaults a new post to English when nothing is stored", () => {
    const rendered = renderModal({ initialLanguageCommunity: "All" })
    expect(rendered.container.textContent).toContain(
      "Visible in the English community · Public",
    )
    cleanup(rendered)
  })

  it("keeps All when editing a post whose community is All", () => {
    localStorage.setItem("communityLanguage", "vi")
    const rendered = renderModal({
      isEditMode: true,
      initialLanguageCommunity: "All",
    })
    expect(rendered.container.textContent).toContain(
      "Visible in the All communities community · Public",
    )
    expect(rendered.container.querySelectorAll('[data-testid="dropdown"]')[1].dataset.options)
      .toContain("All")
    cleanup(rendered)
  })

  it("keeps All when editing a post stored with numeric 0", () => {
    const rendered = renderModal({
      isEditMode: true,
      initialLanguageCommunity: 0,
    })
    expect(rendered.container.textContent).toContain(
      "Visible in the All communities community · Public",
    )
    cleanup(rendered)
  })

  it("honours an explicitly selected concrete community for a new post", () => {
    localStorage.setItem("communityLanguage", "vi")
    const rendered = renderModal({ initialLanguageCommunity: "Chinese" })
    expect(rendered.container.textContent).toContain(
      "Visible in the Chinese community · Public",
    )
    cleanup(rendered)
  })
})

describe("PostEditorModal wall sharing", () => {
  it("allows an empty optional comment and prevents a friends-only source becoming public", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const rendered = renderModal({
      shareMode: true,
      sharedPost: {
        postId: 55,
        authorName: "Original author",
        privacy: "FriendsOnly",
      },
      initialPrivacy: "FriendsOnly",
      onSubmit,
    })
    const { container } = rendered

    expect(container.textContent).toContain("Original author")
    expect(container.textContent).toContain("Add a comment (optional)")
    expect(container.querySelectorAll('[data-testid="dropdown"]')).toHaveLength(1)
    expect(container.querySelector('[data-testid="dropdown"]').dataset.options)
      .not.toContain("Public")

    const shareButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent.trim() === "Share",
    )
    await act(async () => {
      shareButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onSubmit).toHaveBeenCalledWith({
      comment: "",
      privacy: "FriendsOnly",
    })
    cleanup(rendered)
  })

  it("keeps the original post title in the preview when editing a wall share", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const rendered = renderModal({
      shareMode: true,
      isEditMode: true,
      initialContent: "",
      sharedPost: {
        postId: 55,
        authorName: "Original author",
        title: "Original title",
        privacy: "Public",
      },
      onSubmit,
    })
    const { container } = rendered

    expect(container.textContent).toContain("Original title")
    expect(container.textContent).toContain("Edit Post")
    expect(container.textContent).toContain("Save Changes")
    expect(container.textContent).not.toContain("Post title")

    const saveButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent.trim() === "Save Changes",
    )
    await act(async () => {
      saveButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onSubmit).toHaveBeenCalledWith({
      comment: "",
      privacy: "Public",
    })
    cleanup(rendered)
  })
})
