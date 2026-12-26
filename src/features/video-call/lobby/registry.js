import { getCommunityLang, getProfilePath } from "@/shared/utils/navigation"
import { resolveNavigationPath } from "@/features/navigation/hooks/useActiveLink"
import { getSafeHttpUrlOrRelative, hasControlCharacter } from "@/shared/utils/safeUrl"

export const scenes = {
  lobby: () => import("./world/lobby"),
  classroom: () => import("./world/classroom"),
  studio: () => import("./world/studio"),
  catSpeakRoom: () => import("./world/catSpeakRoom"),
}

export function resolveDestination(path, lang) {
  if (!path?.startsWith("/") || hasControlCharacter(path)) return null
  const code = ["en", "vi", "ja", "zh"].includes(lang) ? lang : getCommunityLang()
  return getSafeHttpUrlOrRelative(resolveNavigationPath(path, code))
}

export const actions = {
  catSpeak: { path: "/cat-speak/news" },
  community: { path: "/community" },
  globalNews: { path: "/cat-speak/global-news" },
  practice: { path: "/ai-tutor/vocabulary-notebook" },
  courses: { path: "/explore-courses" },
  events: { path: "/cat-speak/calendar" },
  reels: { path: "/cat-speak/reels" },
  letters: { path: "/cat-speak/letters" },
  messages: { path: "/chat" },
  resources: { path: "/resources" },
  social: { group: "catSpeak" },
  workspace: { path: user => getProfilePath(user?.accountId || user?.id) },
  personal: { group: "account" },
  desk: { panel: "desk" },
  cards: { panel: "cards" },
}
