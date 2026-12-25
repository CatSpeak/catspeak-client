// @vitest-environment happy-dom
import { expect, it } from "vitest"
import { directory, dockRooms } from "./directory"
import { actions, resolveDestination } from "./registry"
import { lobbyCopy } from "./copy"

const pages = options => directory(options, {}, lobbyCopy.en)
  .flatMap(group => group.pages.map(page => resolveDestination(page.path, options.currentLang)))

it("uses the same locale and role gates as navigation, including future grouped workspace items", () => {
  const visitor = pages({ currentLang: "en" })
  expect(visitor).toContain("/en/cat-speak/news")
  expect(visitor).toContain("/en/explore-courses")
  expect(visitor).toContain("/resources")
  expect(visitor).not.toContain("/workspace/analytics")
  expect(visitor).not.toContain("/billing")
  expect(visitor.some(path => path.includes("ai-tutor"))).toBe(false)
  const teacher = pages({ currentLang: "zh", isTeacher: true, activeRole: "Teacher", isAuthenticated: true })
  expect(teacher).toContain("/workspace/analytics")
  expect(teacher).toContain("/zh/ai-tutor/learning-path")
  expect(teacher).toContain("/setting/account")
  expect(teacher).toContain("/chat")
  expect(new Set(teacher).size).toBe(teacher.length)
})

it.each(["//example.com", "/\\example.com", "/chat\n", "javascript:alert(1)", "https://example.org"])(
  "rejects non-app destinations %s", path => expect(resolveDestination(path, "ja")).toBeNull(),
)

it.each(["en", "ja", "vi", "zh"])("uses only primary %s dock links without the footer", currentLang => {
  const keys = ["learningResources", "exploreCourses", "workspace", "community", "catSpeak"]
  if (currentLang === "zh") keys.splice(2, 0, "aiTutor")
  expect(dockRooms({ currentLang })).toEqual(keys)
})

it("opens the requested room pages and resolves Workspace for the current account", () => {
  const paths = ["community", "globalNews", "practice", "courses", "resources"]
    .map(key => resolveDestination(actions[key].path, "zh"))
  expect(paths).toEqual(["/zh/community", "/zh/cat-speak/global-news", "/zh/ai-tutor/vocabulary-notebook",
    "/zh/explore-courses", "/resources"])
  expect(actions.workspace.path({ accountId: 2 })).toBe("/workspace/profile/2")
  expect(actions.workspace.path({ id: 57 })).toBe("/workspace/profile/57")
  expect(actions.workspace.path(null)).toBe("/workspace/profile")
})
