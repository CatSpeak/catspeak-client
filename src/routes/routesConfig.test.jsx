import { describe, expect, it, vi } from "vitest"
import { Navigate } from "react-router-dom"
import routesConfig, {
  workspaceRoomsLangLoader,
  exploreCoursesLangLoader,
} from "./routesConfig"
import { AuthGuard, RoleGuard } from "@/shared/components"
import { AuthRedirectRoute, LazyRoute } from "./RouteShells"
import WorkspaceGuestGate from "@/features/navigation/components/WorkspaceGuestGate"

vi.mock("@/shared/config/firebase", () => ({
  app: {},
  auth: {},
  db: {},
  storage: {},
}))

const collectRoutes = (children = []) =>
  children.flatMap((route) => [route, ...collectRoutes(route.children)])

const allRoutes = collectRoutes(routesConfig[0].children)

const findByPath = (path) => allRoutes.filter((route) => route.path === path)

const rootRoute = routesConfig[0].children.find((route) => route.path === "/")

describe("ISS-22/ISS-45/ISS-61: routesConfig structure", () => {
  it("registers /login and /register as auth redirect routes", () => {
    const login = rootRoute.children.find((route) => route.path === "login")
    const register = rootRoute.children.find(
      (route) => route.path === "register",
    )

    expect(login.element.type).toBe(AuthRedirectRoute)
    expect(login.element.props.mode).toBe("login")
    expect(register.element.type).toBe(AuthRedirectRoute)
    expect(register.element.props.mode).toBe("register")
  })

  it("declares the real courses route exactly once", () => {
    expect(findByPath("courses")).toHaveLength(1)
    expect(findByPath("courses")[0].element.type).toBe(RoleGuard)
    expect(findByPath("courses/all")).toHaveLength(1)
  })

  it("protects /workspace/vouchers with a Teacher notFound guard", () => {
    const [route] = findByPath("vouchers")

    expect(route).toBeTruthy()
    expect(route.element.type).toBe(RoleGuard)
    expect(route.element.props.allowedRoles).toEqual(["Teacher"])
    expect(route.element.props.fallbackMode).toBe("notFound")
    expect(route.element.props.children.type).toBe(LazyRoute)
  })

  it("adds /workspace/classes/my as a guarded redirect", () => {
    const [route] = findByPath("classes/my")

    expect(route).toBeTruthy()
    expect(route.element.type).toBe(RoleGuard)
    expect(route.element.props.fallbackMode).toBe("notFound")
    expect(route.element.props.children.type).toBe(Navigate)
    expect(route.element.props.children.props.to).toBe("/workspace/classes")
    expect(route.element.props.children.props.replace).toBe(true)
  })

  it("adds /workspace/classes/edit-class/:id with a Teacher notFound guard", () => {
    const [route] = findByPath("classes/edit-class/:id")

    expect(route).toBeTruthy()
    expect(route.element.type).toBe(RoleGuard)
    expect(route.element.props.allowedRoles).toEqual(["Teacher"])
    expect(route.element.props.fallbackMode).toBe("notFound")
    expect(route.element.props.children.type).toBe(LazyRoute)
  })

  it("keeps every workspace Teacher route on the unified 404 fallback", () => {
    const teacherRoutes = allRoutes.filter(
      (route) => route.element?.type === RoleGuard &&
        route.element?.props?.allowedRoles?.includes("Teacher") &&
        typeof route.path === "string",
    )

    expect(teacherRoutes.length).toBeGreaterThan(10)
    for (const route of teacherRoutes) {
      expect(route.element.props.fallbackMode).toBe("notFound")
    }
  })

  it("protects student-side bulletin board create-post and edit-post routes with Teacher notFound guards", () => {
    for (const path of [
      "learning/class/:id/bulletin-board/:boardId/create-post",
      "learning/class/:id/bulletin-board/:boardId/edit-post/:postId",
    ]) {
      const [route] = findByPath(path)
      expect(route, path).toBeTruthy()
      expect(route.element.type).toBe(RoleGuard)
      expect(route.element.props.allowedRoles).toEqual(["Teacher"])
      expect(route.element.props.fallbackMode).toBe("notFound")
      expect(route.element.props.children.type).toBe(LazyRoute)
    }
  })

  it("redirects /workspace/setting/instructor to /setting/instructor", () => {
    const [route] = findByPath("setting/instructor")
    expect(route).toBeTruthy()
    expect(route.element.type).toBe(Navigate)
    expect(route.element.props.to).toBe("/setting/instructor")
    expect(route.element.props.replace).toBe(true)
  })

  it("restores /workspace/events as a guest-gated hub for Students and Teachers", () => {
    const [route] = findByPath("events")

    expect(route).toBeTruthy()
    expect(route.element.type).toBe(WorkspaceGuestGate)
    expect(route.element.props.feature).toBe("myEvents")
    expect(route.element.props.children.type).toBe(LazyRoute)

    const hasAuthGuardAncestor = (nodes, target, guarded = false) => {
      for (const node of nodes || []) {
        const nextGuarded = guarded || node.element?.type === AuthGuard
        if (node === target) return nextGuarded
        if (node.children) {
          const found = hasAuthGuardAncestor(node.children, target, nextGuarded)
          if (found !== null) return found
        }
      }
      return null
    }
    expect(hasAuthGuardAncestor(routesConfig, route)).toBe(false)
  })

  it("keeps /workspace/events/create Teacher-only", () => {
    const [route] = findByPath("events/create")

    expect(route).toBeTruthy()
    expect(route.element.type).toBe(RoleGuard)
    expect(route.element.props.allowedRoles).toEqual(["Teacher"])
    expect(route.element.props.fallbackMode).toBe("notFound")
  })

  it("redirects /:lang/workspace/rooms only for supported languages", () => {
    const route = allRoutes.find(
      (candidate) => candidate.path === "/:lang/workspace/rooms",
    )
    expect(route).toBeTruthy()

    for (const lang of ["vi", "en", "ja", "zh"]) {
      const response = workspaceRoomsLangLoader({ params: { lang } })
      expect(response.status).toBe(302)
      expect(response.headers.get("Location")).toBe("/workspace/rooms")
    }

    for (const lang of ["xx", "fr", "vn", "VI", ""]) {
      expect(workspaceRoomsLangLoader({ params: { lang } })).toBeNull()
    }
  })

  it("redirects legacy /:lang/explore-courses and /:lang/explore/teachers routes to canonical paths", () => {
    expect(findByPath("/:lang/explore-courses")).toHaveLength(1)
    expect(findByPath("/:lang/explore-courses/*")).toHaveLength(1)
    expect(findByPath("/:lang/explore/teachers/*")).toHaveLength(1)

    const rootRes = exploreCoursesLangLoader({
      params: { lang: "zh" },
      request: new Request("https://catspeak.com.vn/zh/explore-courses?type=courses"),
    })
    expect(rootRes.status).toBe(302)
    expect(rootRes.headers.get("Location")).toBe(
      "/explore-courses?type=courses",
    )

    const detailRes = exploreCoursesLangLoader({
      params: { lang: "en", "*": "class/42" },
      request: new Request("https://catspeak.com.vn/en/explore-courses/class/42"),
    })
    expect(detailRes.status).toBe(302)
    expect(detailRes.headers.get("Location")).toBe("/explore-courses/class/42")

    const teacherRes = exploreCoursesLangLoader({
      params: { lang: "vn", "*": "alice" },
      request: new Request("https://catspeak.com.vn/vn/explore/teachers/alice"),
    })
    expect(teacherRes.status).toBe(302)
    expect(teacherRes.headers.get("Location")).toBe("/explore/teachers/alice")

    expect(
      exploreCoursesLangLoader({
        params: { lang: "xx" },
        request: new Request("https://catspeak.com.vn/xx/explore-courses"),
      }),
    ).toBeNull()
  })
})
