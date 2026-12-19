// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import IntroVideoSection from "./IntroVideoSection"
import { IMAGE_BASE_URL } from "@/shared/utils/imageUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  useAuthenticatedMediaUrl: (url) => ({
    source: url,
    url,
    isLoading: false,
    error: null,
  }),
}))

vi.mock("./IntroVideoModal", () => ({
  default: ({ open, url }) =>
    open ? <div data-testid="intro-modal" data-url={url} /> : null,
}))

const dict = {
  profile: {
    teacherProfile: {
      introVideo: "Intro Video",
      noVideo: "No intro video",
      videoError: "Cannot play video",
      retry: "Retry",
      openVideo: "Open video",
    },
  },
}

let root = null

const renderSection = (url) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<IntroVideoSection url={url} t={dict} />)
  })
  return container
}

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("P3 Media URLs: IntroVideoSection", () => {
  it("blocks unsafe URLs without rendering <video>", () => {
    const container = renderSection("//evil.example/intro.webm")
    expect(container.querySelector("video")).toBeNull()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Cannot play video",
    )
  })

  it("normalizes relative storage paths and handles <video> error + url change reset cleanly", () => {
    const container = renderSection("videos/teacher-intro.mp4")
    const video = container.querySelector("video")
    expect(video).toBeTruthy()
    expect(video.getAttribute("src")).toBe(
      `${IMAGE_BASE_URL}/videos/teacher-intro.mp4`,
    )

    act(() => {
      video.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Cannot play video",
    )

    // Updating url prop resets error state automatically without stale hasError
    act(() => {
      root.render(
        <IntroVideoSection url="http://127.0.0.1:5199/intro.webm" t={dict} />,
      )
    })
    const nextVideo = container.querySelector("video")
    expect(nextVideo).toBeTruthy()
    expect(nextVideo.getAttribute("src")).toBe("http://127.0.0.1:5199/intro.webm")
  })
})
