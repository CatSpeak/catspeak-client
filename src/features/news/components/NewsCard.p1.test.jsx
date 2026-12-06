import React from "react"
import { MemoryRouter } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import NewsCard from "./NewsCard"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: {
      news: {
        newsCard: {
          view: "view",
          views: "views",
          share: "Share",
          comments: "Comments",
        },
      },
    },
  }),
}))

vi.mock("@/shared/hooks/usePostReaction", () => ({
  default: () => ({ handleReact: vi.fn() }),
}))

vi.mock("@/store/api/social/postsApi", () => ({
  useSharePostMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTimeAgo: () => "just now" }),
}))

vi.mock("./ShareModal", () => ({
  default: () => null,
}))

vi.mock("./ReactionBadge", () => ({
  ReactionBadge: () => null,
  NEWS_REACTIONS: [],
}))

vi.mock("@/shared/components/ui/ReactionsPopover", () => ({
  default: () => null,
  ReactionIcon: () => null,
}))

vi.mock("@/shared/components/ui/Carousel", () => ({
  default: ({ className }) => (
    <div data-testid="carousel" className={className} />
  ),
}))

describe("NewsCard P1 topic placement and counts", () => {
  const news = {
    postId: 1,
    title: "A news title",
    slug: "a-news-title",
    viewCount: 1,
    media: [{ mediaUrl: "/media/one.jpg" }],
    topics: [{ topicId: 7, title: "Chinese" }],
    reactions: [],
  }

  const render = () =>
    renderToStaticMarkup(
      <MemoryRouter>
        <NewsCard news={news} />
      </MemoryRouter>,
    )

  it("renders topics above the title instead of overlaying the image", () => {
    const html = render()

    const imageIndex = html.indexOf("aspect-video")
    const topicIndex = html.indexOf("#Chinese")
    expect(topicIndex).toBeGreaterThan(imageIndex)
    expect(html).not.toContain("absolute top-2 left-2")
  })

  it("uses an aspect-video frame for both media and fallback cards", () => {
    const withMedia = render()
    const withoutMedia = renderToStaticMarkup(
      <MemoryRouter>
        <NewsCard news={{ ...news, media: [] }} />
      </MemoryRouter>,
    )

    expect(withMedia).toContain("aspect-video")
    expect(withoutMedia).toContain("aspect-video")
    expect(withoutMedia).toContain("bg-neutral-100 dark:bg-[#242424]")
  })

  it("uses the singular view label for one view", () => {
    const html = render()
    expect(html).toContain("1 view")
    expect(html).not.toContain("1 views")
  })
})
