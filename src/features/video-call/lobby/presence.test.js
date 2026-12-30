// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"
import { connectPresence, poseTopic } from "./presence"

const pose = [1, 2, 0, 0, 0, 0, "blue"]
const peer = { identity: "student" }
let onGesture, room, publish, render, status, session, events

beforeEach(() => {
  vi.useFakeTimers()
  events = new Map()
  publish = vi.fn().mockResolvedValue(undefined)
  room = {
    state: "connected",
    localParticipant: { publishData: publish },
    remoteParticipants: new Map([[peer.identity, peer]]),
    on: (event, fn) => events.set(event, fn),
    off: event => events.delete(event),
  }
  render = vi.fn()
  status = vi.fn()
  onGesture = vi.fn()
  session = connectPresence(room, render, status, onGesture)
  session.update(["lobby", ...pose])
})

afterEach(() => {
  session.dispose()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function receive(data, sender = peer, topic = poseTopic) {
  events.get(RoomEvent.DataReceived)(new TextEncoder().encode(JSON.stringify(data)), sender, 0, topic)
}

it("shares snapshots, limits motion to 8 Hz and sends a reliable stop", () => {
  expect(publish).toHaveBeenCalledTimes(2)
  for (let i = 1; i <= 10; i++) {
    vi.advanceTimersByTime(25)
    session.update(["lobby", i, ...pose.slice(1)])
  }
  expect(publish).toHaveBeenCalledTimes(4)
  expect(publish.mock.lastCall[1].reliable).toBe(false)
  vi.advanceTimersByTime(150)
  expect(publish.mock.lastCall[1].reliable).toBe(true)
  expect(JSON.parse(new TextDecoder().decode(publish.mock.lastCall[0])).slice(1)).toEqual(["lobby", 10, ...pose.slice(1)])
  receive([1, "request"])
  receive([2, "request"])
  expect(publish).toHaveBeenCalledTimes(6)
  expect(publish.mock.lastCall[1].destinationIdentities).toEqual(["student"])
})

it("accepts only ordered, valid packets from the actual human in the same scene", () => {
  const data = [5, "lobby", ...pose]
  receive(data, { ...peer })
  receive(data, peer, "chat")
  receive([1, "lobby", 999, ...pose.slice(1)])
  receive([1, "lobby", ...pose, "spoof"])
  receive([2, "lobby", "a".repeat(256)])
  receive([3, "unknown", ...pose])
  const bot = { identity: "agent-stt" }
  room.remoteParticipants.set(bot.identity, bot)
  receive(data, bot)
  expect(render).not.toHaveBeenCalled()
  receive(data)
  receive([4, "leave"])
  expect(render).toHaveBeenCalledExactlyOnceWith(peer, pose)
  receive([6, "studio", ...pose])
  expect(render).toHaveBeenLastCalledWith(peer, null)
})

it("delivers a reliable hand raise once even if movement arrives first", () => {
  session.gesture()
  const [bytes, options] = publish.mock.lastCall
  expect(options.reliable).toBe(true)
  expect(JSON.parse(new TextDecoder().decode(bytes)).slice(1)).toEqual(["lobby", "hands"])
  receive([1, "lobby", ...pose])
  receive([3, "lobby", ...pose])
  receive([2, "lobby", "hands"])
  receive([2, "lobby", "hands"])
  receive([4, "studio", "hands"])
  receive([5, "lobby", "hands", 1])
  receive([7, "leave"])
  receive([6, "lobby", "hands"])
  expect(onGesture).toHaveBeenCalledExactlyOnceWith(peer)
  expect(render).toHaveBeenCalledTimes(3)
})

it("keeps a hidden participant grounded through suspended timers, then removes them on disconnect", () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false)
  session.update(["lobby", 1, 2, 0, .45, 0, 0, "blue"])
  hidden.mockReturnValue(true)
  document.dispatchEvent(new Event("visibilitychange"))
  const [bytes, options] = publish.mock.lastCall
  expect(options.reliable).toBe(true)
  expect(JSON.parse(new TextDecoder().decode(bytes)).slice(1)).toEqual(["lobby", ...pose, "away"])
  receive([1, "request"])
  expect(publish.mock.lastCall[1].destinationIdentities).toEqual(["student"])
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event("visibilitychange"))
  receive([2, "lobby", ...pose, "away"])
  vi.advanceTimersByTime(65000)
  expect(render).toHaveBeenCalledExactlyOnceWith(peer, pose)
  events.get(RoomEvent.ParticipantDisconnected)(peer)
  expect(render).toHaveBeenLastCalledWith(peer, null)
})

it("expires idle avatars and clears state on reconnect, departure and disposal", () => {
  receive([1, "lobby", ...pose])
  vi.advanceTimersByTime(20000)
  expect(render).toHaveBeenLastCalledWith(peer, null)
  events.get(RoomEvent.Reconnecting)()
  events.get(RoomEvent.Reconnected)()
  receive([1, "lobby", ...pose])
  expect(render).toHaveBeenLastCalledWith(peer, pose)
  events.get(RoomEvent.ParticipantDisconnected)(peer)
  expect(render).toHaveBeenLastCalledWith(peer, null)
  session.dispose()
  expect(events.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

it("keeps the local scene available without data grants", () => {
  room.localParticipant.permissions = { canPublishData: false }
  vi.advanceTimersByTime(5000)
  expect(status).toHaveBeenCalledWith(false)
  expect(publish).toHaveBeenCalledTimes(2)
})

it("accepts all nine registered scenes and rejects unknown scenes", () => {
  const allScenes = [
    "lobby",
    "classroom",
    "studio",
    "catSpeakRoom",
    "resourcesRoom",
    "coursesRoom",
    "aiTutorRoom",
    "workspaceRoom",
    "communityRoom",
  ]
  let seq = 1
  for (const scene of allScenes) {
    session.update([scene, ...pose])
    receive([seq++, scene, ...pose])
    expect(render).toHaveBeenLastCalledWith(peer, pose)
  }
  render.mockClear()
  receive([seq++, "unknownRoom", ...pose])
  expect(render).not.toHaveBeenCalled()
})
