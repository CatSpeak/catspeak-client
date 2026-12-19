import { describe, expect, it } from "vitest"
import { isSocialPreviewBot } from "../botDetector.js"

describe("isSocialPreviewBot", () => {
  it.each([
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "Meta-ExternalAgent/1.1",
    "Twitterbot/1.0",
    "Bytespider; spider-feedback@bytedance.com",
    "ZaloBot/1.0",
    "TelegramBot (like TwitterBot)",
    "WhatsApp/2.23.20.0",
    "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
    "Discordbot/2.0",
    "LinkedInBot/1.0",
    "SkypeUriPreview Preview/0.5",
    "MicrosoftPreview/1.0",
    "PinterestBot/1.0",
    "Linespider/1.0",
    "kakaotalk-scrap/1.0",
    "redditbot/1.0",
    "Mastodon/4.0",
    "Bluesky/1.0",
    "Iframely/1.3.1",
    "ia_archiver",
  ])("detects %s", (userAgent) => {
    expect(isSocialPreviewBot(userAgent)).toBe(true)
  })

  describe("Zalo crawlers", () => {
    it.each([
      ["ZaloBot/1.0", "ZaloBot"],
      ["ZaloBot/1.0 (+https://zalo.me)", "ZaloBot with contact"],
      ["Zalo-OpenAPI/1.0", "Zalo OpenAPI"],
      ["zalo-bot/1.0", "lowercase zalo-bot"],
      ["ZaloPC/24.08", "ZaloPC"],
      ["Zalo/1.0", "standalone Zalo version (no browser tokens)"],
      ["Zalo/1.0 (+http://zaloapp.com)", "standalone Zalo version with contact"],
    ])("treats %s as a crawler (%s)", (userAgent) => {
      expect(isSocialPreviewBot(userAgent)).toBe(true)
    })
  })

  describe("Zalo in-app browser", () => {
    it.each([
      [
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 ZaloTheme/light Zalo/24.08",
        "iOS with ZaloTheme",
      ],
      [
        "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo/23.12",
        "iOS webview",
      ],
      [
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari/604.1 Zalo/24.08",
        "iOS webview with Safari token",
      ],
      [
        "Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 Zalo/24.08",
        "Android webview",
      ],
      [
        "Mozilla/5.0 (Linux; Android 12; Redmi Note 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36 ZaloTheme/light",
        "Android with ZaloTheme",
      ],
    ])("keeps %s on the SPA (%s)", (userAgent) => {
      expect(isSocialPreviewBot(userAgent)).toBe(false)
    })
  })

  it.each([
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) FBAN/FBIOS;FBAV/400.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Line/14.0.0",
    "Mozilla/5.0 (Linux; Android 13) Instagram 300.0.0.0 Android",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.0 Safari/605.1.15",
    "",
  ])("does not treat %s as a preview bot", (userAgent) => {
    expect(isSocialPreviewBot(userAgent)).toBe(false)
  })

  it("handles missing user agents", () => {
    expect(isSocialPreviewBot(undefined)).toBe(false)
    expect(isSocialPreviewBot(null)).toBe(false)
  })

  it("keeps real in-app browsers on the SPA even when a bot token is present", () => {
    expect(isSocialPreviewBot("Mozilla/5.0 FBAN/FBIOS facebookexternalhit/1.1")).toBe(false)
    expect(isSocialPreviewBot("Mozilla/5.0 (Linux; Android 13) Mobile Zalo/24.08 ZaloBot/1.0")).toBe(
      false,
    )
  })
})
