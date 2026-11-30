// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/i18n", () => ({
  translations: {
    vi: { meta: { appTitle: "VI Title" } },
    en: { meta: { appTitle: "EN Title" } },
    zh: { meta: { appTitle: "ZH Title" } },
    ja: { meta: { appTitle: "JA Title" } },
  },
  languageNames: { vi: "Tiếng Việt", en: "English", zh: "中文", ja: "日本語" },
}))

import { LanguageProvider, useLanguage } from "./LanguageContext"

const Probe = () => {
  const { language, setLanguage } = useLanguage()
  return (
    <button type="button" onClick={() => setLanguage("en")}>
      {language}
    </button>
  )
}

describe("LanguageContext document metadata", () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.lang = ""
    document.title = ""
  })

  it("syncs document lang and title with the active language", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      )
    })

    expect(document.documentElement.lang).toBe("vi")
    expect(document.title).toBe("VI Title")

    act(() => container.querySelector("button").click())

    expect(document.documentElement.lang).toBe("en")
    expect(document.title).toBe("EN Title")

    act(() => root.unmount())
    container.remove()
  })
})
