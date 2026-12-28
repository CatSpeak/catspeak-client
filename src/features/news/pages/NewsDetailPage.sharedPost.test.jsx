// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import NewsDetailPage from "./NewsDetailPage"

const mocks = vi.hoisted(() => ({
  newsItem: {
    postId: 200,
    accountId: 7,
    authorName: "Sharer",
    title: "Original article",
    slug: "shared-post",
    content: "",
    excerpt: "",
    privacy: "FriendsOnly",
    postType: 2,
    totalComments: 3,
    media: [],
    sharedPost: {
      postId: 99,
      accountId: 8,
      authorName: "Original author",
      title: "Original article",
      slug: "original-article",
      excerpt: "The original post content",
      privacy: "Public",
      media: [
        {
          postMediaId: 99,
          mediaType: "Image",
          mediaUrl: "/api/Post/99/media/99",
        },
      ],
    },
  },
  galleryProps: [],
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useStore: () => ({ getState: () => ({}) }),
  useSelector: (selector) => selector({ auth: { user: { accountId: 7 } } }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: { accountId: 7 }, isAuthenticated: true }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      news: {
        newsDetail: {
          back: "Quay lại",
          originalPost: "Bài viết gốc",
          sharedThisPost: "đã chia sẻ bài viết này",
        },
        globalNews: "Bản tin thế giới",
        error: { notFound: "Không tìm thấy", backToNews: "Quay lại" },
      },
    },
  }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
}))

vi.mock("@/store/api/social/postsApi", () => ({
  useGetPostByIdQuery: () => ({
    data: { data: mocks.newsItem },
    isLoading: false,
    error: null,
  }),
  useGetPostBySlugQuery: () => ({ data: null, isLoading: false }),
  useGetPublicPostBySlugQuery: () => ({ data: null, isLoading: false }),
  useGetSharedPostQuery: () => ({ data: null, isLoading: false }),
  useGetPostReactionsQuery: () => ({ data: null }),
  useReportPostMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/social/utils/postsCacheUtils", () => ({
  updatePostInCaches: vi.fn(),
}))

vi.mock("@/shared/hooks/usePostReaction", () => ({
  default: () => ({ handleReact: vi.fn() }),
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

vi.mock("@/features/profile/components/PostActionBar", () => ({
  default: ({ post }) => (
    <div data-testid="actions" data-post-id={post.postId} />
  ),
}))

vi.mock("../components/ReactionStackedBadges", () => ({
  default: () => null,
}))

vi.mock("../components/NewsDetailActionBar", () => ({
  default: ({ newsItem }) => (
    <div data-testid="actions" data-post-id={newsItem.postId} />
  ),
}))

vi.mock("../components/NewsArticleHeader", () => ({
  default: ({ newsItem }) => <h1>{newsItem.title}</h1>,
}))

vi.mock("../components/PostContent", () => ({
  default: ({ html, fallback }) => <div>{html || fallback}</div>,
}))

vi.mock("../components/CommentsSection", () => ({
  default: ({ postId }) => <div data-testid="comments" data-post-id={postId} />,
}))

vi.mock("../components/RelatedNewsSection", () => ({ default: () => null }))
vi.mock("../components/ShareModal", () => ({ default: () => null }))
vi.mock("../components/NewsDetailSkeleton", () => ({ default: () => null }))
vi.mock("@/shared/components/modals/ContentReportModal", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/FilePreviewModal", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/FileAttachmentItem", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/buttons/IconButton", () => ({
  default: ({ children }) => children,
}))
vi.mock("@/shared/components/ui/Avatar", () => ({
  default: ({ name }) => <span>{name}</span>,
}))
vi.mock("@/shared/components/ui/Popover", () => ({
  default: ({ trigger }) => <div>{trigger}</div>,
}))
vi.mock("@/features/profile/components/PostMediaGallery", () => ({
  default: (props) => {
    mocks.galleryProps.push(props)
    return null
  },
}))

const renderPage = () =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={["/vi/cat-speak/news/200"]}>
      <Routes>
        <Route
          path="/:lang/cat-speak/news/:slug"
          element={<NewsDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  )

describe("NewsDetailPage shared posts", () => {
  it("shows the original post while keeping actions and comments on the share", () => {
    mocks.newsItem.title = "Untitled"
    mocks.newsItem.sharedPost.title = "Untitled"
    const html = renderPage()

    expect(html).toContain("Sharer")
    expect(html).toContain("Original author")
    expect(html).toContain("The original post content")
    expect(html).toContain('data-testid="post-detail-modal"')
    expect(html).toContain('data-testid="post-detail-media-stage"')
    expect(html).toContain("Bài viết gốc</h4>")
    expect(html).toContain('href="/vi/cat-speak/news/99"')
    expect(html).toContain('data-testid="actions" data-post-id="200"')
    expect(html).toContain('data-testid="comments" data-post-id="200"')
    expect(html).not.toContain("not-found")
  })
})
