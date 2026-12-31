import {
  Home,
  LayoutDashboard,
  GraduationCap,
  Settings,
  Briefcase,
  User,
  CreditCard,
  Newspaper,
  Calendar,
  Mic,
  Film,
  Mail,
  BookOpen,
  DoorOpen,
  Globe,
  BarChart,
  CalendarDays,
  Compass,
  Folder,
  Ticket,
  Bookmark,
  Orbit,
  ClipboardCheck,
  Bot,
  Target,
  Layers,
  Gamepad2,
  Dumbbell,
  ShoppingBag,
  IdCard,
  PawPrint,
  Cat,
  ShieldCheck,
} from "lucide-react"
import { FEATURES } from "@/shared/config/featureFlags"
import { DEFAULT_COMMUNITY_LANG } from "@/shared/utils/navigation"

/**
 * BA-TASK-04: Workspace navigation grouped by audience.
 *
 * Student / Guest see three groups (spaceAndMeetings, learningAndProgress,
 * personalAndUtilities). Teachers see two groups (onlineClassroom and a
 * teacher-specific personalAndUtilities group). Items only carry badge and
 * indicator descriptors; live values are supplied by `useSidebarBadges`.
 */
const vocabularyNavItem = FEATURES.vocabGalaxy
  ? {
      key: "vocabularyGalaxy",
      path: "/game/vocabulary-galaxy",
      icon: Orbit,
    }
  : {
      key: "vocabularyNotebook",
      path: "/workspace/vocabulary",
      icon: Bookmark,
      badge: "vocabCount",
    }

/**
 * Cat Speak Game (sau cờ VITE_FF_LANG_GAME): một icon trên dock, panel chứa các tab của game.
 * Game chỉ có nội dung cho en, zh, ja nên ẩn với `vi`.
 * Giữ cùng thứ tự với GAME_TABS trong features/cat-game/constants/catGame.js.
 * Key dùng tiền tố `game` vì sidebar xử lý riêng key `profile`.
 */
const GAME_EXCLUDE_LANGS = ["vi"]
const gameNavItems = [
  { 
    key: "gameHome", 
    path: "/game/home", 
    icon: PawPrint, 
    excludeLangs: GAME_EXCLUDE_LANGS 
  },
  {
    key: "gameLearn",
    path: "/game/learn",
    icon: BookOpen,
    excludeLangs: GAME_EXCLUDE_LANGS,
  },
  {
    key: "gamePractice",
    path: "/game/practice",
    icon: Dumbbell,
    excludeLangs: GAME_EXCLUDE_LANGS,
  },
  // Ngân hà từ vựng (hoặc Sổ từ vựng khi tắt cờ vocabGalaxy) nằm trong menu game, không còn ở Workspace.
  { ...vocabularyNavItem, excludeLangs: GAME_EXCLUDE_LANGS },
  {
    key: "gameCat",
    path: "/game/cat",
    localGame: true,
    icon: Cat,
    excludeLangs: GAME_EXCLUDE_LANGS,
  },
  {
    key: "gameShop",
    path: "/game/shop",
    localGame: true,
    icon: ShoppingBag,
    excludeLangs: GAME_EXCLUDE_LANGS,
  },
  {
    key: "gameProgress",
    path: "/game/progress",
    icon: BarChart,
    excludeLangs: GAME_EXCLUDE_LANGS,
  },
  {
    key: "gameProfile",
    path: "/game/profile",
    icon: IdCard,
    excludeLangs: GAME_EXCLUDE_LANGS,
  },
]

export const workspaceGroups = [
  {
    key: "spaceAndMeetings",
    labelKey: "spaceAndMeetings",
    roles: ["Student"],
    items: [
      {
        key: "myRooms",
        path: "/workspace/rooms",
        icon: DoorOpen,
        indicator: "hasActiveRoom",
      },
      {
        key: "recordings",
        path: "/workspace/recordings",
        icon: Mic,
        badge: "recordingsCount",
      },
      {
        key: "workspaceReels",
        path: "/workspace/reels",
        icon: Film,
      },
    ],
  },
  {
    key: "learningAndProgress",
    labelKey: "learningAndProgress",
    roles: ["Student"],
    items: [
      { key: "myLearning", path: "/workspace/learning", icon: BookOpen },
      {
        key: "myEvents",
        path: "/workspace/events",
        icon: Ticket,
        indicator: "hasUpcomingCalendar",
      },
    ],
  },
  {
    key: "personalAndUtilities",
    labelKey: "personalAndUtilities",
    roles: ["Student"],
    items: [
      {
        key: "dashboard",
        path: "/workspace/dashboard",
        icon: LayoutDashboard,
        roles: ["Student"],
      },
    ],
  },
  {
    key: "onlineClassroom",
    labelKey: "onlineClassroom",
    roles: ["Teacher"],
    items: [
      {
        key: "dashboard",
        path: "/workspace/dashboard",
        icon: LayoutDashboard,
      },
      { key: "myCourses", path: "/workspace/courses", icon: GraduationCap },
      {
        key: "teachingTasks",
        path: "/workspace/teaching-tasks",
        icon: ClipboardCheck,
      },
      { key: "selfStudy", path: "/workspace/learning", icon: BookOpen },
      {
        key: "myEvents",
        path: "/workspace/events",
        icon: Ticket,
        indicator: "hasUpcomingCalendar",
      },
      {
        key: "manageMaterials",
        path: "/workspace/materials",
        icon: Folder,
      },
      {
        key: "vouchers",
        path: "/workspace/vouchers",
        icon: Ticket,
        roles: ["Teacher"],
      },
      { key: "analytics", path: "/workspace/analytics", icon: BarChart },
      {
        key: "trustScore",
        path: "/workspace/trust-score",
        icon: ShieldCheck,
        roles: ["Teacher"],
      },
    ],
  },
  {
    key: "teacherPersonalAndUtilities",
    labelKey: "personalAndUtilities",
    roles: ["Teacher"],
    items: [
      {
        key: "teachingRooms",
        path: "/workspace/rooms",
        icon: DoorOpen,
        indicator: "hasActiveRoom",
      },
      {
        key: "sessionRecordings",
        path: "/workspace/recordings",
        icon: Mic,
        badge: "recordingsCount",
      },
      {
        key: "teacherReels",
        path: "/workspace/reels",
        icon: Film,
      },
    ],
  },
]

/**
 * A group is visible when it has no role restriction or when the current
 * teacher state matches. `isTeacher === null` means the role is still
 * unresolved: student groups stay visible (guest fallback) while teacher
 * groups remain fail-closed.
 */
export const isNavGroupVisible = (group, { isTeacher } = {}) => {
  if (!group) return false
  if (!Array.isArray(group.roles) || group.roles.length === 0) return true
  if (group.roles.includes("Teacher")) return isTeacher === true
  if (group.roles.includes("Student")) return isTeacher !== true
  return true
}

export const getWorkspaceGroupsForRole = ({ isTeacher } = {}) =>
  workspaceGroups.filter((group) => isNavGroupVisible(group, { isTeacher }))

// Legacy flat consumers (landing header dropdown, docked sidebar) only need
// one entry per destination; the grouped views use `workspaceGroups` directly.
const flattenGroupItems = (groups) => {
  const seenPaths = new Set()
  const items = []
  for (const group of groups) {
    for (const item of group.items) {
      if (seenPaths.has(item.path)) continue
      seenPaths.add(item.path)
      items.push(item)
    }
  }
  return items
}

export const navSections = [
  {
    key: "main",
    labelKey: null,
    items: [
      { key: "community", path: "/community", icon: Home },
      {
        key: "exploreCourses",
        label: "Explore Courses",
        path: "/explore-courses",
        icon: Compass,
      },
      {
        key: "learningResources",
        label: "Resource Hub",
        path: "/resources",
        icon: Globe,
      },
    ],
  },
  {
    key: "catSpeak",
    labelKey: "catSpeak",
    defaultLabel: "Cat Speak",
    maxInitial: 6,
    items: [
      { key: "globalNews", path: "/cat-speak/global-news", icon: Globe },
      { key: "catSpeakNews", path: "/cat-speak/news", icon: Newspaper },
      { key: "reels", path: "/cat-speak/reels", icon: Film },
      { key: "letters", path: "/cat-speak/letters", icon: Mail },
      { key: "events", path: "/cat-speak/calendar", icon: Calendar },
    ],
  },
  {
    key: "game",
    labelKey: "game",
    defaultLabel: "Cat Speak Game",
    excludeLangs: GAME_EXCLUDE_LANGS,
    items: gameNavItems,
  },
  {
    key: "aiTutor",
    labelKey: "aiTutor",
    defaultLabel: "Gia sư AI",
    excludeLangs: ["en", "ja"],
    maxInitial: 5,
    items: [
      {
        key: "levelAssessment",
        path: "/ai-tutor/level-assessment",
        icon: Target,
        lang: "zh",
      },
      {
        key: "learningPath",
        path: "/ai-tutor/learning-path",
        icon: CalendarDays,
        lang: "zh",
      },
      {
        key: "speakingRoom",
        path: "/ai-tutor/speaking-room",
        icon: Mic,
        lang: "zh",
      },
      {
        key: "vocabularyNotebook",
        path: "/ai-tutor/vocabulary-notebook",
        icon: Layers,
        lang: "zh",
      },
    ],
  },
  {
    key: "workspace",
    labelKey: "workspace",
    defaultLabel: "My Workspace",
    maxInitial: 5,
    groups: workspaceGroups,
    get items() {
      return flattenGroupItems(this.groups)
    },
  },
]

export const dockNavGroups = [
  {
    key: "main",
    items: [
      { key: "community", icon: Home, path: "/community", hasSublinks: false },
      {
        key: "catSpeak",
        icon: Globe,
        path: "/cat-speak/global-news",
        hasSublinks: true,
      },
      {
        key: "aiTutor",
        icon: Bot,
        path: "/ai-tutor/learning-path",
        hasSublinks: true,
        lang: "zh",
      },
    ],
  },
  {
    key: "secondary",
    items: [
      {
        key: "exploreCourses",
        icon: Compass,
        path: "/explore-courses",
        hasSublinks: false,
      },
      {
        key: "learningResources",
        icon: LayoutDashboard,
        path: "/resources",
        hasSublinks: false,
      },
      {
        key: "game",
        icon: Gamepad2,
        path: "/game/home",
        hasSublinks: true,
        excludeLangs: GAME_EXCLUDE_LANGS,
      },
    ],
  },
  {
    key: "workspace",
    items: [
      {
        key: "workspace",
        icon: Briefcase,
        path: "/workspace",
        hasSublinks: true,
      },
    ],
  },
]

export const TEACHER_ONLY_TABS = [
  "myCourses",
  "myClass",
  "analytics",
  "trustScore",
  "teachingTasks",
  "manageMaterials",
  "vouchers",
]

export const isNavItemVisible = (
  item,
  {
    currentLang,
    isAuthenticated,
    activeRole,
    isTeacher,
    isStudent,
    isHorizontal = false,
  } = {},
) => {
  if (!item) return false
  if (item.hideInSidebar) return false
  if (item.lang && currentLang && item.lang !== currentLang) return false
  if (
    item.excludeLangs &&
    currentLang &&
    item.excludeLangs.includes(currentLang)
  )
    return false
  if (
    item.supportedLangs &&
    currentLang &&
    !item.supportedLangs.includes(currentLang)
  )
    return false
  if (isHorizontal && item.showOnHorizontalBar === false) return false
  if (item.isPrivate && !isAuthenticated) return false
  // Trang game chỉ chạy bằng dữ liệu tại chỗ (chưa có API): ẩn ở chế độ API của game (VITE_FF_GAME_API).
  if (item.localGame && FEATURES.gameApi) return false
  // Guest/unresolved role: role-scoped items stay hidden (fail-closed).
  if (item.roles && !activeRole) return false
  if (item.roles && activeRole && !item.roles.includes(activeRole)) return false
  // Teacher-only items stay hidden unless the current user is a Teacher.
  if (Array.isArray(item.roles) && item.roles.includes("Teacher") && isTeacher !== true)
    return false
  if (TEACHER_ONLY_TABS.includes(item.key)) {
    if (isStudent) return false
    if (isTeacher === false) return false
  }
  return true
}

/** Sổ từ vựng (khi tắt cờ vocabGalaxy) nằm dưới /workspace nhưng mục của nó ở menu game, nên dock sáng ở Game. */
const VOCABULARY_PATH = /^\/workspace\/vocabulary(?:\/|$)/

export const getActiveDockSection = (pathname) => {
  if (!pathname) return "community"
  const cleanPath = pathname.replace(/^\/(?:zh|en|vi|ja)(?=\/|$)/, "")
  if (/^\/game(?:\/|$)/.test(cleanPath) || VOCABULARY_PATH.test(cleanPath)) {
    return "game"
  }
  if (cleanPath.startsWith("/pricing")) {
    return "pricing"
  }
  if (cleanPath.startsWith("/workspace") || cleanPath.includes("/workspace")) {
    return "workspace"
  }
  if (
    cleanPath.includes("/ai-tutor") ||
    cleanPath.includes("/learning-path") ||
    cleanPath.includes("/cat-speak/placement-test")
  ) {
    return "aiTutor"
  }
  if (cleanPath.includes("/cat-speak")) return "catSpeak"
  if (cleanPath.includes("/profile")) return "profile"
  if (cleanPath.includes("/explore-courses")) return "exploreCourses"
  if (cleanPath.includes("/resources")) return "learningResources"
  if (cleanPath.includes("/community")) return "community"
  return "community"
}

export const navLinks = [
  {
    key: "community",
    path: "/community",
    icon: Home,
  },
  {
    key: "catSpeak",
    hasDropdown: true,
    icon: Globe,
    subItems: [
      { key: "globalNews", path: "/cat-speak/global-news", icon: Globe },
      { key: "catSpeakNews", path: "/cat-speak/news", icon: Newspaper },
      { key: "reels", path: "/cat-speak/reels", icon: Film },
      { key: "letters", path: "/cat-speak/letters", icon: Mail },
      { key: "events", path: "/cat-speak/calendar", icon: Calendar },
    ],
  },
  {
    key: "aiTutor",
    hasDropdown: true,
    icon: Bot,
    lang: "zh",
    subItems: [
      {
        key: "levelAssessment",
        path: "/ai-tutor/level-assessment",
        icon: Target,
        lang: "zh",
      },
      {
        key: "learningPath",
        path: "/ai-tutor/learning-path",
        icon: CalendarDays,
        lang: "zh",
      },
      {
        key: "speakingRoom",
        path: "/ai-tutor/speaking-room",
        icon: Mic,
        lang: "zh",
      },
      {
        key: "vocabularyNotebook",
        path: "/ai-tutor/vocabulary-notebook",
        icon: Layers,
        lang: "zh",
      },
    ],
  },
  {
    key: "game",
    hasDropdown: true,
    icon: Gamepad2,
    excludeLangs: GAME_EXCLUDE_LANGS,
    subItems: gameNavItems,
  },
  {
    key: "horizontalBar-secondary",
    label: "Horizontal bar",
    isHorizontalBar: true,
    showOnHorizontalBar: false,
  },
  {
    key: "exploreCourses",
    label: "Explore Courses",
    path: "/explore-courses",
    icon: Compass,
  },
  {
    key: "learningResources",
    label: "Resource Hub",
    path: "/resources",
    icon: LayoutDashboard,
  },
  {
    key: "horizontalBar-workspace",
    label: "Horizontal bar",
    isHorizontalBar: true,
    showOnHorizontalBar: false,
  },
  {
    key: "workspace",
    hasDropdown: true,
    icon: Briefcase,
    requiresAuth: true,
    groups: workspaceGroups,
    get subItems() {
      return flattenGroupItems(this.groups)
    },
  },
]

export const settingNavLinks = [
  { key: "systemConfig", path: "/setting/system", icon: Settings },
  {
    key: "accountInfo",
    path: "/setting/account",
    icon: User,
    isPrivate: true,
  },
  {
    key: "instructor",
    path: "/setting/instructor",
    icon: GraduationCap,
    isPrivate: true,
  },
  { key: "billing", path: "/billing", icon: CreditCard, isPrivate: true },
]

export const footerLinks = [
  { key: "pricing", path: "/pricing", icon: CreditCard },
]
