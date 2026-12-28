import { describe, expect, it } from "vitest"

import {
  COMMUNITY_LANGUAGE_IDS,
  formatTopicTag,
  getCommunityLanguageId,
  getCommunityName,
  getLocalizedCommunityName,
  isEmptyGhostPost,
  isPublicPostPrivacy,
  isPostInCommunity,
  isTopicInCommunity,
  isUsablePostTitle,
} from "./newsUtils"

describe("community mapping", () => {
  it("maps every supported community code to its enum id", () => {
    expect(getCommunityLanguageId("en")).toBe(1)
    expect(getCommunityLanguageId("zh")).toBe(2)
    expect(getCommunityLanguageId("ja")).toBe(3)
    expect(getCommunityLanguageId("vi")).toBe(4)
  })

  it("maps legacy vn to Vietnamese (4)", () => {
    expect(getCommunityLanguageId("vn")).toBe(4)
    expect(getCommunityName("vn")).toBe("Vietnamese")
  })

  it("maps canonical names and numeric values", () => {
    expect(getCommunityLanguageId("English")).toBe(1)
    expect(getCommunityLanguageId("Chinese")).toBe(2)
    expect(getCommunityLanguageId("Japanese")).toBe(3)
    expect(getCommunityLanguageId("Vietnamese")).toBe(4)
    expect(getCommunityLanguageId(2)).toBe(2)
    expect(getCommunityLanguageId("4")).toBe(4)
    expect(getCommunityLanguageId("all")).toBe(0)
  })

  it("exposes the backend enum ids", () => {
    expect(COMMUNITY_LANGUAGE_IDS).toEqual({
      All: 0,
      English: 1,
      Chinese: 2,
      Japanese: 3,
      Vietnamese: 4,
    })
  })

  it("maps names back from codes and ids", () => {
    expect(getCommunityName("en")).toBe("English")
    expect(getCommunityName("zh")).toBe("Chinese")
    expect(getCommunityName("ja")).toBe("Japanese")
    expect(getCommunityName("vi")).toBe("Vietnamese")
    expect(getCommunityName(3)).toBe("Japanese")
    expect(getCommunityName("0")).toBe("All")
  })
})

describe("getLocalizedCommunityName", () => {
  const t = {
    header: {
      countries: {
        english: "Anh",
        china: "Trung Quốc",
        japan: "Nhật Bản",
        vietnam: "Việt Nam",
      },
    },
  }

  it("localizes all four communities", () => {
    expect(getLocalizedCommunityName(1, t)).toBe("Anh")
    expect(getLocalizedCommunityName(2, t)).toBe("Trung Quốc")
    expect(getLocalizedCommunityName(3, t)).toBe("Nhật Bản")
    expect(getLocalizedCommunityName(4, t)).toBe("Việt Nam")
  })

  it("falls back to canonical English names when translations are missing", () => {
    expect(getLocalizedCommunityName("English")).toBe("English")
    expect(getLocalizedCommunityName("Chinese", {})).toBe("Chinese")
    expect(getLocalizedCommunityName("Japanese", null)).toBe("Japanese")
    expect(getLocalizedCommunityName("Vietnamese", null)).toBe("Vietnamese")
  })

  it("localizes the All community and falls back cleanly", () => {
    const withAll = {
      ...t,
      profile: { post: { editor: { allCommunities: "Tất cả cộng đồng" } } },
    }
    expect(getLocalizedCommunityName("All", withAll)).toBe("Tất cả cộng đồng")
    expect(getLocalizedCommunityName(0, withAll)).toBe("Tất cả cộng đồng")
    expect(getLocalizedCommunityName("all", withAll)).toBe("Tất cả cộng đồng")
    expect(getLocalizedCommunityName("All")).toBe("All")
  })
})

describe("isPostInCommunity", () => {
  it("matches an exact community id or name", () => {
    expect(isPostInCommunity({ languageCommunity: 1 }, 1)).toBe(true)
    expect(isPostInCommunity({ languageCommunity: "English" }, 1)).toBe(true)
    expect(isPostInCommunity({ languageCommunity: "Chinese" }, 2)).toBe(true)
    expect(isPostInCommunity({ languageCommunity: 3 }, "Japanese")).toBe(true)
    expect(isPostInCommunity({ languageCommunity: "Vietnamese" }, 4)).toBe(true)
  })

  it("rejects posts that belong to another community", () => {
    expect(isPostInCommunity({ languageCommunity: 2 }, 1)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: "Chinese" }, 3)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: 4 }, 2)).toBe(false)
  })

  it("includes All and 0 posts in every concrete community", () => {
    for (const target of [1, 2, 3, 4]) {
      expect(isPostInCommunity({ languageCommunity: "All" }, target)).toBe(true)
      expect(isPostInCommunity({ languageCommunity: "all" }, target)).toBe(true)
      expect(isPostInCommunity({ languageCommunity: 0 }, target)).toBe(true)
      expect(isPostInCommunity({ languageCommunity: "0" }, target)).toBe(true)
    }
  })

  it("rejects missing and blank community values", () => {
    expect(isPostInCommunity({}, 1)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: null }, 1)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: undefined }, 1)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: "" }, 1)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: "   " }, 1)).toBe(false)
  })

  it("fails closed for invalid targets and empty posts", () => {
    expect(isPostInCommunity({ languageCommunity: 1 }, 0)).toBe(false)
    expect(isPostInCommunity({ languageCommunity: 1 }, "All")).toBe(false)
    expect(isPostInCommunity({ languageCommunity: "All" }, 0)).toBe(false)
    expect(isPostInCommunity(null, 1)).toBe(false)
  })
})

describe("formatTopicTag", () => {
  it("collapses leading hashes into a single hash", () => {
    expect(formatTopicTag("##生活")).toBe("#生活")
    expect(formatTopicTag("###生活")).toBe("#生活")
    expect(formatTopicTag("#生活")).toBe("#生活")
  })

  it("adds a hash when none is present", () => {
    expect(formatTopicTag("生活")).toBe("#生活")
    expect(formatTopicTag("  travel  ")).toBe("#travel")
  })

  it("returns an empty string for empty input", () => {
    expect(formatTopicTag("")).toBe("")
    expect(formatTopicTag("   ")).toBe("")
    expect(formatTopicTag(null)).toBe("")
    expect(formatTopicTag(undefined)).toBe("")
    expect(formatTopicTag("##")).toBe("")
  })
})

describe("isEmptyGhostPost", () => {
  it("treats a post with no renderable content as empty", () => {
    expect(isEmptyGhostPost(null)).toBe(true)
    expect(isEmptyGhostPost({})).toBe(true)
    expect(isEmptyGhostPost({ title: "", media: [] })).toBe(true)
    expect(isEmptyGhostPost({ title: "   " })).toBe(true)
    expect(isEmptyGhostPost({ title: "Untitled" })).toBe(true)
    expect(isEmptyGhostPost({ title: "Untitled", media: [] })).toBe(true)
  })

  it("keeps posts that have any real payload", () => {
    expect(isEmptyGhostPost({ title: "Hello" })).toBe(false)
    expect(isEmptyGhostPost({ excerpt: "Summary" })).toBe(false)
    expect(isEmptyGhostPost({ content: "Body" })).toBe(false)
    expect(isEmptyGhostPost({ contentUrl: "https://example.com" })).toBe(false)
    expect(isEmptyGhostPost({ media: [{ mediaUrl: "/a.png" }] })).toBe(false)
    expect(isEmptyGhostPost({ sharedPost: { postId: 12 } })).toBe(false)
  })
})

describe("isUsablePostTitle", () => {
  it("rejects empty and Untitled values regardless of casing or surrounding spaces", () => {
    expect(isUsablePostTitle("")).toBe(false)
    expect(isUsablePostTitle("   ")).toBe(false)
    expect(isUsablePostTitle("Untitled")).toBe(false)
    expect(isUsablePostTitle("  UNTITLED ")).toBe(false)
    expect(isUsablePostTitle("Original title")).toBe(true)
  })
})

describe("isPublicPostPrivacy", () => {
  it("recognizes public enum names and values", () => {
    expect(isPublicPostPrivacy("Public")).toBe(true)
    expect(isPublicPostPrivacy(1)).toBe(true)
    expect(isPublicPostPrivacy("public")).toBe(true)
    expect(isPublicPostPrivacy("FriendsOnly")).toBe(false)
    expect(isPublicPostPrivacy(2)).toBe(false)
  })
})

describe("isTopicInCommunity", () => {
  it("matches exact community and All/0/missing topics", () => {
    expect(isTopicInCommunity({ languageCommunity: 1 }, 1)).toBe(true)
    expect(isTopicInCommunity({ languageCommunity: "English" }, 1)).toBe(true)
    expect(isTopicInCommunity({ languageCommunity: 0 }, 1)).toBe(true)
    expect(isTopicInCommunity({ languageCommunity: "0" }, 2)).toBe(true)
    expect(isTopicInCommunity({ languageCommunity: "All" }, 3)).toBe(true)
    expect(isTopicInCommunity({ languageCommunity: null }, 4)).toBe(true)
    expect(isTopicInCommunity({}, 1)).toBe(true)
  })

  it("rejects topics from another concrete community", () => {
    expect(isTopicInCommunity({ languageCommunity: 2 }, 1)).toBe(false)
    expect(isTopicInCommunity({ languageCommunity: "Japanese" }, 2)).toBe(false)
    expect(isTopicInCommunity(null, 1)).toBe(false)
  })
})
