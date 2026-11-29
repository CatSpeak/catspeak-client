// Real in-app browsers must never be treated as crawlers: they render the SPA.
const WEBVIEW_TOKENS = /\b(FBAN|FBAV|FB_IAB|Instagram|Line\/)/i
// Zalo app webview markers: ZaloTheme is only sent by the app, and Zalo/<version>
// only identifies an app browser when a normal browser token is present too.
const ZALO_APP_TOKEN = /ZaloTheme|Zalo\//i
const ZALO_BROWSER_HINT = /Mobile|AppleWebKit|iPhone|iPad|Android|Chrome\/|Safari\//i

function isKnownInAppBrowser(userAgent) {
  if (WEBVIEW_TOKENS.test(userAgent)) return true
  if (/ZaloTheme/i.test(userAgent)) return true
  return ZALO_APP_TOKEN.test(userAgent) && ZALO_BROWSER_HINT.test(userAgent)
}

const EXPLICIT_SOCIAL_BOT_REGEX =
  /facebookexternalhit|Facebot|meta-externalagent|Twitterbot|Bytespider|ZaloBot|Zalo-OpenAPI|zalo-bot|ZaloPC|Zalo\/|TelegramBot|WhatsApp|Viber|Slackbot|Discordbot|LinkedInBot|SkypeUriPreview|MicrosoftPreview|Applebot|PinterestBot|Pinterest\/|Linespider|Line-Poker|kakaotalk-scrap|redditbot|Snapchat|Mastodon|Bluesky|Embedly|vkShare|Iframely|ia_archiver/i

export function isSocialPreviewBot(userAgent) {
  if (!userAgent || typeof userAgent !== "string") return false
  if (isKnownInAppBrowser(userAgent)) return false
  return EXPLICIT_SOCIAL_BOT_REGEX.test(userAgent)
}
