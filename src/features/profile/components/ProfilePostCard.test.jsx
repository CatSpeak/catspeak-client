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
  fetchedPostsById: {},
  commentsPostIds: [],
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
  useGetPostByIdQuery: (postId, opts) => ({
    data: opts?.skip ? null : mocks.fetchedPostsById[postId] ?? null,
    isFetching: false,
    isLoading: false,
  }),
  useGetPublicPostBySlugQuery: () => ({
    data: null,
    isFetching: false,
    isLoading: false,
  }),
  useGetPostReactionsQuery: () => ({ data: null }),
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
  default: ({ postId }) => {
    mocks.commentsPostIds.push(postId)
    return <div data-testid="modal-comments" data-post-id={postId} />
  },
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
    return props.onVisualMediaClick && props.media?.length ? (
      <button
        type="button"
        data-testid={`gallery-media-${props.media[0].postMediaId}`}
        onClick={props.onVisualMediaClick}
      />
    ) : null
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
  mocks.fetchedPostsById = {}
  mocks.commentsPostIds.length = 0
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

  it("opens the original post when its shared-preview image is clicked", () => {
    const originalPost = {
      postId: 99,
      authorName: "Original author",
      title: "Original article",
      content: "<p>Original post body</p>",
      media: [
        {
          postMediaId: 99,
          mediaType: "Image",
          mediaUrl: "https://cdn.example.com/original.jpg",
        },
      ],
    }

    mocks.fetchedPostsById[99] = originalPost
    mount({ ...samplePost, postId: 200, sharedPost: originalPost }, false)

    act(() => {
      container.querySelector('[data-testid="gallery-media-99"]').click()
    })

    const modal = document.querySelector('[data-testid="post-detail-modal"]')
    expect(modal).not.toBeNull()
    expect(modal.textContent).toContain("Original post body")
    expect(
      modal.querySelector('[data-testid="modal-comments"]')?.getAttribute("data-post-id"),
    ).toBe("99")
  })

  it("opens a regular post's details when its image is clicked", () => {
    mount(
      {
        ...samplePost,
        media: [
          {
            postMediaId: 55,
            mediaType: "Image",
            mediaUrl: "https://cdn.example.com/post.jpg",
          },
        ],
      },
      false,
    )

    act(() => {
      container.querySelector('[data-testid="gallery-media-55"]').click()
    })

    const modal = document.querySelector('[data-testid="post-detail-modal"]')
    expect(modal).not.toBeNull()
    expect(
      modal.querySelector('[data-testid="modal-comments"]')?.getAttribute("data-post-id"),
    ).toBe("55")
  })

  it("opens the Facebook-style floating modal with media stage when clicking a post title", () => {
    const postWithImages = {
      ...samplePost,
      title: "Có thể bạn chưa biết: Gong Yoo",
      media: [
        {
          postMediaId: 1,
          mediaType: "Image",
          mediaUrl: "https://cdn.example.com/gong-yoo-1.jpg",
        },
        {
          postMediaId: 2,
          mediaType: "Image",
          mediaUrl: "https://cdn.example.com/gong-yoo-2.jpg",
        },
      ],
    }

    mount(postWithImages, false)

    expect(document.querySelector('[data-testid="post-detail-modal"]')).toBeNull()

    const titleLink = container.querySelector('a[href="/vi/cat-speak/news/55"]')
    expect(titleLink).toBeTruthy()

    let clickEvent
    act(() => {
      clickEvent = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        button: 0,
      })
      titleLink.dispatchEvent(clickEvent)
    })

    // Navigation prevented; floating window opened instead and URL synced like Facebook
    expect(clickEvent.defaultPrevented).toBe(true)
    expect(window.location.pathname).toBe("/vi/cat-speak/news/55")
    const modal = document.querySelector('[data-testid="post-detail-modal"]')
    expect(modal).not.toBeNull()
    expect(
      document.querySelector('[data-testid="post-detail-media-stage"]'),
    ).not.toBeNull()
    expect(modal.textContent).toContain("1 / 2")
    expect(modal.textContent).toContain("Có thể bạn chưa biết: Gong Yoo")
    expect(
      modal.querySelector('[data-testid="modal-comments"]')?.getAttribute("data-post-id"),
    ).toBe("55")

    // Navigate to next image inside the left stage
    const nextBtn = modal.querySelector('button[aria-label="Next media"]')
    expect(nextBtn).not.toBeNull()
    act(() => {
      nextBtn.click()
    })
    expect(modal.textContent).toContain("2 / 2")
  })

  it("opens shared post in floating modal with original media on stage and switches in-place to original post", () => {
    const sharedPostEntry = {
      ...samplePost,
      postId: 200,
      authorName: "Người chia sẻ",
      title: "",
      content: "<p>Bài này hay quá mọi người ơi!</p>",
      media: [],
      sharedPost: {
        postId: 99,
        authorName: "Yeah1 Music",
        title: "Hậu duệ đời thứ 79 của Khổng Tử",
        excerpt: "Nội dung chi tiết bài gốc...",
        privacy: "Public",
        media: [
          {
            postMediaId: 10,
            mediaType: "Image",
            mediaUrl: "https://cdn.example.com/original.jpg",
          },
        ],
      },
    }

    mocks.fetchedPostsById[99] = {
      postId: 99,
      authorName: "Yeah1 Music",
      title: "Hậu duệ đời thứ 79 của Khổng Tử",
      content: "<p>Toàn bộ nội dung bài gốc đầy đủ.</p>",
      privacy: "Public",
      media: sharedPostEntry.sharedPost.media,
    }

    mount(sharedPostEntry, false)

    const shareTitleLink = container.querySelector(
      'a[href="/vi/cat-speak/news/200"]',
    )
    expect(shareTitleLink).toBeTruthy()

    act(() => {
      shareTitleLink.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
      )
    })

    const modal = document.querySelector('[data-testid="post-detail-modal"]')
    expect(modal).not.toBeNull()
    expect(window.location.pathname).toBe("/vi/cat-speak/news/200")
    // Shared post uses original post's image in left stage and binds comments to share ID (200)
    expect(
      document.querySelector('[data-testid="post-detail-media-stage"]'),
    ).not.toBeNull()
    expect(modal.textContent).not.toContain("Bài viết của Người chia sẻ")
    expect(
      modal.querySelector(
        '[data-testid="post-detail-media-stage"] button[aria-label="Đóng"]',
      ),
    ).not.toBeNull()
    expect(modal.textContent).toContain("Bài này hay quá mọi người ơi!")
    expect(
      modal.querySelector('[data-testid="modal-comments"]')?.getAttribute("data-post-id"),
    ).toBe("200")

    // Clicking the original author's image switches to post ID (99) and its interactions.
    const originalImage = modal.querySelector(
      '[data-testid="post-detail-media-stage"] img[alt="Hậu duệ đời thứ 79 của Khổng Tử"]',
    )
    expect(originalImage).not.toBeNull()

    act(() => {
      originalImage.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
      )
    })

    expect(modal.textContent).toContain("Quay lại bài chia sẻ")
    expect(modal.textContent).toContain("Toàn bộ nội dung bài gốc đầy đủ.")
    expect(window.location.pathname).toBe("/vi/cat-speak/news/99")
    expect(
      modal.querySelector('[data-testid="modal-comments"]')?.getAttribute("data-post-id"),
    ).toBe("99")

    // Browser back returns to shared post URL and content
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(
      modal.querySelector('[data-testid="modal-comments"]')?.getAttribute("data-post-id"),
    ).toBe("200")

    // Browser back again closes modal
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(document.querySelector('[data-testid="post-detail-modal"]')).toBeNull()
  })
})
