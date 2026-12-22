// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  auth: { user: { accountId: 205 }, isAuthenticated: true },
  deletePost: vi.fn(),
  deleteUnwrap: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  galleryProps: [],
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    success: (...args) => mocks.toastSuccess(...args),
    error: (...args) => mocks.toastError(...args),
  },
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => mocks.auth,
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    timezone: "Asia/Ho_Chi_Minh",
    formatDateTime: (v) => String(v || ""),
    formatRelativeTime: () => "Vừa xong",
  }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      profile: {
        post: {
          header: {
            options: "Tùy chọn bài viết",
            edit: "Chỉnh sửa",
            delete: "Xóa bài viết",
            justNow: "Vừa xong",
            view: "lượt xem",
            views: "lượt xem",
            privacy: {
              public: "Công khai",
              friendsOnly: "Bạn bè",
              private: "Chỉ mình tôi",
            },
          },
          editor: { cancel: "Hủy" },
          deleteTitle: "Xóa bài viết",
          deleteConfirm: "Bạn có chắc muốn xóa bài viết này?",
          deleteBtn: "Xóa",
          deleteSuccess: "Đã xóa bài viết thành công.",
          deleteError: "Không thể xóa bài viết. Vui lòng thử lại.",
        },
      },
    },
  }),
}))

vi.mock("../../../store/api/social/profilePostsApi", () => ({
  useUpdatePostMutation: () => [vi.fn(), { isLoading: false }],
  useDeletePostMutation: () => [mocks.deletePost, { isLoading: false }],
  useSharePostToWallMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/social/postsApi", () => ({
  useLazyGetPostBySlugQuery: () => [vi.fn(), { data: null, isLoading: false }],
  useLazyGetPostByIdQuery: () => [vi.fn(), { data: null, isLoading: false }],
  useReportPostMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/hooks/useSharePost", () => ({
  default: () => ({
    shareUrl: "",
    sharePreview: null,
    isShareModalOpen: false,
    setIsShareModalOpen: vi.fn(),
    handleShare: vi.fn(),
  }),
}))

vi.mock("@/shared/hooks/usePostReaction", () => ({
  default: () => ({ handleReact: vi.fn() }),
}))

vi.mock("@/shared/components/ui/Popover", () => ({
  default: ({ trigger, content }) => (
    <div>
      {trigger}
      <div data-testid="popover-content">
        {typeof content === "function" ? content(() => {}) : content}
      </div>
    </div>
  ),
}))

vi.mock("@/shared/components/ui/ConfirmationModal", () => ({
  default: ({ open, title, message, confirmText, onConfirm, onClose }) =>
    open ? (
      <div data-testid="confirm-delete-modal">
        <span>{title}</span>
        <span>{message}</span>
        <button type="button" data-testid="confirm-delete-btn" onClick={onConfirm}>
          {confirmText}
        </button>
        <button type="button" data-testid="cancel-delete-btn" onClick={onClose}>
          Hủy
        </button>
      </div>
    ) : null,
}))

vi.mock("@/shared/components/modals/ContentReportModal", () => ({
  default: () => null,
}))
vi.mock("@/features/news/components/ShareModal", () => ({ default: () => null }))
vi.mock("@/features/news/components/CommentsSection", () => ({
  default: () => null,
}))
vi.mock("@/features/news/components/ReactionStackedBadges", () => ({
  default: () => null,
}))
vi.mock("@/features/news/components/PostContent", () => ({
  default: ({ html }) => <div>{html}</div>,
}))
vi.mock("./PostMediaGallery", () => ({
  default: (props) => {
    mocks.galleryProps.push(props)
    return null
  },
}))
vi.mock("./PostActionBar", () => ({ default: () => null }))

import ProfilePostCard from "./ProfilePostCard"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container
let root

const mount = (post, isOwnProfile) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter>
        <ProfilePostCard post={post} isOwnProfile={isOwnProfile} />
      </MemoryRouter>,
    )
  })
}

const samplePost = {
  postId: 55,
  accountId: 205,
  authorName: "Teacher 205",
  title: "Bài học hôm nay",
  content: "<p>Nội dung bài viết</p>",
  privacy: "Public",
  postType: 0,
  createdAt: new Date().toISOString(),
  media: [],
  viewCount: 3,
}

beforeEach(() => {
  mocks.auth = { user: { accountId: 205 }, isAuthenticated: true }
  mocks.deleteUnwrap.mockResolvedValue({ success: true })
  mocks.deletePost.mockReturnValue({ unwrap: mocks.deleteUnwrap })
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
  mocks.galleryProps.length = 0
})

afterEach(() => {
  act(() => root?.unmount())
  document.body.innerHTML = ""
})

describe("ProfilePostCard delete post flow", () => {
  it("opens confirmation modal, calls deletePost, closes modal, and shows success toast when isOwnProfile is true", async () => {
    mount(samplePost, true)

    const trigger = container.querySelector('[data-testid="post-options-trigger"]')
    expect(trigger).not.toBeNull()

    const deleteItem = [...container.querySelectorAll("button")].find((btn) =>
      btn.textContent.includes("Xóa bài viết"),
    )
    expect(deleteItem).toBeTruthy()

    act(() => {
      deleteItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(container.querySelector('[data-testid="confirm-delete-modal"]')).not.toBeNull()

    await act(async () => {
      container
        .querySelector('[data-testid="confirm-delete-btn"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.deletePost).toHaveBeenCalledWith(55)
    expect(container.querySelector('[data-testid="confirm-delete-modal"]')).toBeNull()
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Đã xóa bài viết thành công.")
  })

  it("shows options menu and allows delete when isOwnProfile is false but viewer is post owner", async () => {
    mount(samplePost, false)

    const trigger = container.querySelector('[data-testid="post-options-trigger"]')
    expect(trigger).not.toBeNull()

    const deleteItem = [...container.querySelectorAll("button")].find((btn) =>
      btn.textContent.includes("Xóa bài viết"),
    )
    act(() => {
      deleteItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    await act(async () => {
      container
        .querySelector('[data-testid="confirm-delete-btn"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.deletePost).toHaveBeenCalledWith(55)
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1)
  })

  it("shows error toast and keeps modal open when deletePost fails", async () => {
    mocks.deleteUnwrap.mockRejectedValueOnce({
      data: { message: "Không có quyền xóa" },
    })
    mount(samplePost, true)

    const deleteItem = [...container.querySelectorAll("button")].find((btn) =>
      btn.textContent.includes("Xóa bài viết"),
    )
    act(() => {
      deleteItem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    await act(async () => {
      container
        .querySelector('[data-testid="confirm-delete-btn"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.toastError).toHaveBeenCalledWith("Không có quyền xóa")
    expect(container.querySelector('[data-testid="confirm-delete-modal"]')).not.toBeNull()
  })
})

describe("ProfilePostCard shared post navigation", () => {
  it("uses the share id for its detail and the source id for the embedded original", () => {
    mount(
      {
        ...samplePost,
        title: "Original article",
        slug: "shared-post",
        sharedPost: {
          postId: 99,
          slug: "original-article",
          title: "Original article",
          authorName: "Original author",
          media: [],
        },
      },
      true,
    )

    const links = [...container.querySelectorAll('a[href*="/cat-speak/news/"]')]

    expect(links.map((link) => link.getAttribute("href"))).toContain(
      "/vi/cat-speak/news/55",
    )
    expect(links.map((link) => link.getAttribute("href"))).toContain(
      "/vi/cat-speak/news/99",
    )
    expect(links.map((link) => link.getAttribute("href"))).not.toContain(
      "/vi/cat-speak/news/shared-post",
    )
  })

  it("shows a clickable fallback title when the original title is Untitled", () => {
    mount(
      {
        ...samplePost,
        title: "Untitled",
        sharedPost: {
          postId: 99,
          title: "Untitled",
          authorName: "Original author",
          media: [],
        },
      },
      true,
    )

    const shareLink = container.querySelector(
      'a[href="/vi/cat-speak/news/55"]',
    )
    const originalLink = container.querySelector(
      'a[href="/vi/cat-speak/news/99"]',
    )

    expect(shareLink?.textContent).toBe("Bài viết được chia sẻ")
    expect(originalLink?.textContent).toContain("Bài viết gốc")
  })

  it("loads public original media directly in the shared-post preview", () => {
    const sourceMedia = [
      {
        postMediaId: 99,
        mediaType: "Image",
        mediaUrl: "/api/Post/99/media/99",
      },
    ]
    mount(
      {
        ...samplePost,
        sharedPost: {
          postId: 99,
          title: "Original article",
          privacy: "Public",
          authorName: "Original author",
          media: sourceMedia,
        },
      },
      true,
    )

    expect(
      mocks.galleryProps.some(
        (props) => props.media === sourceMedia && props.isPublicPost,
      ),
    ).toBe(true)
  })
})
