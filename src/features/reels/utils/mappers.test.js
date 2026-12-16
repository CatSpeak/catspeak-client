import { describe, expect, it } from "vitest"
import {
  mapReelDtoToFrontend,
  resolveReelDimensions,
  resolveReelMediaUrl,
} from "./mappers"

describe("reel media URL and natural dimension mapping", () => {
  it("resolves relative media keys against the configured image host", () => {
    expect(resolveReelMediaUrl("reels/clip.mp4")).toMatch(
      /^(?:https?:\/\/.+|)\/reels\/clip\.mp4$/,
    )
  })

  it("preserves absolute media URLs", () => {
    expect(resolveReelMediaUrl("https://cdn.example.com/clip.mp4")).toBe(
      "https://cdn.example.com/clip.mp4",
    )
  })

  it("normalizes relative video, cover, and challenge banner URLs and avoids forcing portrait orientation on legacy reels", () => {
    const mapped = mapReelDtoToFrontend({
      reelId: 1,
      videoUrl: "reels/clip.mp4",
      coverUrl: "reels/cover.jpg",
      connectedChallenges: [{ bannerUrl: "banners/challenge.jpg" }],
    })

    expect(mapped.videoUrl).toMatch(/\/reels\/clip\.mp4$/)
    expect(mapped.thumbnailUrl).toMatch(/\/reels\/cover\.jpg$/)
    expect(mapped.connectedChallenges[0].bannerUrl).toMatch(
      /\/banners\/challenge\.jpg$/,
    )
    expect(mapped.aspectRatio).toBeNull()
    expect(mapped.orientation).toBeNull()
  })

  it("derives portrait (9:16), landscape (16:9), and square (1:1) metadata when dimensions exist", () => {
    expect(resolveReelDimensions({ videoWidth: 1080, videoHeight: 1920 })).toEqual({
      videoWidth: 1080,
      videoHeight: 1920,
      aspectRatio: "1080 / 1920",
      orientation: "portrait",
    })
    expect(resolveReelDimensions({ videoWidth: 1920, videoHeight: 1080 })).toEqual({
      videoWidth: 1920,
      videoHeight: 1080,
      aspectRatio: "1920 / 1080",
      orientation: "landscape",
    })
    expect(resolveReelDimensions({ videoWidth: 1080, videoHeight: 1080 })).toEqual({
      videoWidth: 1080,
      videoHeight: 1080,
      aspectRatio: "1080 / 1080",
      orientation: "square",
    })
  })
})
