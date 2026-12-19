// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { getWorkshopSlides } from "../data/workshopSlides"
import WorkshopCard from "./WorkshopCard"
import CommunityMeetingModal from "./modals/CommunityMeetingModal"
import viWorkshops from "@/shared/i18n/locales/vi/components/workshops"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      workshops: {
        heroCarousel: { comingSoonTitle: "Coming soon" },
      },
    },
  }),
}))

const buildTranslations = () => ({
  workshops: {
    communityMeeting: viWorkshops.communityMeeting,
    englishWorkshop: { title: "EN", cta: "See details" },
    hskWorkshop: {
      title: "HSK",
      introText1: "a",
      introText2: "b",
      cta: "Register",
    },
    chinaWorkshop: {
      title: "China",
      introText: "a",
      introHighlight: "b",
      introClosing: "c",
      cta: "Register",
    },
    scholarshipWorkshop: {
      title: "Scholarship",
      introText: "a",
      cta: "Register",
    },
  },
})

describe("Workshop P0: community meeting slide", () => {
  it.each(["vi", "en", "zh", "ja"])(
    "puts LANGUAGE COMMUNITIES MEETING first for %s",
    (lang) => {
      const slides = getWorkshopSlides(buildTranslations(), lang)

      expect(slides[0]).toMatchObject({
        id: "community-meeting",
        modal: "communityMeeting",
        title: "LANGUAGE COMMUNITIES MEETING",
      })
      expect(slides[0].image).toContain("community-meeting.jpg")
    },
  )

  it("drops the fake coming-soon slide for non-English/Chinese locales", () => {
    const slides = getWorkshopSlides(buildTranslations(), "vi")

    expect(slides).toHaveLength(1)
    expect(slides[0].id).toBe("community-meeting")
  })
})

describe("Workshop P0: banner clarity", () => {
  it("renders the poster without blur and with mobile padding", () => {
    const slide = getWorkshopSlides(buildTranslations(), "vi")[0]

    const html = renderToStaticMarkup(
      <WorkshopCard
        slide={slide}
        variant="horizontal"
        onCtaClick={() => {}}
      />,
    )

    expect(html).not.toContain("blur-sm")
    expect(html).toContain("p-4 md:p-8 gap-3 md:gap-4")
  })

  it("uses a light scrim in carousel mode", () => {
    const slide = getWorkshopSlides(buildTranslations(), "vi")[0]

    const html = renderToStaticMarkup(
      <WorkshopCard
        slide={slide}
        variant="carousel"
        onCtaClick={() => {}}
      />,
    )

    expect(html).toContain("from-black/35 via-black/15 to-transparent")
  })
})

describe("Workshop P0: community meeting modal", () => {
  it("renders official links with safe external attributes", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(
        <CommunityMeetingModal
          open
          onClose={() => {}}
          t={{ workshops: { communityMeeting: viWorkshops.communityMeeting } }}
        />,
      )
    })

    const links = Array.from(document.querySelectorAll("a"))

    const expected = {
      "https://forms.gle/GfzfUmXa3mzsd3Wj7": "",
      "https://heyzine.com/flip-book/9d8726f887.html": "",
      "https://www.facebook.com/share/p/19rbC7QRSH/": "",
    }

    for (const href of Object.keys(expected)) {
      const link = links.find((anchor) => anchor.href === href)
      expect(link, href).toBeDefined()
      expect(link.getAttribute("target")).toBe("_blank")
      expect(link.getAttribute("rel")).toBe("noopener noreferrer")
    }

    act(() => root.unmount())
    container.remove()
  })
})
