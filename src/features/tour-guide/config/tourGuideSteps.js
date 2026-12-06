// TASK-183: mascot art is loaded lazily instead of eagerly importing all 8
// PNGs (~677 KB). `mascot` is a dynamic import loader consumed by
// TourGuideMascot, so only the visible step (and any preloaded next step) is
// fetched. All user-facing copy lives in `tourGuide` i18n (vi/en/zh/ja).
export const TOTAL_TOUR_STEPS = 8

export const TOUR_STEPS = [
  {
    stepIndex: 1,
    id: "welcome",
    isModal: true,
    route: "/community",
    targetSelector: null,
    mascot: () => import("../assets/mascot/mascot_step1_welcome.png"),
    primaryKind: "start",
  },
  {
    stepIndex: 2,
    id: "community-switcher",
    isModal: false,
    route: "/community",
    targetSelector: '[data-tour="community-switcher"]',
    mobileTargetSelector: '[data-tour="mobile-menu-trigger"]',
    preferredPosition: "bottom-left",
    mascot: () => import("../assets/mascot/mascot_step2_community.png"),
  },
  {
    stepIndex: 3,
    id: "language-switcher",
    isModal: false,
    route: "/community",
    targetSelector: '[data-tour="language-switcher"]',
    mobileTargetSelector: '[data-tour="mobile-menu-trigger"]',
    preferredPosition: "bottom-right",
    mascot: () => import("../assets/mascot/mascot_step3_display_lang.png"),
  },
  {
    stepIndex: 4,
    id: "session-action-buttons",
    isModal: false,
    route: "/community",
    targetSelector: '[data-tour="session-action-buttons"]',
    preferredPosition: "bottom-center",
    mascot: () => import("../assets/mascot/mascot_step4_actions.png"),
  },
  {
    stepIndex: 5,
    id: "rooms-category-section",
    isModal: false,
    route: "/community",
    targetSelector: '[data-tour="rooms-category-section"]',
    preferredPosition: "top-center",
    mascot: () => import("../assets/mascot/mascot_step5_rooms.png"),
  },
  {
    stepIndex: 6,
    id: "header-search-filter",
    isModal: false,
    route: "/community",
    targetSelector: '[data-tour="header-search-filter"]',
    preferredPosition: "bottom-center",
    mascot: () => import("../assets/mascot/mascot_step6_search.png"),
  },
  {
    stepIndex: 7,
    id: "main-sidebar",
    isModal: false,
    route: "/community",
    targetSelector: '[data-tour="main-sidebar"]',
    mobileTargetSelector: '[data-tour="mobile-menu-trigger"]',
    preferredPosition: "right-center",
    mascot: () => import("../assets/mascot/mascot_step7_sidebar.png"),
  },
  {
    stepIndex: 8,
    id: "completion",
    isModal: true,
    route: "/community",
    targetSelector: null,
    mascot: () => import("../assets/mascot/mascot_step8_ready.png"),
    primaryKind: "start",
  },
]
