// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { store } from "@/store"
import ClassMembersTab from "./ClassMembersTab"
import { translations } from "@/shared/i18n"

const mockState = {
  language: "vi",
  t: translations.vi,
}

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set(["initial", "animate", "exit", "transition", "whileHover", "whileTap"])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(Object.entries(props).filter(([k]) => !MOTION_KEYS.has(k)))
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    motion: new Proxy(
      {},
      {
        get: (_, key) => createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { id: 1, accountId: 1 }, isAuthenticated: true }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  default: React.createContext(null),
}))

describe("ClassMembersTab Co-host permissions count & i18n (M3B)", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("displays 19 optional permissions (CO_HOST_ALL.length) instead of hardcoded 11 in vi and en", async () => {
    mockState.language = "vi"
    mockState.t = translations.vi

    await act(async () => {
      root.render(
        <Provider store={store}>
          <ClassMembersTab
            isClassTeacher
            classData={{
              id: 10,
              teacher: { id: 1, fullName: "Giảng viên A" },
              students: [],
            }}
            coHost={null}
          />
        </Provider>,
      )
    })

    expect(container.textContent).toContain("19 quyền tùy chọn")
    expect(container.textContent).not.toContain("11 quyền tùy chọn")

    await act(async () => {
      root.render(
        <Provider store={store}>
          <ClassMembersTab
            isClassTeacher
            classData={{
              id: 10,
              teacher: { id: 1, fullName: "Giảng viên A" },
              students: [],
            }}
            coHost={{
              coHostAccountId: 2,
              coHostName: "Trợ giảng B",
              permissions: [],
            }}
          />
        </Provider>,
      )
    })

    expect(container.textContent).toContain("0/19 quyền")
    expect(container.textContent).not.toContain("0/11 quyền")

    mockState.language = "en"
    mockState.t = translations.en

    await act(async () => {
      root.render(
        <Provider store={store}>
          <ClassMembersTab
            isClassTeacher
            classData={{
              id: 10,
              teacher: { id: 1, fullName: "Teacher A" },
              students: [],
            }}
            coHost={null}
          />
        </Provider>,
      )
    })

    expect(container.textContent).toContain("19 optional permissions")
    expect(container.textContent).not.toContain("11 optional permissions")
  })
})
