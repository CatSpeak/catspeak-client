import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import SpeakingRoomFilterTabs from "./SpeakingRoomFilterTabs"

describe("SpeakingRoomFilterTabs mobile layout", () => {
  it("wraps chips instead of clipping the last HSK 6 chip", () => {
    const html = renderToStaticMarkup(
      <SpeakingRoomFilterTabs
        tabs={[
          { id: "all", label: "Tất cả" },
          { id: "hsk6", label: "HSK 6" },
        ]}
        selectedFilter="all"
        onSelectFilter={() => {}}
      />,
    )

    expect(html).toContain("flex-wrap")
    expect(html).not.toContain("flex-nowrap")
    expect(html).toContain("px-3 py-1.5 sm:px-4 sm:py-2")
    expect(html).toContain("gap-1.5 sm:gap-2")
  })
})
