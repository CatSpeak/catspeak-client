// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const callHarness = vi.hoisted(() => ({ current: {} }))

vi.mock("@/features/video-call/context/videoCallContext", () => ({
  useGlobalVideoCall: () => callHarness.current,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { rooms: { game: { drawGuess: {} } } } }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}))

import {
  DRAW_GUESS_TOPIC,
  decodeDrawGuessPacket,
  encodeDrawGuessPacket,
} from "../utils/drawGuessProtocol"
import { useDrawGuessChatBridge } from "../utils/drawGuessChatBridge"
import { useDrawGuessGame } from "./useDrawGuessGame"

const createRoom = (identity = "host-1") => {
  const listeners = new Map()
  const published = []
  return {
    published,
    localParticipant: {
      identity,
      name: "Host",
      metadata: JSON.stringify({ accountId: 1, fullName: "Host" }),
      publishData: vi.fn((payload, options) => {
        published.push({ options, packet: decodeDrawGuessPacket(payload) })
        return Promise.resolve()
      }),
    },
    on(evt, fn) {
      const set = listeners.get(evt) ?? new Set()
      set.add(fn)
      listeners.set(evt, set)
    },
    off(evt, fn) {
      listeners.get(evt)?.delete(fn)
    },
    emit(packet, participant) {
      const bytes = encodeDrawGuessPacket(packet)
      for (const fn of listeners.get(RoomEvent.DataReceived) ?? []) {
        fn(bytes, participant, undefined, DRAW_GUESS_TOPIC)
      }
    },
  }
}

let mounted = null

const mount = async (roomProps) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const gameRef = { current: null }
  const chatRef = { current: null }

  const Probe = () => {
    const game = useDrawGuessGame({ roomLanguage: "vi" })
    const chat = useDrawGuessChatBridge()
    useEffect(() => {
      gameRef.current = game
      chatRef.current = chat
    })
    return null
  }

  callHarness.current = roomProps
  await act(async () => root.render(<Probe />))
  const rerender = async (nextProps) => {
    callHarness.current = nextProps
    await act(async () => root.render(<Probe />))
  }
  mounted = { container, root, gameRef, chatRef, rerender }
  return mounted
}

beforeEach(() => {
  vi.useFakeTimers()
  mounted = null
})

afterEach(async () => {
  vi.useRealTimers()
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("useDrawGuessGame", () => {
  it("runs first-winner flow, never leaks secretWord publicly, and highlights winner green in chat", async () => {
    const lkRoom = createRoom("host-1")
    const pHost = lkRoom.localParticipant
    const pDrawer = {
      identity: "drawer-2",
      name: "Artist",
      metadata: JSON.stringify({ accountId: 2, fullName: "Artist" }),
    }
    const pGuesser = {
      identity: "guesser-3",
      name: "Guesser",
      metadata: JSON.stringify({ accountId: 3, fullName: "Guesser" }),
    }

    const { gameRef, chatRef } = await mount({
      lkRoom,
      localParticipant: pHost,
      participants: [pHost, pDrawer, pGuesser],
      user: { accountId: 1, fullName: "Host" },
      room: { creatorId: 1 },
      isHost: true,
    })

    await act(async () => gameRef.current.openLobby())
    expect(gameRef.current.phase).toBe("lobby_setup")

    await act(async () => {
      gameRef.current.updateConfig({
        wordSetterMode: "host",
        drawerMode: "pick",
        drawerId: "2",
        endOnFirstCorrect: true,
      })
    })
    await act(async () => gameRef.current.startNextRound())
    expect(gameRef.current.phase).toBe("word_selection")

    await act(async () => gameRef.current.submitSecretWord("con mèo", "Động vật"))
    const publicStart = lkRoom.published.find((p) => p.packet?.t === "round-drawing-start")
    expect(publicStart).toBeDefined()
    expect(publicStart.packet.secretWord).toBeUndefined()
    expect(publicStart.options.destinationIdentities).toBeUndefined()

    const secretGrant = lkRoom.published.find((p) => p.packet?.t === "secret-word-grant")
    expect(secretGrant.options.destinationIdentities).toEqual(["drawer-2"])

    // Advance past 3s role reveal into drawing
    await act(async () => {
      vi.advanceTimersByTime(30_500)
    })
    expect(gameRef.current.phase).toBe("drawing")

    // Guesser answers correctly
    await act(async () => {
      lkRoom.emit({ v: 1, t: "guess-submit", text: "con mèo" }, pGuesser)
    })
    expect(gameRef.current.phase).toBe("round_result")
    expect(gameRef.current.winnerId).toBe("3")
    expect(chatRef.current.extraMessages.some((m) => m.isCorrectGuess === true)).toBe(true)
  })

  it("handles guess-ack in all-guess mode by setting myCorrectWord & green chat bubble on guesser screen", async () => {
    const lkRoom = createRoom("guesser-3")
    const pGuesser = {
      identity: "guesser-3",
      name: "Guesser",
      metadata: JSON.stringify({ accountId: 3, fullName: "Guesser" }),
    }
    const pHost = {
      identity: "host-1",
      name: "Host",
      metadata: JSON.stringify({ accountId: 1, fullName: "Host" }),
    }

    const { gameRef, chatRef } = await mount({
      lkRoom,
      localParticipant: pGuesser,
      participants: [pHost, pGuesser],
      user: { accountId: 3, fullName: "Guesser" },
      room: { creatorId: 1 },
      isHost: false,
    })

    await act(async () => {
      lkRoom.emit(
        {
          v: 1,
          t: "session-open",
          config: { endOnFirstCorrect: false, totalRounds: 3, drawDurationSec: 60 },
        },
        pHost,
      )
      lkRoom.emit(
        {
          v: 1,
          t: "round-word-pick",
          roundNumber: 1,
          wordSetterId: "1",
          wordSetterIdentity: "host-1",
          drawerId: "2",
          drawerIdentity: "drawer-2",
          wordPickEndsAt: Date.now() + 30_000,
        },
        pHost,
      )
      lkRoom.emit(
        {
          v: 1,
          t: "round-drawing-start",
          roundNumber: 1,
          wordMask: "_ _ _",
          charCount: 3,
          revealEndsAt: Date.now() - 10,
          drawingStartedAt: Date.now() - 10,
          drawingEndsAt: Date.now() + 60_000,
        },
        pHost,
      )
      lkRoom.emit(
        {
          v: 1,
          t: "guess-ack",
          outcome: "correct",
          revealedWord: "cat",
          guessText: "cat",
          pointsEarned: 185,
          rank: 1,
        },
        pHost,
      )
    })

    expect(gameRef.current.hasGuessedCorrectly).toBe(true)
    expect(gameRef.current.myCorrectWord).toBe("cat")
    expect(gameRef.current.myPointsEarned).toBe(185)
    expect(
      chatRef.current.extraMessages.some(
        (m) => m.isCorrectGuess === true && m.message === "cat",
      ),
    ).toBe(true)
  })

  it("runs vocabulary list mode with 2-word choice, 30s thinking timer, no-repeat drawer rotation, and auto round progression", async () => {
    const lkRoom = createRoom("host-1")
    const pHost = lkRoom.localParticipant
    const p2 = {
      identity: "p-2",
      name: "Player 2",
      metadata: JSON.stringify({ accountId: 2, fullName: "Player 2" }),
    }
    const p3 = {
      identity: "p-3",
      name: "Player 3",
      metadata: JSON.stringify({ accountId: 3, fullName: "Player 3" }),
    }
    const participantById = { 1: pHost, 2: p2, 3: p3 }

    const { gameRef } = await mount({
      lkRoom,
      localParticipant: pHost,
      participants: [pHost, p2, p3],
      user: { accountId: 1, fullName: "Host" },
      room: { creatorId: 1 },
      isHost: true,
    })

    await act(async () => gameRef.current.openLobby())
    // Default: Host does NOT participate in the game
    expect(gameRef.current.config.hostParticipates).toBe(false)
    expect(gameRef.current.players.map((p) => p.id)).toEqual(["2", "3"])

    await act(async () => {
      gameRef.current.setVocabWords(["quả táo", "con mèo", "xe đạp", "cầu vồng"])
      gameRef.current.updateConfig({
        wordSource: "vocab",
        totalRounds: 2,
        endOnFirstCorrect: true,
      })
    })
    await act(async () => gameRef.current.startNextRound())

    expect(gameRef.current.phase).toBe("word_selection")
    expect(gameRef.current.roundNumber).toBe(1)
    expect(gameRef.current.wordPickEndsAt).toBeGreaterThan(Date.now())

    const r1Public = lkRoom.published.find(
      (p) => p.packet?.t === "round-word-pick" && p.packet?.roundNumber === 1,
    )
    expect(r1Public).toBeDefined()
    expect(r1Public.packet.choices).toBeUndefined()

    const drawer1 = String(gameRef.current.drawerId)
    expect(["2", "3"]).toContain(drawer1)
    let chosenWord1 = ""
    if (drawer1 === "1") {
      expect(gameRef.current.wordChoices).toHaveLength(2)
      chosenWord1 = gameRef.current.wordChoices[0]
      await act(async () => gameRef.current.pickVocabWord(0))
    } else {
      const choicePkt = lkRoom.published.find(
        (p) => p.packet?.t === "word-choices" && p.packet?.roundNumber === 1,
      )
      expect(choicePkt).toBeDefined()
      expect(choicePkt.options.destinationIdentities).toEqual([
        participantById[drawer1].identity,
      ])
      expect(choicePkt.packet.choices).toHaveLength(2)
      chosenWord1 = choicePkt.packet.choices[0]
      await act(async () => {
        lkRoom.emit(
          { v: 1, t: "word-pick", roundNumber: 1, index: 0 },
          participantById[drawer1],
        )
      })
    }

    // Skips 30s role_reveal splash immediately in vocabulary mode
    expect(gameRef.current.phase).toBe("drawing")

    // Non-participating Host: normal chat passes through, keyword spoiler is blocked
    let normalHostRes = null
    let spoilerHostRes = null
    await act(async () => {
      normalHostRes = await gameRef.current.submitChatGuess("cố lên các em")
      spoilerHostRes = await gameRef.current.submitChatGuess(chosenWord1)
    })
    expect(normalHostRes).toEqual({ handled: false })
    expect(spoilerHostRes).toEqual({ handled: true })

    // Solve Round 1 with the other participating student guesser
    const guesser1Id = ["2", "3"].find((id) => id !== drawer1)
    await act(async () => {
      lkRoom.emit(
        { v: 1, t: "guess-submit", text: chosenWord1 },
        participantById[guesser1Id],
      )
    })
    expect(gameRef.current.phase).toBe("round_result")
    expect(gameRef.current.scores[guesser1Id]).toBe(1)

    // Auto-advance to Round 2 after 8s
    await act(async () => {
      vi.advanceTimersByTime(8_500)
    })
    expect(gameRef.current.phase).toBe("word_selection")
    expect(gameRef.current.roundNumber).toBe(2)

    const drawer2 = String(gameRef.current.drawerId)
    expect(["2", "3"]).toContain(drawer2)
    expect(drawer2).not.toBe(drawer1)

    let r2Choices = []
    if (drawer2 === "1") {
      r2Choices = gameRef.current.wordChoices
    } else {
      const choicePkt2 = lkRoom.published.find(
        (p) => p.packet?.t === "word-choices" && p.packet?.roundNumber === 2,
      )
      expect(choicePkt2).toBeDefined()
      r2Choices = choicePkt2.packet.choices
    }
    expect(r2Choices).toHaveLength(2)
    expect(r2Choices).not.toContain(chosenWord1)

    // Let 30s thinking timer expire to verify auto-pick into drawing
    await act(async () => {
      vi.advanceTimersByTime(30_500)
    })
    expect(gameRef.current.phase).toBe("drawing")

    // Finish Round 2 via host skip and verify auto-finish to game_over after 8s
    await act(async () => gameRef.current.skipOrEndRound())
    expect(gameRef.current.phase).toBe("round_result")

    await act(async () => {
      vi.advanceTimersByTime(8_500)
    })
    expect(gameRef.current.phase).toBe("game_over")
  })

  it("excludes host from guesserCount & all_guessed by default, and includes host when hostParticipates is enabled", async () => {
    const lkRoom = createRoom("host-1")
    const pHost = lkRoom.localParticipant
    const p2 = {
      identity: "p-2",
      name: "Student 2",
      metadata: JSON.stringify({ accountId: 2, fullName: "Student 2" }),
    }
    const p3 = {
      identity: "p-3",
      name: "Student 3",
      metadata: JSON.stringify({ accountId: 3, fullName: "Student 3" }),
    }

    const { gameRef } = await mount({
      lkRoom,
      localParticipant: pHost,
      participants: [pHost, p2, p3],
      user: { accountId: 1, fullName: "Host" },
      room: { creatorId: 1 },
      isHost: true,
    })

    await act(async () => gameRef.current.openLobby())
    expect(gameRef.current.config.hostParticipates).toBe(false)
    expect(gameRef.current.players.map((p) => p.id)).toEqual(["2", "3"])

    await act(async () => gameRef.current.updateConfig({ hostParticipates: true }))
    expect(gameRef.current.players.map((p) => p.id)).toEqual(["1", "2", "3"])

    await act(async () => {
      gameRef.current.updateConfig({
        hostParticipates: false,
        endOnFirstCorrect: false,
        wordSetterMode: "host",
        drawerMode: "pick",
        drawerId: "2",
      })
    })
    expect(gameRef.current.players.map((p) => p.id)).toEqual(["2", "3"])

    await act(async () => gameRef.current.startNextRound())
    await act(async () => gameRef.current.submitSecretWord("cat", ""))
    await act(async () => {
      vi.advanceTimersByTime(30_500)
    })
    expect(gameRef.current.phase).toBe("drawing")

    // Only p3 is an eligible guesser (Host is excluded, p2 is drawer) -> N = 1
    await act(async () => {
      lkRoom.emit({ v: 1, t: "guess-submit", text: "cat" }, p3)
    })
    expect(gameRef.current.phase).toBe("round_result")
    expect(gameRef.current.roundEndReason).toBe("all_guessed")
    expect(gameRef.current.scores["3"]).toBe(1)
  })

  it("excludes mid-round late joiner from scoring & all_guessed, flags isWaitingNextRound, and admits them on the next round", async () => {
    const lkRoom = createRoom("host-1")
    const pHost = lkRoom.localParticipant
    const p2 = {
      identity: "p-2",
      name: "Student 2",
      metadata: JSON.stringify({ accountId: 2, fullName: "Student 2" }),
    }
    const p3 = {
      identity: "p-3",
      name: "Student 3",
      metadata: JSON.stringify({ accountId: 3, fullName: "Student 3" }),
    }
    const p4 = {
      identity: "p-4",
      name: "Student 4",
      metadata: JSON.stringify({ accountId: 4, fullName: "Student 4" }),
    }
    const p5 = {
      identity: "p-5",
      name: "Late Joiner 5",
      metadata: JSON.stringify({ accountId: 5, fullName: "Late Joiner 5" }),
    }

    const baseProps = {
      lkRoom,
      localParticipant: pHost,
      participants: [pHost, p2, p3, p4],
      user: { accountId: 1, fullName: "Host" },
      room: { creatorId: 1 },
      isHost: true,
    }
    const { gameRef, rerender } = await mount(baseProps)

    await act(async () => gameRef.current.openLobby())
    await act(async () => {
      gameRef.current.updateConfig({
        hostParticipates: false,
        endOnFirstCorrect: false,
        wordSetterMode: "host",
        drawerMode: "pick",
        drawerId: "2",
      })
    })
    await act(async () => gameRef.current.startNextRound())
    expect(gameRef.current.roundPlayerIds).toEqual(["2", "3", "4"])

    await act(async () => gameRef.current.submitSecretWord("con mèo", ""))
    await act(async () => {
      vi.advanceTimersByTime(30_500)
    })
    expect(gameRef.current.phase).toBe("drawing")

    // 4th student (accountId 5) joins the room MID-ROUND
    await rerender({
      ...baseProps,
      participants: [pHost, p2, p3, p4, p5],
    })

    // Late joiner's guess is ignored
    await act(async () => {
      lkRoom.emit({ v: 1, t: "guess-submit", text: "con mèo" }, p5)
    })
    expect(gameRef.current.correctGuessers).toHaveLength(0)

    // First original guesser gets N = 2 points (3 round players - 1 drawer), NOT 3!
    await act(async () => {
      lkRoom.emit({ v: 1, t: "guess-submit", text: "con mèo" }, p3)
    })
    expect(gameRef.current.correctGuessers).toHaveLength(1)
    expect(gameRef.current.correctGuessers[0].points).toBe(2)

    // Second original guesser gets 1 point and round ends IMMEDIATELY without waiting for p5
    await act(async () => {
      lkRoom.emit({ v: 1, t: "guess-submit", text: "con mèo" }, p4)
    })
    expect(gameRef.current.phase).toBe("round_result")
    expect(gameRef.current.roundEndReason).toBe("all_guessed")
    expect(gameRef.current.scores["3"]).toBe(2)
    expect(gameRef.current.scores["4"]).toBe(1)
    expect(gameRef.current.scores["5"]).toBeUndefined()

    // Starting Round 2 admits p5 into the locked round roster
    await act(async () => gameRef.current.startNextRound())
    expect(gameRef.current.roundPlayerIds).toEqual(["2", "3", "4", "5"])

    // Verify client view for late joiner p5
    await act(async () => mounted.root.unmount())
    mounted.container.remove()

    const lateRoom = createRoom("p-5")
    const { gameRef: lateRef } = await mount({
      lkRoom: lateRoom,
      localParticipant: p5,
      participants: [pHost, p2, p3, p4, p5],
      user: { accountId: 5, fullName: "Late Joiner 5" },
      room: { creatorId: 1 },
      isHost: false,
    })

    await act(async () => {
      lateRoom.emit(
        {
          v: 1,
          t: "sync-snap",
          snapId: "snap-late-1",
          chunkIndex: 0,
          totalChunks: 1,
          meta: {
            active: true,
            phase: "drawing",
            hostId: "1",
            hostIdentity: "host-1",
            config: { hostParticipates: false, endOnFirstCorrect: false, totalRounds: 3 },
            roundNumber: 1,
            totalRounds: 3,
            wordSetterId: "1",
            wordSetterIdentity: "host-1",
            drawerId: "2",
            drawerIdentity: "p-2",
            wordMask: "_ _ _   _ _ _",
            roundPlayerIds: ["2", "3", "4"],
            scores: {},
            playerNames: {},
          },
          itemsChunk: [],
        },
        pHost,
      )
    })

    expect(lateRef.current.isWaitingNextRound).toBe(true)
    let lateChatRes = null
    await act(async () => {
      lateChatRes = await lateRef.current.submitChatGuess("con mèo")
    })
    expect(lateChatRes).toEqual({ handled: false })

    // Next round admits p5 and clears waiting banner
    await act(async () => {
      lateRoom.emit(
        {
          v: 1,
          t: "round-word-pick",
          roundNumber: 2,
          totalRounds: 3,
          wordSetterId: "1",
          wordSetterIdentity: "host-1",
          drawerId: "2",
          drawerIdentity: "p-2",
          roundPlayerIds: ["2", "3", "4", "5"],
        },
        pHost,
      )
    })
    expect(lateRef.current.isWaitingNextRound).toBe(false)
  })
})
