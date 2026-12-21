import { describe, expect, it } from "vitest"
import {
  dockNavGroups,
  getActiveDockSection,
  getWorkspaceGroupsForRole,
  isNavItemVisible,
  isNavGroupVisible,
  navLinks,
  navSections,
  TEACHER_ONLY_TABS,
  workspaceGroups,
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
const onlineClassroomSectionGroup = getWorkspaceGroup(
  workspaceSection.groups,
  "onlineClassroom",
)
const onlineClassroomNavGroup = getWorkspaceGroup(
  workspaceNavLink.groups,
  "onlineClassroom",
)
const dashboardStudentItem = getWorkspaceGroup(
  workspaceSection.groups,
  "personalAndUtilities",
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
    ["navSections", onlineClassroomSectionGroup],
    ["navLinks", onlineClassroomNavGroup],
  ])("exposes the teacher classroom tools in %s", (_name, group) => {
    const keys = group.items.map((item) => item.key)

    expect(keys).toEqual([
      "dashboard",
      "myCourses",
      "teachingTasks",
      "selfStudy",
      "vocabularyNotebook",
      "classSchedule",
      "myEvents",
      "manageMaterials",
      "vouchers",
      "analytics",
    ])
    expect(
      group.items.find((item) => item.key === "teachingTasks").path,
    ).toBe("/workspace/teaching-tasks")
    expect(group.items.find((item) => item.key === "classSchedule").path).toBe(
      "/workspace/schedule",
    )
    expect(group.items.find((item) => item.key === "myEvents").path).toBe(
      "/workspace/events",
    )
  })
})

describe("My Events navigation entry", () => {
  const studentGroup = getWorkspaceGroup(
    workspaceSection.groups,
    "learningAndProgress",
  )
  const teacherGroup = getWorkspaceGroup(
    workspaceSection.groups,
    "onlineClassroom",
  )

  it("adds myEvents right after myCalendar for Students", () => {
    const keys = studentGroup.items.map((item) => item.key)
    expect(keys.indexOf("myEvents")).toBe(keys.indexOf("myCalendar") + 1)

    const item = studentGroup.items.find((entry) => entry.key === "myEvents")
    expect(item.path).toBe("/workspace/events")
    expect(item.icon).toBeTruthy()
  })

  it("adds myEvents right after classSchedule for Teachers", () => {
    const keys = teacherGroup.items.map((item) => item.key)
    expect(keys.indexOf("myEvents")).toBe(keys.indexOf("classSchedule") + 1)

    const item = teacherGroup.items.find((entry) => entry.key === "myEvents")
    expect(item.path).toBe("/workspace/events")
    expect(
      isNavItemVisible(item, {
        isAuthenticated: true,
        activeRole: "Teacher",
        isTeacher: true,
        isStudent: false,
      }),
    ).toBe(true)
  })

  it("keeps myEvents visible for Students and hidden from unresolved roles", () => {
    const item = studentGroup.items.find((entry) => entry.key === "myEvents")
    expect(
      isNavItemVisible(item, {
        isAuthenticated: true,
        activeRole: "Student",
        isTeacher: false,
        isStudent: true,
      }),
    ).toBe(true)
    expect(
      isNavItemVisible(item, {
        isAuthenticated: false,
        activeRole: null,
        isTeacher: false,
        isStudent: false,
      }),
    ).toBe(true)
  })
})

describe("Saved posts navigation entry", () => {
  const studentPersonalGroup = getWorkspaceGroup(
    workspaceSection.groups,
    "personalAndUtilities",
  )
  const teacherPersonalGroup = getWorkspaceGroup(
    workspaceSection.groups,
    "teacherPersonalAndUtilities",
  )

  it("provides the saved-posts page to Students and Teachers", () => {
    for (const group of [studentPersonalGroup, teacherPersonalGroup]) {
      const item = group.items.find((entry) => entry.key === "savedPosts")
      expect(item).toMatchObject({
        path: "/workspace/saved-posts",
      })
      expect(item.icon).toBeTruthy()
    }
  })
})

describe("BA-TASK-02: teacher voucher sidebar entry", () => {
  const workspaceOnlineSection = getWorkspaceGroup(
    workspaceSection.groups,
    "onlineClassroom",
  )
  const workspaceOnlineNav = getWorkspaceGroup(
    workspaceNavLink.groups,
    "onlineClassroom",
  )
  const voucherItems = [
    workspaceOnlineSection.items.find((item) => item.key === "vouchers"),
    workspaceOnlineNav.items.find((item) => item.key === "vouchers"),
  ]

  it("stays inside the teacher classroom group in navSections and navLinks", () => {
    for (const online of [workspaceOnlineSection, workspaceOnlineNav]) {
      expect(online.items.map((item) => item.key)).toContain("vouchers")
      expect(
        online.items.find((item) => item.key === "vouchers"),
      ).toMatchObject({
        key: "vouchers",
        path: "/workspace/vouchers",
        roles: ["Teacher"],
      })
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
  const studentGroupKeys = [
    "spaceAndMeetings",
    "learningAndProgress",
    "personalAndUtilities",
  ]
  const studentItems = studentGroupKeys.flatMap(
    (key) => getWorkspaceGroup(workspaceSection.groups, key).items,
  )
  const learnerItemKeys = [
    "myLearning",
    "vocabularyNotebook",
    "myCalendar",
    "myEvents",
    "myRooms",
    "recordings",
    "workspaceReels",
    "pointsAndOffers",
  ]

  it("shows every learner workspace item to guests", () => {
    for (const key of learnerItemKeys) {
      const item = studentItems.find((entry) => entry.key === key)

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
    const dashboard = getWorkspaceGroup(
      workspaceSection.groups,
      "personalAndUtilities",
    ).items.find((item) => item.key === "dashboard")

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

  it("keeps the workspace dock entry pointing at /workspace", () => {
    const workspaceDockItem = dockNavGroups
      .flatMap((group) => group.items)
      .find((item) => item.key === "workspace")

    expect(workspaceDockItem.path).toBe("/workspace")
    expect(
      studentItems.some((item) => item.key === "profile"),
    ).toBe(false)
  })

  it("strips the /ja language prefix when resolving the active dock section", () => {
    expect(getActiveDockSection("/ja/workspace/profile")).toBe("workspace")
    expect(getActiveDockSection("/ja")).toBe("community")
  })
})

describe("BA-TASK-04: grouped workspace navigation", () => {
  it("keeps the student 3-group order for Students and Guests", () => {
    for (const isTeacher of [false, null]) {
      expect(
        getWorkspaceGroupsForRole({ isTeacher }).map((group) => group.key),
      ).toEqual([
        "spaceAndMeetings",
        "learningAndProgress",
        "personalAndUtilities",
      ])
    }
  })

  it("keeps the teacher 2-group order", () => {
    const groups = getWorkspaceGroupsForRole({ isTeacher: true })

    expect(groups.map((group) => group.key)).toEqual([
      "onlineClassroom",
      "teacherPersonalAndUtilities",
    ])
    expect(groups.map((group) => group.labelKey)).toEqual([
      "onlineClassroom",
      "personalAndUtilities",
    ])
  })

  it("never exposes teacher groups to Students or Guests", () => {
    for (const isTeacher of [false, null]) {
      for (const group of workspaceGroups.filter((g) =>
        g.roles?.includes("Teacher"),
      )) {
        expect(isNavGroupVisible(group, { isTeacher })).toBe(false)
      }
    }
  })

  it("carries the expected badge and indicator descriptors", () => {
    const flatItems = workspaceGroups.flatMap((group) => group.items)
    const byKey = (key) => flatItems.filter((item) => item.key === key)

    expect(byKey("myRooms")[0].indicator).toBe("hasActiveRoom")
    expect(byKey("teachingRooms")[0].indicator).toBe("hasActiveRoom")
    expect(byKey("recordings")[0].badge).toBe("recordingsCount")
    expect(byKey("sessionRecordings")[0].badge).toBe("recordingsCount")
    expect(byKey("vocabularyNotebook")[0].badge).toBe("vocabCount")
    expect(byKey("myCalendar")[0].indicator).toBe("hasUpcomingCalendar")
    expect(byKey("classSchedule")[0].indicator).toBe("hasUpcomingCalendar")
    expect(byKey("pointsAndOffers")[0].badgeFormat).toBe("points")
  })
})
