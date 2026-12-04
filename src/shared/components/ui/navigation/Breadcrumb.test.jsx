import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import Breadcrumb from "./Breadcrumb"

describe("ISS-75: Breadcrumb links meet AA contrast in light mode", () => {
  const html = renderToStaticMarkup(
    <Breadcrumb
      items={[
        { label: "Workspace", onClick: () => {} },
        { label: "Materials" },
      ]}
    />,
  )

  it("uses the darker #595959 token for links and separators", () => {
    expect(html).toContain("text-[#595959]")
    expect(html).not.toContain("text-[#7b7979]")
  })

  it("keeps the dark-mode #AAAAAA token", () => {
    expect(html).toContain("dark:text-[#AAAAAA]")
  })

  it("truncates long intermediate segments on mobile with compact spacing and focus rings", () => {
    const longHtml = renderToStaticMarkup(
      <Breadcrumb
        items={[
          { label: "Workspace", onClick: () => {} },
          { label: "Very Long Course Name For Mobile 390px Test", onClick: () => {} },
          { label: "Lesson" },
        ]}
      />,
    )

    expect(longHtml).toContain("gap-1.5 sm:gap-2.5")
    expect(longHtml).toContain("max-w-[110px] sm:max-w-[240px]")
    expect(longHtml).toContain('title="Very Long Course Name For Mobile 390px Test"')
    expect(longHtml).toContain("focus-visible:ring-2")
  })
})
