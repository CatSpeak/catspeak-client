import { describe, expect, it } from "vitest"
import {
  dockNavGroups,
  getActiveDockSection,
  isNavItemVisible,
  navLinks,
  navSections,
  TEACHER_ONLY_TABS,
} from "./navigation"

const aiTutorSection = navSections.find((section) => section.key === "aiTutor")
const aiTutorDockItem = dockNavGroups
  .flatMap((group) => group.items)
  .find((item) => item.key === "aiTutor")
const aiTutorNavLink = navLinks.find((item) => item.key === "aiTutor")
const catSpeakSection = navSections.find(
  (section) => section.key === "catSpeak",
)
const catSpeakLevelAssessment = catSpeakSection.items.find(
  (item) => item.key === "levelAssessment",
)
const catSpeakNavLink = navLinks.find((item) => item.key === "catSpeak")
const catSpeakNavLevelAssessment = catSpeakNavLink.subItems.find(
  (item) => item.key === "levelAssessment",
)

const aiTutorEntries = [
  ...aiTutorSection.items,
  aiTutorDockItem,
  aiTutorNavLink,
  catSpeakLevelAssessment,
  catSpeakNavLevelAssessment,
].filter(Boolean)

describe("AI Tutor navigation visibility", () => {  it.each(["en", "ja"])("hides every AI Tutor entry in %s", (currentLang) => {
    expect(isNavItemVisible(aiTutorSection, { currentLang })).toBe(false)

    for (const entry of aiTutorEntries) {
      expect(isNavItemVisible(entry, { currentLang })).toBe(false)
    }
  })

  it("shows every AI Tutor entry in zh", () => {
    expect(isNavItemVisible(aiTutorSection, { currentLang: "zh" })).toBe(true)

    for (const entry of aiTutorEntries) {
      expect(isNavItemVisible(entry, { currentLang: "zh" })).toBe(true)
    }
  })

  it("ISS-35: no longer links to the empty history-progress page", () => {
    expect(aiTutorSection.items.map((item) => item.key)).not.toContain(
      "historyProgress",
    )
    expect(aiTutorNavLink.subItems.map((item) => item.key)).not.toContain(
      "historyProgress",
    )
    expect(
      JSON.stringify([navSections, navLinks, dockNavGroups]),
    ).not.toContain("/ai-tutor/history-progress")
  })
})

const getWorkspaceGroup = (groups, key) =>
  groups.find((group) => group.key === key)

const workspaceSection = navSections.find((section) => section.key === "workspace")
const workspaceNavLink = navLinks.find((item) => item.key === "workspace")
const teachingSectionGroup = getWorkspaceGroup(
  workspaceSection.groups,
  "teaching",
)
const teachingNavGroup = getWorkspaceGroup(workspaceNavLink.groups, "teaching")

const dashboardStudentItem = getWorkspaceGroup(
  workspaceSection.groups,
  "general",
).items.find((item) => item.key === "dashboard")

describe("ISS-12/ISS-61: workspace navigation and teacher-only tabs", () => {  it("no longer hides the dashboard tab from Students", () => {
    expect(TEACHER_ONLY_TABS).not.toContain("dashboard")
    expect(
      isNavItemVisible(dashboardStudentItem, {
        isAuthenticated: true,
        activeRole: "Student",
        isStudent: true,
        isTeacher: false,
      }),
    ).toBe(true)
  })

  it("still hides teacher-only tabs from Students", () => {
    for (const key of ["myCourses", "analytics", "schedule", "teachingTasks"]) {
      expect(TEACHER_ONLY_TABS).toContain(key)
    }
    expect(
      isNavItemVisible(
        { key: "teachingTasks", path: "/workspace/teaching-tasks" },
        { isStudent: true, isTeacher: false },
      ),
    ).toBe(false)
  })

  it.each([
    ["navSections", teachingSectionGroup],
    ["navLinks", teachingNavGroup],
  ])("exposes teachingTasks and schedule in %s", (_name, group) => {
    const keys = group.items.map((item) => item.key)

    expect(keys).toEqual([
      "dashboard",
      "myCourses",
      "teachingTasks",
      "schedule",
      "manageMaterials",
      "analytics",
    ])
    expect(group.items.find((item) => item.key === "teachingTasks").path).toBe(
      "/workspace/teaching-tasks",
    )
    expect(group.items.find((item) => item.key === "schedule").path).toBe(
      "/workspace/schedule",
    )
  })
})

describe("BA-TASK-02: teacher voucher sidebar entry", () => {
  const workspaceGeneralSection = getWorkspaceGroup(
    workspaceSection.groups,
    "general",
  )
  const workspaceGeneralNav = getWorkspaceGroup(
    workspaceNavLink.groups,
    "general",
  )
  const voucherItems = [
    workspaceGeneralSection.items.find((item) => item.key === "vouchers"),
    workspaceGeneralNav.items.find((item) => item.key === "vouchers"),
  ]

  it("sits at the bottom of the general group in navSections and navLinks", () => {
    for (const general of [workspaceGeneralSection, workspaceGeneralNav]) {
      const lastItem = general.items[general.items.length - 1]
      const previousItem = general.items[general.items.length - 2]

      expect(lastItem).toMatchObject({
        key: "vouchers",
        path: "/workspace/vouchers",
        roles: ["Teacher"],
      })
      expect(previousItem.key).toBe("pointsAndOffers")
    }
  })

  it("is visible for Teachers only (never Students or guests)", () => {
    for (const item of voucherItems) {
      expect(
        isNavItemVisible(item, {
          isAuthenticated: true,
          activeRole: "Teacher",
          isTeacher: true,
          isStudent: false,
        }),
      ).toBe(true)
      expect(
        isNavItemVisible(item, {
          isAuthenticated: true,
          activeRole: "Student",
          isTeacher: false,
          isStudent: true,
        }),
      ).toBe(false)
      expect(
        isNavItemVisible(item, {
          isAuthenticated: false,
          isTeacher: false,
          isStudent: false,
        }),
      ).toBe(false)
    }
  })
})

const mainSection = navSections.find((section) => section.key === "main")
const resourcesSectionItem = mainSection.items.find(
  (item) => item.key === "learningResources",
)
const resourcesDockItem = dockNavGroups
  .flatMap((group) => group.items)
  .find((item) => item.key === "learningResources")
const resourcesNavLink = navLinks.find(
  (item) => item.key === "learningResources",
)

describe("ISS-34: /resources is visible to guests", () => {
  it("exposes /resources in navSections, dockNavGroups and navLinks for guests", () => {
    for (const entry of [
      resourcesSectionItem,
      resourcesDockItem,
      resourcesNavLink,
    ]) {
      expect(entry).toBeTruthy()
      expect(entry.path).toBe("/resources")
      expect(entry.isPrivate).toBeUndefined()
      expect(
        isNavItemVisible(entry, { isAuthenticated: false, currentLang: "vi" }),
      ).toBe(true)
    }
  })

  it("keeps the workspace entry gated to authenticated users", () => {
    const workspaceNavLink = navLinks.find((item) => item.key === "workspace")

    expect(workspaceNavLink.requiresAuth).toBe(true)
    expect(workspaceNavLink.isPrivate).toBeUndefined()
  })
})

describe("[BUG-10] workspace navigation for guests", () => {
  const workspaceGeneral = getWorkspaceGroup(workspaceSection.groups, "general")
  const learnerItemKeys = [
    "profile",
    "myLearning",
    "vocabularyNotebook",
    "myCalendar",
    "myRooms",
    "recordings",
    "workspaceReels",
    "pointsAndOffers",
  ]

  it("shows every learner workspace item to guests", () => {
    for (const key of learnerItemKeys) {
      const item = workspaceGeneral.items.find((entry) => entry.key === key)

      expect(item, key).toBeTruthy()
      expect(
        isNavItemVisible(item, {
          isAuthenticated: false,
          activeRole: null,
          isTeacher: false,
          isStudent: false,
          currentLang: "vi",
        }),
      ).toBe(true)
    }
  })

  it("hides role-scoped entries while the active role is unresolved", () => {
    const dashboard = workspaceGeneral.items.find(
      (item) => item.key === "dashboard",
    )

    expect(
      isNavItemVisible(dashboard, {
        isAuthenticated: false,
        activeRole: null,
        isTeacher: false,
        isStudent: false,
      }),
    ).toBe(false)
    expect(
      isNavItemVisible(
        { key: "vouchers", path: "/workspace/vouchers", roles: ["Teacher"] },
        { isAuthenticated: false, activeRole: null },
      ),
    ).toBe(false)
  })

  it("keeps the workspace dock entry pointing at /workspace/profile flow", () => {
    const workspaceDockItem = dockNavGroups
      .flatMap((group) => group.items)
      .find((item) => item.key === "workspace")
    const profileItem = workspaceGeneral.items.find(
      (item) => item.key === "profile",
    )

    expect(workspaceDockItem.path).toBe("/workspace")
    expect(profileItem.path).toBe("/workspace/profile")
  })

  it("strips the /ja language prefix when resolving the active dock section", () => {
    expect(getActiveDockSection("/ja/workspace/profile")).toBe("workspace")
    expect(getActiveDockSection("/ja")).toBe("community")
  })
})
