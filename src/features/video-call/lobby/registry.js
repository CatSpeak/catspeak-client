import { getCommunityLang, getProfilePath } from "@/shared/utils/navigation"
import { FEATURES } from "@/shared/config/featureFlags"
import { resolveNavigationPath } from "@/features/navigation/hooks/useActiveLink"
import { getSafeHttpUrlOrRelative, hasControlCharacter } from "@/shared/utils/safeUrl"

export const scenes = {
  lobby: () => import("./world/lobby/lobby"),
  classroom: () => import("./world/rooms/classroom"),
  studio: () => import("./world/rooms/studio"),
  catSpeakRoom: () => import("./world/rooms/catSpeakRoom"),
  resourcesRoom: () => import("./world/rooms/resourcesRoom"),
  coursesRoom: () => import("./world/rooms/coursesRoom"),
  aiTutorRoom: () => import("./world/rooms/aiTutorRoom"),
  workspaceRoom: () => import("./world/rooms/workspaceRoom"),
  communityRoom: () => import("./world/rooms/communityRoom"),
}

export const SCENE_IDS = Object.freeze(Object.keys(scenes))

export function isValidScene(scene) {
  return typeof scene === "string" && Object.hasOwn(scenes, scene)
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
  classes: { path: "/explore-courses?type=classes" },
  teachers: { path: "/explore-courses?type=teachers" },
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
  help: { path: "/help" },
  pricing: { path: "/pricing" },
  levelAssessment: { path: "/ai-tutor/level-assessment" },
  learningPath: { path: "/ai-tutor/learning-path" },
  speakingRoom: { path: "/ai-tutor/speaking-room" },
  vocabularyNotebook: { path: "/ai-tutor/vocabulary-notebook" },
  dashboard: { path: "/workspace/dashboard" },
  myRooms: { path: "/workspace/rooms" },
  recordings: { path: "/workspace/recordings" },
  workspaceReels: { path: "/workspace/reels" },
  myLearning: { path: "/workspace/learning" },
  vocabularyGalaxy: { path: FEATURES.vocabGalaxy ? "/workspace/vocabulary-galaxy" : "/workspace/vocabulary" },
  myEvents: { path: "/workspace/events" },
  myCourses: { path: "/workspace/courses" },
  teachingTasks: { path: "/workspace/teaching-tasks" },
  classSchedule: { path: "/workspace/schedule" },
  manageMaterials: { path: "/workspace/materials" },
  vouchers: { path: "/workspace/vouchers" },
  analytics: { path: "/workspace/analytics" },
  trustScore: { path: "/workspace/trust-score" },
}
