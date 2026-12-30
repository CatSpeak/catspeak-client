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
import { scenes } from "./registry"
import styles from "./lobby.module.css"
import NearbyChat from "./nearby-chat/NearbyChat"
import { lobbyCopy } from "./copy"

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
const renderer = vi.hoisted(() => ({
  interact: vi.fn(),
  emote: vi.fn(),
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
}))
vi.mock("framer-motion", async importOriginal => ({
  ...(await importOriginal()),
  useReducedMotion: () => true,
}))
vi.mock("./world/lobby/lobby", () => ({
  build: vi.fn(),
  loadAssets: vi.fn().mockResolvedValue({}),
}))
const explore = vi.hoisted(() => vi.fn(() => {
  exploreSpy.lastControls = renderer
  return renderer
}))
vi.mock("./world/core/explore", () => ({ explore }))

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
  vi.restoreAllMocks()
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

function testChat(messages, unread = 0) {
  const snapshot = { messages, unread }
  return { getSnapshot: () => snapshot, subscribe: () => () => {}, setReading: vi.fn() }
}

const button = label => Array.from(document.querySelectorAll("button"))
  .find(node => node.textContent.trim() === label)

it("clears only visible call controls while opening chat", async () => {
  const bar = document.createElement("div")
  bar.className = styles.callBar
  document.body.appendChild(bar)
  const bottom = window.innerHeight
  const messages = []
  const chat = testChat(messages, 3)
  vi.spyOn(document, "elementFromPoint").mockReturnValue(document.body)
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function () {
    if (this === bar) return new DOMRect(0, bottom - 64, 800, 64)
    if (this.getAttribute("role") === "dialog") return new DOMRect(16, bottom - 496, 400, 480)
    return new DOMRect(16, bottom - 64, 80, 48)
  })
  const render = mount()
  const show = open => render(<NearbyChat open={open} chat={chat} copy={lobbyCopy.en} shortcut="T" />)
  await show(false)
  const launcher = document.querySelector('[aria-keyshortcuts="T"]')
  expect(launcher.querySelector("span").textContent).toBe("3")
  expect(launcher.parentElement.style.getPropertyValue("--controls")).toBe("0px")
  await show(true)
  expect(chat.setReading).toHaveBeenCalledWith(true)
  document.elementFromPoint.mockReturnValue(bar)
  window.dispatchEvent(new Event("resize"))
  expect(document.querySelector('[role="dialog"]').style.getPropertyValue("--controls")).toBe("64px")
})

it("keeps chat open after send and Escape, resuming only with the close button", async () => {
  const receivedAt = performance.now()
  const messages = Array.from({ length: 5 }, (_, id) => ({ id, name: "Alex", text: "line " + id, receivedAt }))
  messages.push({ id: 5, name: "Alex", text: "<img src=x>", receivedAt })
  const send = vi.fn().mockResolvedValueOnce("failed").mockResolvedValueOnce(undefined)
  vi.spyOn(scenes, "lobby").mockResolvedValue({ build: vi.fn() })
  renderer.show.mockReturnValueOnce({ ...testChat(messages), send })
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  await act(async () => vi.dynamicImportSettled())
  expect(document.querySelector('[role="log"]').children).toHaveLength(5)
  expect(document.querySelector('[role="log"]').textContent).toContain("Alex <img src=x>")
  const canvas = document.querySelector("canvas")
  const key = (node, key, code = key) =>
    act(() => node.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true })))
  key(canvas, "Enter")
  expect(document.querySelector("input")).toBeNull()
  key(canvas, "t", "KeyT")
  expect(document.querySelector('[role="dialog"] h2').textContent).toBe("Trò chuyện 3D")
  expect(document.querySelector('[role="dialog"] header > svg')).toBeNull()
  const row = document.querySelector('[role="log"]').lastElementChild
  expect(row.querySelector("strong").textContent).toBe("Alex")
  expect(row.querySelector("p").textContent).toBe("Alex <img src=x>")
  expect(row.querySelector('[aria-hidden="true"]')).toBeNull()
  expect(document.querySelector('[role="log"]').children).toHaveLength(6)
  const input = document.querySelector("input")
  expect(document.activeElement).toBe(input)
  expect(renderer.configure).toHaveBeenLastCalledWith(expect.anything(), true)
  expect(document.querySelector('[role="log"]').textContent).toContain("<img src=x>")
  expect(document.querySelector('[role="log"] img')).toBeNull()
  for (const code of ["KeyW", "KeyF", "KeyO", "Space"]) key(input, "w", code)
  expect(document.querySelector('[role="dialog"] input')).toBe(input)
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "wasd")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await act(async () => document.querySelector('button[type="submit"]').click())
  expect(send).toHaveBeenCalledWith("wasd")
  expect(input.value).toBe("wasd")
  expect(document.querySelector('[role="status"]').textContent).toBe(lobbyCopy.vi.nearby.failed)
  vi.spyOn(performance, "now").mockReturnValue(receivedAt + 11000)
  await act(async () => document.querySelector('button[type="submit"]').click())
  expect(input.value).toBe("")
  expect(document.activeElement).toBe(input)
  key(input, "Escape")
  expect(document.querySelector('[role="dialog"] input')).toBe(input)
  expect(renderer.configure).toHaveBeenLastCalledWith(expect.anything(), true)
  const close = () => act(() => document.querySelector('[role="dialog"] header button').click())
  close()
  expect(document.querySelector('[role="log"]').children).toHaveLength(0)
  expect(document.querySelector("input")).toBeNull()
  expect(document.querySelector('[aria-haspopup="dialog"][aria-keyshortcuts="T"] kbd').textContent).toBe("T")
  expect(document.activeElement).toBe(canvas)
  expect(renderer.configure).toHaveBeenLastCalledWith(expect.anything(), false)
  key(canvas, "t", "KeyT")
  expect(document.querySelector("input").value).toBe("")
  expect(document.querySelector('[role="log"]').children).toHaveLength(6)
  close()
  expect(document.activeElement).toBe(canvas)
  act(() => document.querySelector('[aria-keyshortcuts="T"]').click())
  expect(document.querySelector("input")).toBeTruthy()
  close()
  expect(document.activeElement).toBe(canvas)
})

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

it("opens the wheel by tap, cancels and restores play after a single reaction", async () => {
  const messages = []
  vi.spyOn(scenes, "lobby").mockResolvedValue({ build: vi.fn() })
  renderer.show.mockReturnValueOnce({ ...testChat(messages) })
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  await act(async () => vi.dynamicImportSettled())
  const launcher = () => document.querySelector('[aria-keyshortcuts="Tab"]')
  act(() => launcher().click())
  expect(document.querySelectorAll("dialog button")).toHaveLength(7)
  expect(renderer.configure).toHaveBeenLastCalledWith(expect.anything(), true)
  act(() => document.querySelector("dialog button:last-child").click())
  expect(renderer.emote).not.toHaveBeenCalled()
  const open = () => act(() => launcher().click())
  open()
  act(() => document.querySelector("dialog button").click())
  expect(renderer.emote).toHaveBeenCalledExactlyOnceWith(0)
  expect(renderer.configure).toHaveBeenLastCalledWith(expect.anything(), false)
  expect(launcher().disabled).toBe(true)
  open()
  expect(document.querySelector("dialog")).toBeNull()
})

it("aims by relative mouse motion with Tab held and cancels at center or on blur", async () => {
  vi.spyOn(scenes, "lobby").mockResolvedValue({ build: vi.fn() })
  renderer.show.mockReturnValueOnce(testChat([]))
  renderer.emote.mockClear()
  await mount()(<MeetingLounge onExit={vi.fn()} />)
  await act(async () => vi.dynamicImportSettled())
  const canvas = document.querySelector("canvas")
  canvas.focus()
  const tab = (type, options) => {
    const event = new KeyboardEvent(type, { code: "Tab", bubbles: true, cancelable: true, ...options })
    act(() => canvas.dispatchEvent(event))
    return event
  }
  const move = (movementX, movementY) => act(() => {
    const event = new MouseEvent("mousemove", { bubbles: true })
    Object.defineProperties(event, { movementX: { value: movementX }, movementY: { value: movementY } })
    canvas.dispatchEvent(event)
  })
  expect(tab("keydown", { shiftKey: true }).defaultPrevented).toBe(false)
  expect(tab("keydown").defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(canvas)
  expect(renderer.configure).toHaveBeenLastCalledWith(expect.anything(), true)
  move(0, -40)
  expect(document.querySelector("[data-selected]").textContent).toBe("👋")
  move(0, 37)
  tab("keyup")
  expect(document.querySelector("dialog")).toBeNull()
  tab("keydown")
  move(0, 50)
  act(() => window.dispatchEvent(new Event("blur")))
  tab("keyup")
  expect(renderer.emote).not.toHaveBeenCalled()
  tab("keydown")
  move(-60, 35)
  tab("keydown", { repeat: true })
  tab("keyup")
  expect(renderer.emote).toHaveBeenCalledExactlyOnceWith(4)
  expect(document.querySelector("dialog")).toBeNull()
})

it("updates old G defaults to Tab and preserves explicit rebindings", () => {
  const key = "catspeak.lounge.view.v1"
  try {
    localStorage.setItem(key, JSON.stringify({ version: 4, bindings: { emote: "KeyG" } }))
    expect(readSettings().bindings.emote).toBe("Tab")
    localStorage.setItem(key, JSON.stringify({ version: 4, bindings: { emote: "KeyH" } }))
    expect(readSettings().bindings.emote).toBe("KeyH")
    saveSettings({ ...defaults, bindings: { ...defaults.bindings, emote: "KeyG" } })
    expect(readSettings().bindings.emote).toBe("KeyG")
  } finally {
    localStorage.removeItem(key)
  }
})

it("opens the tapped player's profile over the call and returns to the same canvas", async () => {
  vi.stubGlobal("matchMedia", query => Object.assign(new EventTarget(), { matches: query === "(pointer: coarse)" }))
  vi.spyOn(scenes, "lobby").mockResolvedValue({ build: vi.fn() })
  const lkRoom = { localParticipant: { identity: "1" }, remoteParticipants: new Map() }
  const render = mount("/vi/meet/4", { isConnected: true, lkRoom })
  await render(
    <Routes>
      <Route path="/:lang/meet/:id" element={<VideoCallRoom />} />
      <Route path="/workspace/profile/42" element={<h1>Alex profile</h1>} />
    </Routes>,
  )
  await act(async () => button("3D").click())
  await act(async () => vi.dynamicImportSettled())
  const canvas = document.querySelector("canvas")
  const [, open, , label] = explore.mock.lastCall
  const profile = { accountId: 42, name: "Alex" }
  renderer.interact.mockImplementationOnce(open)
  act(() => label(profile))
  await act(async () => button("Xem hồ sơ của Alex").click())
  expect(renderer.interact).toHaveBeenCalledWith(profile)
  expect(document.querySelector("h1").textContent).toBe("Alex profile")
  expect(canvas.closest("[inert]")).toBeTruthy()
  await act(async () => button("Về 3D").click())
  expect(document.querySelector("canvas")).toBe(canvas)
  expect(canvas.closest("[inert]")).toBeNull()
})

it("shows the global 3D count beside the Esc button, supports drilldown and opens a remote profile", async () => {
  vi.spyOn(scenes, "lobby").mockResolvedValue({ build: vi.fn() })
  const lkRoom = { localParticipant: { identity: "1", name: "Me" }, remoteParticipants: new Map() }
  const render = mount("/vi/meet/4", { isConnected: true, lkRoom })
  await render(
    <Routes>
      <Route path="/:lang/meet/:id" element={<VideoCallRoom />} />
      <Route path="/workspace/profile/42" element={<h1>Alex profile</h1>} />
    </Routes>,
  )
  await act(async () => button("3D").click())
  await act(async () => vi.dynamicImportSettled())
  const onPlayers = explore.mock.lastCall[6]
  act(() => onPlayers([
    { id: "1", name: "Me", scene: "lobby", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
    { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: false, avatar: "pink", accountId: 42, mine: false, away: true },
  ]))
  const escBtn = document.querySelector('button[aria-label="Điểm đến"]')
  expect(escBtn.textContent).not.toContain("Menu")
  expect(escBtn.textContent).not.toContain("2")
  expect(escBtn.nextElementSibling?.textContent).toBe("2")
  act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })))
  const roster = document.querySelector('aside section[aria-label="Người trong 3D (2)"]')
  expect(roster).toBeTruthy()
  expect(roster.textContent).toContain("Phòng này")
  expect(roster.textContent).toContain("Phòng khác")
  expect(roster.textContent).toContain("Phòng khóa học")
  expect(roster.textContent).toContain("Tạm vắng")
  // Drilldown flow for smaller screens
  await act(async () => Array.from(document.querySelectorAll('button.md\\:hidden')).find(b => b.textContent.includes("Người trong 3D")).click())
  const drilldown = document.querySelector('[role="dialog"][aria-label="Người trong 3D"]')
  expect(drilldown).toBeTruthy()
  await act(async () => drilldown.querySelector('button[title="Xem hồ sơ của Alex"]').click())
  expect(document.querySelector("h1").textContent).toBe("Alex profile")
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
