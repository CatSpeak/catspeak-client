// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ReelCard from "./ReelCard"
import ReelGrid, {
  distributeReelsIntoMasonryColumns,
  resolveMasonryColumnCount,
} from "../grid/ReelGrid"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: {
      catSpeak: {
        reels: {
          noReelsFound: "No reels found",
          trySelectingDifferentTag: "Try another tag",
        },
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTimeAgo: () => "just now" }),
}))

const baseReel = {
  id: "1",
  title: "Reel title",
  videoUrl: "https://cdn.example.com/reel.mp4",
  thumbnailUrl: "",
  views: 12,
  likes: 5,
  tags: ["catspeak"],
  author: { id: "2", name: "Author", avatarUrl: "" },
}

describe("ReelCard & ReelGrid natural aspect ratio and shortest-column masonry", () => {
  it("renders a muted video frame preview without forcing 3:4 or 9:16 when thumbnail is missing", () => {
    const html = renderToStaticMarkup(<ReelCard reel={baseReel} onSelect={() => {}} />)

    expect(html).toContain("https://cdn.example.com/reel.mp4#t=0.1")
    expect(html).toContain("muted")
    expect(html).not.toContain("aspect-[3/4]")
    expect(html).not.toContain("aspect-[9/16]")
  })

  it("adapts fallback video container to 9:16, 16:9, and 1:1 source metadata dynamically", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const ratios = [
      { w: 1080, h: 1920, expected: "1080 / 1920" }, // 9:16 vertical
      { w: 1920, h: 1080, expected: "1920 / 1080" }, // 16:9 horizontal
      { w: 1080, h: 1080, expected: "1080 / 1080" }, // 1:1 square
    ]

    for (const { w, h, expected } of ratios) {
      const container = document.createElement("div")
      document.body.appendChild(container)
      const root = createRoot(container)

      act(() => {
        root.render(<ReelCard reel={baseReel} onSelect={() => {}} />)
      })

      const video = container.querySelector("video")
      Object.defineProperty(video, "videoWidth", { configurable: true, value: w })
      Object.defineProperty(video, "videoHeight", { configurable: true, value: h })

      act(() => {
        video.dispatchEvent(new Event("loadedmetadata", { bubbles: true }))
      })

      expect(video.parentElement.style.aspectRatio).toBe(expected)

      act(() => root.unmount())
      container.remove()
    }
  })

  it("preserves the cover image's natural aspect ratio without fixed aspect classes or cropping", () => {
    const html = renderToStaticMarkup(
      <ReelCard
        reel={{ ...baseReel, thumbnailUrl: "https://cdn.example.com/cover.jpg" }}
        onSelect={() => {}}
      />,
    )

    expect(html).toContain("w-full h-auto block")
    expect(html).not.toContain("aspect-[3/4]")
    expect(html).not.toContain("aspect-[9/16]")
  })

  it("falls back cleanly to video preview when an older reel's thumbnail fails to load", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(
        <ReelCard
          reel={{ ...baseReel, thumbnailUrl: "https://cdn.example.com/broken.jpg" }}
          onSelect={() => {}}
        />,
      )
    })

    const image = container.querySelector("img")
    expect(image).not.toBeNull()
    act(() => {
      image.dispatchEvent(new Event("error", { bubbles: true }))
    })

    expect(container.innerHTML).toContain("#t=0.1")

    act(() => root.unmount())
    container.remove()
  })

  it("distributes 6 reels across all 4 columns without leaving column 4 empty even when column 2 has a tall custom cover", () => {
    const sixReels = [
      { ...baseReel, id: "r1" },
      { ...baseReel, id: "r2-tall" }, // Ultra-tall flowchart cover in col 2!
      { ...baseReel, id: "r3" },
      { ...baseReel, id: "r4" },
      { ...baseReel, id: "r5" },
      { ...baseReel, id: "r6" },
    ]
    const measuredRatios = {
      r1: 1.0,
      "r2-tall": 2.8, // Tall infographic cover (1 : 2.8)
      r3: 1.0,
      r4: 0.75,
      r5: 0.75,
      r6: 1.0,
    }

    const cols = distributeReelsIntoMasonryColumns(sixReels, 4, measuredRatios)
    expect(cols).toHaveLength(4)
    // Every single one of the 4 columns MUST have at least 1 Reel (Column 4 is NOT empty!)
    expect(cols[0].length).toBeGreaterThanOrEqual(1)
    expect(cols[1].length).toBe(1) // Tall col 2 isn't overloaded with a 2nd card!
    expect(cols[2].length).toBeGreaterThanOrEqual(1)
    expect(cols[3].length).toBeGreaterThanOrEqual(1)
    expect(cols[3][0].reel.id).toBe("r4")
  })

  it("resolves responsive column counts accurately for mobile, tablet, laptop, and desktop", () => {
    expect(resolveMasonryColumnCount(375)).toBe(2)
    expect(resolveMasonryColumnCount(768)).toBe(3)
    expect(resolveMasonryColumnCount(1150)).toBe(4)
    expect(resolveMasonryColumnCount(1440)).toBe(5)
  })

  it("renders independent vertical masonry column tracks", () => {
    const reels = [
      { ...baseReel, id: "1", thumbnailUrl: "https://cdn.example.com/1.jpg" },
      { ...baseReel, id: "2", thumbnailUrl: "https://cdn.example.com/2.jpg" },
      { ...baseReel, id: "3", thumbnailUrl: "https://cdn.example.com/3.jpg" },
      { ...baseReel, id: "4", thumbnailUrl: "https://cdn.example.com/4.jpg" },
    ]
    const html = renderToStaticMarkup(<ReelGrid reels={reels} onReelClick={() => {}} />)

    expect(html).toContain('data-testid="reel-masonry-grid"')
    expect(html).toContain('data-masonry-column="0"')
    expect(html).toContain('data-masonry-column="3"')
  })

  it("plays video on hover, pauses and restores thumbnail on leave, and works repeatedly inside React.StrictMode", async () => {
    vi.useFakeTimers()
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.resolve())
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {})

    const hoverReel = {
      ...baseReel,
      id: "hover-1",
      thumbnailUrl: "https://cdn.example.com/thumb1.jpg",
      videoUrl: "https://cdn.example.com/video1.mp4",
    }

    act(() => {
      root.render(
        <React.StrictMode>
          <ReelCard reel={hoverReel} onSelect={() => {}} />
        </React.StrictMode>,
      )
    })

    const cardEl = container.firstElementChild
    const videoEl = container.querySelector("video")

    // StrictMode mount MUST NOT strip the video's src attribute
    expect(videoEl.getAttribute("src")).toBe("https://cdn.example.com/video1.mp4")
    expect(videoEl.style.opacity).toBe("0")

    // Hover #1: enter -> wait 200ms -> video plays & shows
    await act(async () => {
      cardEl.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
      vi.advanceTimersByTime(220)
      await Promise.resolve()
    })
    expect(playSpy).toHaveBeenCalledTimes(1)
    expect(videoEl.style.opacity).toBe("1")

    // Leave #1: video pauses & hides back to thumbnail
    act(() => {
      cardEl.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }))
    })
    expect(pauseSpy).toHaveBeenCalled()
    expect(videoEl.style.opacity).toBe("0")

    // Hover #2 (consecutive hover): plays cleanly again
    await act(async () => {
      cardEl.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
      vi.advanceTimersByTime(220)
      await Promise.resolve()
    })
    expect(playSpy).toHaveBeenCalledTimes(2)
    expect(videoEl.style.opacity).toBe("1")

    act(() => root.unmount())
    playSpy.mockRestore()
    pauseSpy.mockRestore()
    vi.useRealTimers()
    container.remove()
  })
})
