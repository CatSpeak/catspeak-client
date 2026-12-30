// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"
import { connectPresence, poseTopic } from "./presence"

const pose = [1, 2, 0, 0, 0, 0, "blue"]
const peer = { identity: "student" }
let onEmote, onGesture, room, publish, render, status, session, events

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
  onEmote = vi.fn()
  session = connectPresence(room, render, status, onGesture, onEmote)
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

it("targets a single lossy event to active peers in the same registered scene", () => {
  session.update(["communityRoom", ...pose])
  publish.mockClear()
  session.emote(0)
  expect(publish).not.toHaveBeenCalled()
  vi.advanceTimersByTime(2500)
  for (const [identity, scene, flags] of [["other", "studio", []], ["idle", "communityRoom", ["away"]]]) {
    const other = { identity }
    room.remoteParticipants.set(identity, other)
    receive([1, scene, ...pose, ...flags], other)
  }
  receive([1, "communityRoom", ...pose])
  session.emote(-1)
  session.emote(5)
  session.emote(2)
  expect(publish).toHaveBeenCalledTimes(1)
  const [bytes, options] = publish.mock.lastCall
  expect(options).toEqual({ reliable: false, topic: poseTopic, destinationIdentities: ["student"] })
  expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual([5, "communityRoom", "emote", 5])
})

it("filters invalid, replayed, rapid and cross-scene emotes independently of motion", () => {
  receive([1, "lobby", "emote", 1])
  receive([2, "lobby", ...pose])
  receive([3, "lobby", "emote", 6])
  receive([4, "lobby", "emote", "1"])
  receive([5, "studio", "emote", 1])
  receive([7, "lobby", ...pose])
  receive([6, "lobby", "emote", 0])
  receive([8, "lobby", "emote", 1])
  vi.advanceTimersByTime(2500)
  receive([8, "lobby", "emote", 1])
  receive([9, "studio", ...pose])
  receive([10, "lobby", "emote", 2])
  expect(onEmote).toHaveBeenCalledExactlyOnceWith(peer, 0)
})

it("reports concurrent players across all 3D rooms with inRoom, scene, away, avatar and accountId", () => {
  const onPlayers = vi.fn()
  const roomSession = connectPresence(room, render, status, onGesture, onEmote, onPlayers)
  try {
    roomSession.update(["coursesRoom", ...pose])
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local", name: "", scene: "coursesRoom", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
    ])
    const alex = { identity: "user_42", name: "Alex" }
    const other = { identity: "99", name: "Other Room" }
    room.remoteParticipants.set(alex.identity, alex)
    room.remoteParticipants.set(other.identity, other)
    receive([1, "coursesRoom", 1, 2, 0, 0, 0, 0, "pink", "away"], alex)
    receive([1, "lobby", ...pose], other)
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local", name: "", scene: "coursesRoom", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
      { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: true, avatar: "pink", accountId: 42, mine: false, away: true },
      { id: "99", name: "Other Room", scene: "lobby", inRoom: false, avatar: "blue", accountId: 99, mine: false, away: false },
    ])
    roomSession.update(["lobby", ...pose])
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local", name: "", scene: "lobby", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
      { id: "99", name: "Other Room", scene: "lobby", inRoom: true, avatar: "blue", accountId: 99, mine: false, away: false },
      { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: false, avatar: "pink", accountId: 42, mine: false, away: true },
    ])
    events.get(RoomEvent.ParticipantDisconnected)(other)
    expect(onPlayers.mock.lastCall[0]).toEqual([
      { id: "local", name: "", scene: "lobby", inRoom: true, avatar: "blue", accountId: 0, mine: true, away: false },
      { id: "user_42", name: "Alex", scene: "coursesRoom", inRoom: false, avatar: "pink", accountId: 42, mine: false, away: true },
    ])
    events.get(RoomEvent.Reconnecting)()
    expect(onPlayers.mock.lastCall[0]).toEqual([])
  } finally {
    roomSession.dispose()
  }
})
