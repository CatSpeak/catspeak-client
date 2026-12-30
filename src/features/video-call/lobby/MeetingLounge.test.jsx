// @vitest-environment happy-dom
import { act } from "react"
import { createRoot } from "react-dom/client"
import { Link, MemoryRouter, Route, Routes } from "react-router-dom"
import { Provider } from "react-redux"
import { afterEach, expect, it, vi } from "vitest"
import { store } from "@/store"
import { GlobalVideoCallContext, IDLE_VALUE } from "../context/videoCallContext"
import VideoCallRoom from "../pages/VideoCallRoom"
import MeetingLounge from "./MeetingLounge"
import CampusShell from "./CampusShell"
import { readSettings, saveSettings, defaults } from "./settings"

const exploreSpy = vi.hoisted(() => ({
  listeners: new Set(),
  sameSceneCount: 0,
  lastControls: null,
  reset() {
    this.listeners.clear()
    this.sameSceneCount = 0
    this.lastControls = null
  },
  emitPeerCount(count) {
    this.sameSceneCount = count
    for (const cb of this.listeners) {
      cb({ type: "join", identity: "peer", peer: { identity: "peer" }, sameSceneCount: count })
    }
  },
}))

vi.mock("./world/core/explore", () => ({
  explore: () => {
    const controls = {
      show: vi.fn(),
      configure: vi.fn(),
      setSuspended: vi.fn(),
      resync: vi.fn(),
      onPeerChange: vi.fn(cb => {
        exploreSpy.listeners.add(cb)
        return () => exploreSpy.listeners.delete(cb)
      }),
      getSameSceneCount: vi.fn(() => exploreSpy.sameSceneCount),
      dispose: vi.fn(),
    }
    exploreSpy.lastControls = controls
    return controls
  },
}))

vi.mock("./world/lobby/lobby", () => ({
  build: vi.fn(),
  loadAssets: vi.fn().mockResolvedValue({}),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) => open ? <div role="dialog">{children}</div> : null,
}))
vi.mock("../context/VideoCallProvider", () => ({
  VideoCallProvider: ({ children }) => children,
}))
vi.mock("../hooks/useLiveKitRoomState", async importOriginal => ({
  ...(await importOriginal()),
  useLiveKitConnectionState: () => "connected",
}))
vi.mock("@/features/games/context/GameContext", () => ({
  GameProvider: ({ children }) => children,
  useGame: () => ({ gameState: "idle", gameType: null }),
}))
vi.mock("../components/ControlBar", () => ({
  default: () => <button>Meeting controls</button>,
}))
vi.mock("../components/layouts/NormalVideoLayout", () => ({
  default: () => <div>Camera tiles</div>,
}))
vi.mock("../components/layouts/SpotlightLayout", () => ({
  default: () => <div>Screen share</div>,
}))

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let root
afterEach(() => {
  act(() => root?.unmount())
  exploreSpy.reset()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function mount(path = "/", call = {}) {
  const el = document.createElement("div")
  document.body.appendChild(el)
  root = createRoot(el)
  return async (content, screenShareTracks = []) => {
    const value = {
      ...IDLE_VALUE, screenShareTracks, user: { accountId: 1 },
      participants: [], room: { id: 4, name: "Demo", roomType: "Custom" },
      ...call,
    }
    await act(async () => root.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <GlobalVideoCallContext.Provider value={value}>
            <CampusShell>{content}</CampusShell>
          </GlobalVideoCallContext.Provider>
        </MemoryRouter>
      </Provider>,
    ))
  }
}

const button = label => Array.from(document.querySelectorAll("button"))
  .find(node => node.textContent.trim() === label)

it("leaves modified settings shortcuts to the browser on the lobby canvas", async () => {
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  const canvas = document.querySelector("canvas")
  for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
    const event = new KeyboardEvent("keydown", { code: "KeyO", [modifier]: true, bubbles: true, cancelable: true })
    act(() => canvas.dispatchEvent(event))
    expect(event.defaultPrevented).toBe(false)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  }
  act(() => canvas.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyO", bubbles: true })))
  expect(document.querySelector('[role="dialog"]')).toBeTruthy()
})

it("releases the native pointer on Escape and opens the menu until Resume", async () => {
  vi.stubGlobal("matchMedia", query => ({ matches: query === "(pointer: fine)" }))
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  const canvas = document.querySelector("canvas")
  canvas.requestPointerLock = vi.fn().mockResolvedValue(undefined)
  document.exitPointerLock = vi.fn()
  Object.defineProperty(document, "pointerLockElement", { configurable: true, value: canvas })
  try {
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { code: "AltLeft" })) })
    expect(document.exitPointerLock).not.toHaveBeenCalled()
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })) })
    expect(document.exitPointerLock).toHaveBeenCalledOnce()
    delete document.pointerLockElement
    act(() => {
      document.dispatchEvent(new Event("pointerlockchange"))
    })
    expect(document.querySelector('[role="dialog"]')).toBeTruthy()
    expect(button("Cài đặt 3D")).toBeTruthy()
    expect(canvas.requestPointerLock).not.toHaveBeenCalled()
    await act(async () => button("Tiếp tục").click())
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(canvas.requestPointerLock).toHaveBeenCalledOnce()
  } finally {
    delete document.pointerLockElement
    delete document.exitPointerLock
  }
})

it("keeps the 3D menu free of light/dark mode toggles", async () => {
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))
  expect(document.querySelector('[role="dialog"]')).toBeTruthy()
  expect(button("Chế độ tối")).toBeUndefined()
  expect(button("Chế độ sáng")).toBeUndefined()
})

it("requests capture on the first completed refocus click and waits for confirmation", async () => {
  const exit = vi.fn()
  vi.stubGlobal("matchMedia", query => ({ matches: query === "(pointer: fine)" }))
  await mount()(<MeetingLounge onExit={exit} />)
  const canvas = document.querySelector("canvas")
  canvas.requestPointerLock = vi.fn().mockResolvedValue(undefined)
  act(() => { window.dispatchEvent(new Event("blur")) })
  act(() => {
    canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }))
    window.dispatchEvent(new Event("focus"))
  })
  expect(canvas.requestPointerLock).not.toHaveBeenCalled()
  await act(async () => {
    canvas.click()
  })
  expect(canvas.requestPointerLock).toHaveBeenCalledOnce()
  Object.defineProperty(document, "pointerLockElement", { configurable: true, value: canvas })
  try {
    expect(document.querySelector('[data-exploring="false"]')).toBeTruthy()
    act(() => { document.dispatchEvent(new Event("pointerlockchange")) })
    expect(document.querySelector('[data-exploring="true"]')).toBeTruthy()
    act(() => { window.dispatchEvent(new Event("blur")) })
    act(() => { window.dispatchEvent(new Event("focus")) })
    expect(document.querySelector('[data-exploring="true"]')).toBeTruthy()
    expect(canvas.requestPointerLock).toHaveBeenCalledOnce()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    delete document.pointerLockElement
    act(() => { document.dispatchEvent(new Event("pointerlockchange")) })
    expect(document.querySelector('[data-exploring="false"]')).toBeTruthy()
    expect(document.querySelector('[role="dialog"]')).toBeTruthy()
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(exit).not.toHaveBeenCalled()
  } finally {
    delete document.pointerLockElement
  }
})

it("leaves Escape with chat and keeps settings one click from the menu", async () => {
  const render = mount()
  const escape = () => act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))
  const exit = vi.fn()
  await render(<MeetingLounge externalOpen onExit={exit} />)
  escape()
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  await render(<MeetingLounge onExit={exit} />)
  escape()
  await act(async () => button("Cài đặt 3D").click())
  expect(document.querySelector('input[type="range"]')).toBeTruthy()
  await act(async () => document.querySelector('button[aria-label="Menu"]').click())
  await act(async () => button("Đóng sảnh").click())
  expect(exit).toHaveBeenCalledOnce()
})

it("keeps the reticle hidden after a rejected capture and allows a new click", async () => {
  vi.stubGlobal("matchMedia", query => ({ matches: query === "(pointer: fine)" }))
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  const canvas = document.querySelector("canvas")
  canvas.requestPointerLock = vi.fn().mockRejectedValue(new DOMException("Denied", "NotAllowedError"))
  await act(async () => canvas.click())
  expect(canvas.requestPointerLock).toHaveBeenCalledOnce()
  expect(canvas.parentElement.querySelector("span[aria-hidden]")).toBeNull()
  await act(async () => canvas.click())
  expect(canvas.requestPointerLock).toHaveBeenCalledTimes(2)
})

it("requests landscape on touch fullscreen and shows the rotation instructions", async () => {
  vi.stubGlobal("matchMedia", query => ({ matches: query === "(pointer: coarse)" }))
  const lock = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal("screen", { orientation: { lock } })
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true })
  document.documentElement.requestFullscreen = vi.fn().mockResolvedValue(undefined)
  try {
    await mount()(<MeetingLounge onExit={vi.fn()} />)
    expect(document.body.textContent).toContain("Xoay ngang thiết bị")
    await act(async () => button("Toàn màn hình").click())
    expect(lock).toHaveBeenCalledWith("landscape")
  } finally {
    delete document.fullscreenEnabled
    delete document.documentElement.requestFullscreen
  }
})

it("shares the room controls and opens the language-specific kiosk route through the active call", async () => {
  const onNavigate = vi.fn()
  const menu = () => document.querySelector('button[aria-label="Điểm đến"]')
  await mount("/ja/meet/4")(
    <Routes>
      <Route path="/:lang/meet/:id" element={<MeetingLounge onExit={vi.fn()} onNavigate={onNavigate} />} />
    </Routes>,
  )
  try {
    saveSettings({ ...defaults, theme: "space" })
    expect(readSettings()).not.toHaveProperty("theme")
    await act(async () => menu().click())
    expect(button("Vũ trụ")).toBeUndefined()
    await act(async () => button("Lớp học").click())
    expect(menu().textContent).toContain("Lớp học")
    await act(async () => menu().click())
    await act(async () => button("Phòng cổ điển").click())
    expect(menu().textContent).toContain("Phòng cổ điển")
    await act(async () => menu().click())
    await act(async () => button("Tin CatSpeak").click())
    expect(onNavigate).toHaveBeenCalledWith("/ja/cat-speak/news")
  } finally {
    saveSettings(defaults)
  }
})

it.each([
  { isConnected: false, lkRoom: {} },
  { isConnected: true, lkRoom: null },
])("hides 3D without an active room connection", async call => {
  await mount("/vi/meet/4", call)(<VideoCallRoom />)
  expect(button("3D")).toBeUndefined()
  expect(document.querySelector("canvas")).toBeNull()
})

it("keeps the same canvas and call actions across real nested routes until returning to video", async () => {
  const handleToggleMic = vi.fn()
  const render = mount("/vi/meet/4", { handleToggleMic, isConnected: true, lkRoom: {} })
  const meeting = (
    <Routes>
      <Route path="/:lang/meet/:id" element={<VideoCallRoom />} />
      <Route path="/vi/cat-speak/news" element={<Link to="/workspace/learning">My courses</Link>} />
      <Route path="/workspace/learning" element={<h1>Course list</h1>} />
    </Routes>
  )
  await render(meeting)
  await act(async () => button("3D").click())
  const canvas = document.querySelector("canvas")
  expect(canvas).toBeTruthy()
  await act(async () => document.querySelector('button[aria-label="Điểm đến"]').click())
  await act(async () => button("Tin CatSpeak").click())
  await act(async () => { await import("./PageBar") })
  expect(document.querySelector("canvas")).toBe(canvas)
  expect(canvas.closest("[inert]")).toBeTruthy()
  await act(async () => document.querySelector('button[aria-label="Micrô"]').click())
  expect(handleToggleMic).toHaveBeenCalledOnce()
  await act(async () => document.querySelector("a").click())
  expect(document.querySelector("h1").textContent).toBe("Course list")
  await act(async () => button("Về 3D").click())
  expect(document.querySelector("canvas")).toBe(canvas)
  expect(canvas.closest("[inert]")).toBeNull()
  await act(async () => button("Video").click())
  await render(null)
  await render(meeting)
  expect(document.querySelector("canvas")).toBeNull()
})

it("shares movement in an admitted call and keeps the call controls mounted", async () => {
  const lkRoom = { localParticipant: { identity: "one" }, remoteParticipants: new Map([["two", {}]]) }
  const render = mount("/vi/meet/4", { lkRoom, isConnected: true })
  await render(<VideoCallRoom />)
  const controls = button("Meeting controls")
  expect(controls).toBeTruthy()
  expect(document.body.textContent).toContain("Camera tiles")
  await act(async () => button("3D").click())
  await act(async () => { await import("./MeetingLounge") })
  expect(document.body.textContent).toContain("Chuyển động 3D được gửi đến cuộc gọi này")
  expect(document.body.textContent).not.toContain("Chỉ bạn thấy chuyển động")
  expect(document.body.textContent).not.toContain("Camera tiles")
  expect(document.body.textContent).not.toContain("Mika")
  expect(button("Meeting controls")).toBe(controls)
  await render(<VideoCallRoom />, [{ publication: { trackSid: "share" } }])
  expect(button("3D").disabled).toBe(true)
  expect(document.body.textContent).not.toContain("Chuyển động 3D được gửi đến cuộc gọi này")
  await render(<VideoCallRoom />)
  await act(async () => button("Video").click())
  expect(document.body.textContent).toContain("Camera tiles")
})

it("suspends presence while browsing, closes stage on unprefixed /meet/* routes, and preserves canvas across participant sid changes", async () => {
  const lkRoom = {
    localParticipant: { identity: "one", sid: "PA_initial" },
    remoteParticipants: new Map([["two", { identity: "two" }]]),
  }
  const render = mount("/vi/meet/4", { lkRoom, isConnected: true })
  const routes = (
    <Routes>
      <Route path="/:lang/meet/:id" element={<VideoCallRoom />} />
      <Route path="/vi/cat-speak/news" element={<Link to="/meet/99">Other meeting</Link>} />
      <Route path="/meet/:id" element={<h1>Other meeting page</h1>} />
    </Routes>
  )
  await render(routes)
  await act(async () => button("3D").click())
  await act(async () => { await import("./MeetingLounge") })
  const canvas = document.querySelector("canvas")
  expect(canvas).toBeTruthy()
  expect(exploreSpy.lastControls.setSuspended).toHaveBeenLastCalledWith(false)

  // LiveKit reconnect mutating localParticipant.sid must NOT unmount/remount the 3D canvas
  lkRoom.localParticipant = { identity: "one", sid: "PA_reconnected" }
  await render(routes)
  expect(document.querySelector("canvas")).toBe(canvas)

  // Navigating to a site page suspends presence
  await act(async () => document.querySelector('button[aria-label="Điểm đến"]').click())
  await act(async () => button("Tin CatSpeak").click())
  await act(async () => { await import("./PageBar") })
  expect(exploreSpy.lastControls.setSuspended).toHaveBeenLastCalledWith(true)

  // Navigating to an unprefixed /meet/* route closes the browsing 3D stage
  await act(async () => document.querySelector("a").click())
  expect(document.querySelector("h1").textContent).toBe("Other meeting page")
  expect(document.querySelector("canvas")).toBeNull()
})

it("shows a subtle non-blocking crowded warning pill only when total players in the same scene exceed 30", async () => {
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  // 29 remote peers + 1 local = 30 -> no warning yet
  act(() => exploreSpy.emitPeerCount(29))
  expect(document.querySelector('p[role="status"]')).toBeNull()

  // 30 remote peers + 1 local = 31 (> 30) -> subtle non-blocking warning pill appears
  act(() => exploreSpy.emitPeerCount(30))
  const pill = document.querySelector('p[role="status"]')
  expect(pill).toBeTruthy()
  expect(pill.className).toContain("pointer-events-none")
  expect(pill.textContent).toMatch(/30\+/)

  // Dropping back to 29 hides it
  act(() => exploreSpy.emitPeerCount(29))
  expect(document.querySelector('p[role="status"]')).toBeNull()
})
