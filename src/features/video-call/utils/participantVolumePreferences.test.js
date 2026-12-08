
import { test } from "vitest"
import assert from "@/shared/test-utils/nodeAssertStrict"

import {
  getParticipantIdentifier,
  getVolumeStorageKey,
  getSavedParticipantVolume,
  saveParticipantVolume,
  applySavedParticipantVolume,
  applyParticipantVolume,
  applyStoredParticipantVolume,
} from "./participantVolumePreferences.js"

const createStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _dump: () => Object.fromEntries(map),
  }
}

test("getParticipantIdentifier handles string and object metadata", () => {
  const p1 = {
    identity: "ident-1",
    metadata: JSON.stringify({ accountId: 101 }),
  }
  assert.deepEqual(getParticipantIdentifier(p1), {
    accountId: "101",
    identity: "ident-1",
  })

  const p2 = {
    identity: "ident-2",
    metadata: { accountId: "202" },
  }
  assert.deepEqual(getParticipantIdentifier(p2), {
    accountId: "202",
    identity: "ident-2",
  })

  const p3 = {
    identity: "ident-3",
  }
  assert.deepEqual(getParticipantIdentifier(p3), {
    accountId: null,
    identity: "ident-3",
  })
})

test("getVolumeStorageKey scopes by user account id", () => {
  assert.equal(getVolumeStorageKey(42), "catspeak_participant_volumes_42")
  assert.equal(getVolumeStorageKey(null), "catspeak_participant_volumes_global")
  assert.equal(getVolumeStorageKey(""), "catspeak_participant_volumes_global")
})

test("saveParticipantVolume persists clamped volume for both accountId and identity", () => {
  const storage = createStorage()
  const participant = {
    identity: "user-alpha",
    metadata: JSON.stringify({ accountId: 77 }),
  }

  saveParticipantVolume(participant, 0.45, 12, { storage })

  const raw = storage.getItem("catspeak_participant_volumes_12")
  assert.ok(raw)
  const map = JSON.parse(raw)
  assert.equal(map["77"], 0.45)
  assert.equal(map["user-alpha"], 0.45)
})

test("saveParticipantVolume clamps between 0 and 1", () => {
  const storage = createStorage()
  const p1 = { identity: "p-high" }
  saveParticipantVolume(p1, 1.5, null, { storage })
  assert.equal(getSavedParticipantVolume(p1, null, { storage }), 1)

  const p2 = { identity: "p-low" }
  saveParticipantVolume(p2, -0.5, null, { storage })
  assert.equal(getSavedParticipantVolume(p2, null, { storage }), 0)
})

test("getSavedParticipantVolume retrieves volume by accountId or identity", () => {
  const storage = createStorage({
    catspeak_participant_volumes_12: JSON.stringify({
      "88": 0.3,
      "only-identity": 0.75,
    }),
  })

  // Match by accountId
  const p1 = {
    identity: "new-session-identity",
    metadata: JSON.stringify({ accountId: 88 }),
  }
  assert.equal(getSavedParticipantVolume(p1, 12, { storage }), 0.3)

  // Match by identity
  const p2 = {
    identity: "only-identity",
  }
  assert.equal(getSavedParticipantVolume(p2, 12, { storage }), 0.75)

  // Unknown participant
  const p3 = {
    identity: "unknown",
  }
  assert.equal(getSavedParticipantVolume(p3, 12, { storage }), null)
})

test("applySavedParticipantVolume invokes participant.setVolume if saved", () => {
  const storage = createStorage({
    catspeak_participant_volumes_12: JSON.stringify({ "99": 0.6 }),
  })

  let setVolumeCalledWith = null
  const participant = {
    identity: "p99",
    metadata: JSON.stringify({ accountId: 99 }),
    setVolume: (val) => {
      setVolumeCalledWith = val
    },
  }

  const result = applySavedParticipantVolume(participant, 12, { storage })
  assert.equal(result, 0.6)
  assert.equal(setVolumeCalledWith, 0.6)
})

test("applySavedParticipantVolume ignores local participant", () => {
  const storage = createStorage({
    catspeak_participant_volumes_global: JSON.stringify({ me: 0.5 }),
  })
  const localParticipant = {
    isLocal: true,
    identity: "me",
    setVolume: () => {
      assert.fail("Should not be called for local participant")
    },
  }

  const result = applySavedParticipantVolume(localParticipant, null, { storage })
  assert.equal(result, null)
})

const createAudioParticipant = ({ trackVolumeSpy } = {}) => {
  const calls = []
  const micTrack = {
    kind: "audio",
    setVolume: (v) => {
      calls.push(["mic", v])
      trackVolumeSpy?.("mic", v)
    },
  }
  const screenTrack = {
    kind: "audio",
    setVolume: (v) => {
      calls.push(["screen", v])
      trackVolumeSpy?.("screen", v)
    },
  }
  const publications = new Map([
    ["mic", { track: micTrack }],
    ["screen", { track: screenTrack }],
  ])
  return {
    participant: {
      identity: "p99",
      metadata: JSON.stringify({ accountId: 99 }),
      setVolume: (v, source) => calls.push([`source:${source}`, v]),
      audioTrackPublications: publications,
    },
    calls,
  }
}

test("applyParticipantVolume applies to mic, screen-share audio and attached audio tracks", () => {
  const { participant, calls } = createAudioParticipant()

  const applied = applyParticipantVolume(participant, 0)

  assert.equal(applied, 0)
  assert.ok(calls.some(([target, value]) => target === "source:microphone" && value === 0))
  assert.ok(
    calls.some(
      ([target, value]) => target === "source:screen_share_audio" && value === 0,
    ),
  )
  assert.ok(calls.some(([target, value]) => target === "mic" && value === 0))
  assert.ok(calls.some(([target, value]) => target === "screen" && value === 0))
})

test("applyStoredParticipantVolume restores a saved 0 without snapping to 1", () => {
  const storage = createStorage({
    catspeak_participant_volumes_global: JSON.stringify({ "99": 0 }),
  })
  const { participant, calls } = createAudioParticipant()
  const track = {
    kind: "audio",
    setVolume: (v) => calls.push(["subscribed", v]),
  }

  const applied = applyStoredParticipantVolume(participant, track, null, { storage })

  assert.equal(applied, 0)
  assert.ok(calls.some(([target, value]) => target === "subscribed" && value === 0))
  assert.ok(calls.every(([, value]) => value === 0))
})

test("applyStoredParticipantVolume returns null when nothing is stored", () => {
  const storage = createStorage()
  const { participant } = createAudioParticipant()
  const track = { kind: "audio", setVolume: () => {} }

  assert.equal(applyStoredParticipantVolume(participant, track, 12, { storage }), null)
})

test("saveParticipantVolume mirrors into the account-agnostic map for the pure helper", () => {
  const storage = createStorage()
  const participant = {
    identity: "user-alpha",
    metadata: JSON.stringify({ accountId: 77 }),
  }

  saveParticipantVolume(participant, 0.25, 12, { storage })

  const globalRaw = storage.getItem("catspeak_participant_volumes_global")
  assert.ok(globalRaw)
  const globalMap = JSON.parse(globalRaw)
  assert.equal(globalMap["77"], 0.25)
  assert.equal(globalMap["user-alpha"], 0.25)
  assert.equal(applyStoredParticipantVolume(participant, null, null, { storage }), 0.25)
})
