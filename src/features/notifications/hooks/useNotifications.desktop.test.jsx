// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  token: "jwt-1",
  dispatch: vi.fn(),
  authCallback: null,
  snapshotCallbacks: [],
}))

vi.mock("react-redux", () => ({
  useDispatch: () => harness.dispatch,
}))

vi.mock("@/store/api/social/friendshipApi", () => ({
  friendshipApi: { util: { invalidateTags: vi.fn() } },
}))

vi.mock("@/store/api/teacherTrustApi", () => ({
  sanitizeSafeRelativePath: (url, fallback) =>
    typeof url === "string" && url.startsWith("/") && !url.startsWith("//")
      ? url
      : fallback,
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ token: harness.token }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      header: {
        newNotificationTitle: "New notification",
        newNotificationBody: "You have a new notification",
      },
    },
  }),
}))

vi.mock("@/shared/config/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "uid-1" } },
}))

vi.mock("@/shared/config/initFirebaseSession", () => ({
  initFirebaseSession: vi.fn(async () => ({ uid: "uid-1" })),
}))

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, cb) => {
    harness.authCallback = cb
    return () => {}
  },
}))

vi.mock("firebase/firestore", () => ({
  collection: () => ({}),
  query: () => ({}),
  where: () => ({}),
  orderBy: () => ({}),
  limit: () => ({}),
  onSnapshot: (_q, cb) => {
    harness.snapshotCallbacks.push(cb)
    return () => {}
  },
  updateDoc: vi.fn(),
  doc: vi.fn(),
  writeBatch: vi.fn(),
  getDocs: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  default: { custom: vi.fn(), dismiss: vi.fn() },
}))

vi.mock("../config/notificationTypeConfig", () => ({
  resolveNotification: (raw) => ({
    ...raw,
    resolvedTitle: raw.title || "Class starting soon",
    resolvedBody: raw.body || "Join your session now",
    resolvedUrl: raw.actionUrl || "/workspace/courses/class/42",
  }),
}))

import { useNotifications } from "./useNotifications"

const Harness = () => {
  const { unreadCount } = useNotifications()
  return <div data-testid="unread-count">{unreadCount}</div>
}

let mounted = null

const renderHook = async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<Harness />)
  })
  await act(async () => {})
  return { container, root }
}

beforeEach(() => {
  harness.token = "jwt-1"
  harness.dispatch.mockReset()
  harness.authCallback = null
  harness.snapshotCallbacks = []
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
  vi.restoreAllMocks()
})

describe("useNotifications desktop native bridge", () => {
  it("syncs unreadCount to notifications.setUnreadCount and resets to 0 on logout", async () => {
    const setUnreadCount = vi.fn().mockResolvedValue({ ok: true })
    const show = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      notifications: { setUnreadCount, show },
    }

    mounted = await renderHook()
    // Trigger unread count snapshot (2nd onSnapshot callback)
    expect(harness.snapshotCallbacks.length).toBe(2)
    await act(async () => {
      harness.snapshotCallbacks[1]({ size: 5 })
    })
    expect(setUnreadCount).toHaveBeenCalledWith(5)

    // Simulate logout -> token becomes null -> badge resets to 0
    harness.token = null
    await act(async () => {
      mounted.root.render(<Harness />)
    })
    await act(async () => {})
    expect(setUnreadCount).toHaveBeenLastCalledWith(0)
  })

  it("fires OS notification via notifications.show when document is hidden or unfocused, and skips when focused", async () => {
    const setUnreadCount = vi.fn().mockResolvedValue({ ok: true })
    const show = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      notifications: { setUnreadCount, show },
    }

    const hasFocusSpy = vi.spyOn(document, "hasFocus").mockReturnValue(false)
    mounted = await renderHook()

    const futureMs = Date.now() + 60_000
    const emitNewDoc = async (id) => {
      await act(async () => {
        harness.snapshotCallbacks[0]({
          docs: [],
          docChanges: () => [
            {
              type: "added",
              doc: {
                id,
                ref: {},
                data: () => ({
                  title: "New assignment",
                  body: "Lesson 3 posted",
                  actionUrl: "/workspace/courses/class/42",
                  createdAt: { toMillis: () => futureMs, toDate: () => new Date(futureMs) },
                }),
              },
            },
          ],
        })
      })
    }

    await emitNewDoc("notif-1")
    expect(show).toHaveBeenCalledWith({
      title: "New assignment",
      body: "Lesson 3 posted",
      routePath: "/workspace/courses/class/42",
      tag: "notif-1",
    })

    // When window IS focused and visible, do not fire redundant OS notification
    show.mockClear()
    hasFocusSpy.mockReturnValue(true)
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    })
    await emitNewDoc("notif-2")
    expect(show).not.toHaveBeenCalled()
  })

  it("retries notifications.show once without routePath when Electron rejects legacy paths with INVALID_ROUTE_PATH", async () => {
    const show = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: "INVALID_ROUTE_PATH" })
      .mockResolvedValueOnce({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      notifications: { setUnreadCount: vi.fn(), show },
    }

    vi.spyOn(document, "hasFocus").mockReturnValue(false)
    mounted = await renderHook()

    const futureMs = Date.now() + 60_000
    await act(async () => {
      harness.snapshotCallbacks[0]({
        docs: [],
        docChanges: () => [
          {
            type: "added",
            doc: {
              id: "notif-legacy-1",
              ref: {},
              data: () => ({
                title: "Schedule updated",
                body: "Class moved to 8pm",
                actionUrl: "/classes/42",
                createdAt: {
                  toMillis: () => futureMs,
                  toDate: () => new Date(futureMs),
                },
              }),
            },
          },
        ],
      })
    })
    await act(async () => {})

    expect(show).toHaveBeenCalledTimes(2)
    expect(show).toHaveBeenNthCalledWith(1, {
      title: "Schedule updated",
      body: "Class moved to 8pm",
      routePath: "/classes/42",
      tag: "notif-legacy-1",
    })
    expect(show).toHaveBeenNthCalledWith(2, {
      title: "Schedule updated",
      body: "Class moved to 8pm",
      tag: "notif-legacy-1",
    })
  })
})
