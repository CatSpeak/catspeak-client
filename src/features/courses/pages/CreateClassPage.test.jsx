// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { CommissionNotice } from "./CreateClassPage"

describe("CreateClassPage commission policy notice", () => {
  it("opens the localized policy page in a safe new tab", () => {
    const html = renderToStaticMarkup(
      <CommissionNotice
        language="ja"
        message="Phí hoa hồng hệ thống 8% (80.000 VND) sẽ được khấu trừ."
        linkLabel="詳細条件を見る"
      />,
    )

    expect(html).toContain('href="/ja/commission-policy"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain("詳細条件を見る")
    expect(html).toContain("Phí hoa hồng hệ thống 8%")
  })
})
