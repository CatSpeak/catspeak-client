// @vitest-environment happy-dom
import { EventEmitter } from "events"
import { DataPacket_Kind, RoomEvent } from "livekit-client"
import { Scene, Vector3 } from "three"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { connectPresence, poseTopic } from "../presence"
import { createPeers } from "../world/avatar/peers"
import { connectLobbyChat, chatTopic } from "./chat"

const encode = data => new TextEncoder().encode(JSON.stringify(data))
const clients = []

// Exercise the real presence decoder, avatar registry and chat on both ends.
// Record recipients before dispatch so receiver filtering cannot mask a broadcast.
function join(identity, x = 0, scene = "lobby") {
  const local = { identity, name: identity.toUpperCase(), isMicrophoneEnabled: false }
  const room = Object.assign(new EventEmitter(), {
    state: "connected", localParticipant: local, remoteParticipants: new Map(),
  })
  const packets = []
  for (const client of clients) {
    room.remoteParticipants.set(client.local.identity, client.local)
    client.room.remoteParticipants.set(identity, local)
  }
  local.publishData = vi.fn(async (bytes, options) => {
    for (const other of clients) {
      if (other.local === local || (options.destinationIdentities &&
        !options.destinationIdentities.includes(other.local.identity))) continue
      if (options.topic === chatTopic) other.packets.push(bytes)
      other.room.emit(RoomEvent.DataReceived, bytes, local, options.reliable ? 0 : 1, options.topic)
    }
  })
  const client = { room, local, packets }
  clients.push(client)
  if (!scene) return client
  const world = { scene: new Scene(), plan: { bounds: [-10, 10, -10, 10] } }
  const peers = createPeers(world, vi.fn())
  const presence = connectPresence(room, peers.receive, vi.fn(), peers.gesture, peers.emote, undefined, { jitterMs: 0 })
  const position = new Vector3(x, 0, 0)
  const chat = connectLobbyChat(room)
  const move = next => {
    position.x = next
    presence.update([scene, next, 0, 0, 0, 0, 0, "blue"])
  }
  move(x)
  return Object.assign(client, { chat, peers, presence, world, move })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    roundRect: vi.fn(), fill: vi.fn(), fillText: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(),
    measureText: text => ({ width: 20 * text.length }),
  })
})

afterEach(() => {
  for (const client of clients.splice(0)) {
    client.chat?.dispose()
    client.presence?.dispose()
    client.peers?.dispose()
    expect(client.room.listenerCount(RoomEvent.DataReceived)).toBe(0)
  }
  expect(vi.getTimerCount()).toBe(0)
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it("sends to all 3D scenes regardless of distance while excluding 2D", async () => {
  const me = join("me")
  const near = join("near", -1)
  const edge = join("edge", 6)
  const far = join("far", 6.01)
  const elsewhere = join("elsewhere", 0, "studio")
  const video = join("video", 0, null)
  me.local.publishData.mockClear()
  await me.chat.send("  hello 👋  ")
  expect(me.local.publishData).toHaveBeenCalledExactlyOnceWith(expect.any(Uint8Array), {
    reliable: true, topic: chatTopic, destinationIdentities: ["near", "edge", "far", "elsewhere"],
  })
  for (const client of [near, edge, far, elsewhere]) {
    expect(client.packets).toHaveLength(1)
    expect(client.chat.getSnapshot().messages).toMatchObject([{ id: 1, name: "ME", mine: false, text: "hello 👋" }])
  }
  expect(video.packets).toHaveLength(0)
  expect(me.chat.getSnapshot().messages[0].mine).toBe(true)
  await near.chat.send("Hi!")
  expect(me.chat.getSnapshot().messages.at(-1).text).toBe("Hi!")
})

it("keeps solo messages local, learns late joins and drops departures and disconnects", async () => {
  const a = join("a")
  const video = join("video", 0, null)
  await a.chat.send("solo")
  expect(a.chat.getSnapshot().messages[0].text).toBe("solo")
  const b = join("b", 0, "communityRoom")
  await a.chat.send("welcome")
  expect(b.packets).toHaveLength(1)
  b.chat.dispose()
  await a.chat.send("solo again")
  expect(b.packets).toHaveLength(1)
  expect(video.packets).toHaveLength(0)
  vi.advanceTimersByTime(1000)
  const c = join("c")
  a.room.emit(RoomEvent.ParticipantDisconnected, c.local)
  await a.chat.send("left")
  expect(c.packets).toHaveLength(0)
})

it("rebuilds membership after reconnect", async () => {
  const a = join("a")
  const b = join("b")
  vi.advanceTimersByTime(1000)
  a.room.emit(RoomEvent.Reconnecting)
  a.room.emit(RoomEvent.Reconnected)
  await a.chat.send("back")
  expect(b.packets).toHaveLength(1)
})

it("validates sender, topic, reliability, membership, payload, sequence and inbound rate", () => {
  const a = join("a")
  const b = join("b", 7)
  const deliver = (bytes, peer = b.local, kind = DataPacket_Kind.RELIABLE, topic = chatTopic) =>
    a.room.emit(RoomEvent.DataReceived, bytes, peer, kind, topic)
  const valid = encode([1, "hello"])
  deliver(valid, join("video", 0, null).local)
  deliver(valid, { ...b.local })
  deliver(valid, b.local, DataPacket_Kind.LOSSY)
  deliver(valid, b.local, 0, "lk-chat")
  deliver(new Uint8Array(1025))
  deliver(new Uint8Array([255]))
  deliver(encode(["studio", 1, "hello"]))
  deliver(encode([1, "a".repeat(241)]))
  vi.advanceTimersByTime(3000)
  deliver(encode([1, "hello", "fake"]))
  deliver(encode([1, "   "]))
  deliver(encode([1, "bad\ntext"]))
  expect(a.chat.getSnapshot().messages).toEqual([])
  vi.advanceTimersByTime(3000)
  deliver(valid)
  deliver(valid)
  deliver(encode([2, "two"]))
  deliver(encode([3, "too fast"]))
  expect(a.chat.getSnapshot().messages.map(m => m.text)).toEqual(["hello", "two"])
})

it("keeps repeated messages distinct in the feed", async () => {
  const a = join("a")
  const b = join("b")
  await a.chat.send("hello")
  await a.chat.send("hello")
  expect(b.chat.getSnapshot().messages).toMatchObject([
    { id: 1, text: "hello" },
    { id: 2, text: "hello" },
  ])
})

it("keeps history across scenes without overhead chat or stale recipients", async () => {
  const a = join("a")
  const b = join("b")
  const head = b.world.scene.children[0].children[0]
  await a.chat.send("first")
  expect(head.children).toHaveLength(1)
  b.presence.update(["studio", 0, 0, 0, 0, 0, 0, "blue"])
  await b.chat.send("second")
  vi.advanceTimersByTime(11000)
  expect(b.chat.getSnapshot().messages.map(m => m.text)).toEqual(["first", "second"])
  expect(a.chat.getSnapshot().messages.at(-1).text).toBe("second")
})

it("caps history and publishes, and clears history on leaving 3D", async () => {
  const a = join("a")
  const b = join("b")
  for (let i = 0; i < 10; i++) await a.chat.send("burst")
  expect(b.packets).toHaveLength(3)
  for (let i = 0; i < 52; i++) {
    vi.advanceTimersByTime(1000)
    await a.chat.send(String(i))
  }
  expect(b.chat.getSnapshot().messages).toHaveLength(50)
  expect(b.chat.getSnapshot().messages[0].text).toBe("2")
  b.chat.dispose()
  expect(b.chat.getSnapshot().messages).toEqual([])
  expect(await b.chat.send("late")).toBe("failed")
})

it("does not echo failed sends or send without grants", async () => {
  const a = join("a")
  join("b")
  a.local.publishData.mockClear().mockRejectedValueOnce(new Error("offline"))
  expect(await a.chat.send("test")).toBe("failed")
  a.local.permissions = { canPublishData: false }
  expect(await a.chat.send("blocked")).toBe("failed")
  expect(a.local.publishData).toHaveBeenCalledOnce()
  expect(a.chat.getSnapshot().messages).toEqual([])
})

it.each([10, 20])("uses one publish in a group of %i even when players spread out", async size => {
  const a = join("speaker")
  const audience = Array.from({ length: size - 1 }, (_, i) => join("peer" + i, 0, "studio"))
  const pose = (seq, distance) => encode([seq, "lobby", distance, 0, 0, 0, 0, 0, "blue"])
  a.local.publishData.mockClear()
  for (const { local } of audience) a.room.emit(RoomEvent.DataReceived, pose(1, 1), local, 0, poseTopic)
  await a.chat.send("group")
  expect(a.local.publishData).toHaveBeenCalledOnce()
  expect(audience.every(client => client.packets.length === 1)).toBe(true)
  for (const { local } of audience.slice(1)) a.room.emit(RoomEvent.DataReceived, pose(2, 9), local, 0, poseTopic)
  await a.chat.send("group again")
  expect(a.local.publishData).toHaveBeenCalledTimes(2)
  expect(audience.every(client => client.packets.length === 2)).toBe(true)
})

it("counts only unread peer messages across scenes and resets when the drawer opens", async () => {
  const me = join("me")
  const peer = join("peer", 1, "studio")
  await peer.chat.send("one")
  await me.chat.send("my reply")
  await peer.chat.send("two")
  expect(me.chat.getSnapshot().unread).toBe(2)
  me.chat.setReading(true)
  await peer.chat.send("three")
  expect(me.chat.getSnapshot().unread).toBe(0)
  me.chat.setReading(false)
  vi.advanceTimersByTime(1000)
  await peer.chat.send("four")
  expect(me.chat.getSnapshot().unread).toBe(1)
})

it("animates an emote on a second client from one packet with no chat activity", () => {
  const me = join("me")
  const other = join("peer", 2)
  me.local.publishData.mockClear()
  other.local.publishData.mockClear()
  me.presence.emote(4)
  const camera = { position: new Vector3(2, 1.68, 0) }
  const [body] = other.world.scene.children
  for (let frame = 0; frame < 100; frame++) {
    vi.advanceTimersByTime(20)
    other.peers.draw(performance.now(), .02, camera)
    if (frame === 22) expect(body.morphTargetInfluences[10]).toBeGreaterThan(.95)
  }
  expect(body.morphTargetInfluences[10]).toBe(0)
  expect(other.chat.getSnapshot()).toEqual({ messages: [], unread: 0 })
  expect(me.local.publishData).toHaveBeenCalledOnce()
  expect(other.local.publishData).not.toHaveBeenCalled()
})
