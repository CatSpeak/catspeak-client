// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"
import { LOCATION_TOPIC } from "./constants"
import { encodeLocationPacket } from "./policy"
import { getProximityVoiceManager } from "./manager"

function createPeer(identity) {
  const micTrack = { kind: "audio", setVolume: vi.fn() }
  const micPub = {
    trackSid: `${identity}-mic`,
    source: "microphone",
    kind: "audio",
    track: micTrack,
    setSubscribed: vi.fn(),
  }
  const screenAudioPub = {
    trackSid: `${identity}-screen-audio`,
    source: "screen_share_audio",
    kind: "audio",
    track: { kind: "audio", setVolume: vi.fn() },
    setSubscribed: vi.fn(),
  }
  return {
    identity,
    isLocal: false,
    micPub,
    screenAudioPub,
    audioTrackPublications: new Map([
      [micPub.trackSid, micPub],
      [screenAudioPub.trackSid, screenAudioPub],
    ]),
  }
}

describe("proximity-voice manager", () => {
  let events, publish, room, peer2d, peer3d, manager

  beforeEach(() => {
    vi.useFakeTimers()
    events = new Map()
    publish = vi.fn().mockResolvedValue(undefined)
    peer2d = createPeer("peer-2d")
    peer3d = createPeer("peer-3d")
    room = {
      state: "connected",
      localParticipant: { identity: "me", publishData: publish },
      remoteParticipants: new Map([
        [peer2d.identity, peer2d],
        [peer3d.identity, peer3d],
      ]),
      on: (event, fn) => events.set(event, fn),
      off: (event) => events.delete(event),
    }
    manager = getProximityVoiceManager(room)
  })

  afterEach(() => {
    manager.dispose()
    vi.useRealTimers()
  })

  function receiveLocation(seq, peer, location) {
    const bytes = encodeLocationPacket(seq, location)
    events.get(RoomEvent.DataReceived)(bytes, peer, 0, LOCATION_TOPIC)
  }

  it("isolates 2D and 3D pairs, fades with distance, unsubscribes >6m and leaves screen-share audio untouched", () => {
    receiveLocation(1, peer2d, { mode: "2d", scene: null })
    receiveLocation(1, peer3d, { mode: "3d", scene: "lobby" })

    // Local user starts in 2D: hears peer2d, unsubscribes peer3d.
    expect(peer2d.micPub.setSubscribed).toHaveBeenLastCalledWith(true)
    expect(peer3d.micPub.setSubscribed).toHaveBeenLastCalledWith(false)
    expect(peer3d.screenAudioPub.setSubscribed).not.toHaveBeenCalled()

    // Local user enters 3D lobby at (0, 0) while peer3d is at (4, 0) -> 0.5 volume.
    manager.setLocalLocation({ mode: "3d", scene: "lobby" })
    manager.setLocalPose(["lobby", 0, 0, 0])
    manager.setRemotePose(peer3d, "lobby", [4, 0, 0])

    expect(peer2d.micPub.setSubscribed).toHaveBeenLastCalledWith(false)
    expect(peer3d.micPub.setSubscribed).toHaveBeenLastCalledWith(true)
    expect(peer3d.micPub.track.setVolume).toHaveBeenLastCalledWith(0.5)

    // Moving further than 6m unsubscribes peer3d.
    manager.setRemotePose(peer3d, "lobby", [7, 0, 0])
    expect(peer3d.micPub.setSubscribed).toHaveBeenLastCalledWith(false)

    // Repeated updates while out-of-range do not call setSubscribed redundantly.
    const callsBefore = peer3d.micPub.setSubscribed.mock.calls.length
    manager.setRemotePose(peer3d, "lobby", [8, 0, 0])
    expect(peer3d.micPub.setSubscribed).toHaveBeenCalledTimes(callsBefore)

    // Returning to 2D restores peer2d and isolates peer3d.
    manager.setLocalLocation({ mode: "2d", scene: null })
    expect(peer2d.micPub.setSubscribed).toHaveBeenLastCalledWith(true)
    expect(peer3d.micPub.setSubscribed).toHaveBeenLastCalledWith(false)
  })
})
