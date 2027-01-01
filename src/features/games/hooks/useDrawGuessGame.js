import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { RoomEvent } from "livekit-client"
import { toast } from "react-hot-toast"

import { useGlobalVideoCall } from "@/features/video-call/context/videoCallContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import { isExternalAiAgent } from "@/features/video-call/utils/participantIdentity"
import { clamp01, hitTestAnnotations } from "@/features/video-call/utils/annotationGeometry"
import {
  buildKeywordMask,
  containsSecretKeyword,
  evaluateGuess,
  normalizeCategoryHint,
  normalizeKeyword,
  pickHintIndexToReveal,
  pickRandomSuggestions,
} from "../utils/drawGuessMatcher"
import {
  DRAW_GUESS_TOPIC,
  DRAW_GUESS_VERSION,
  MAX_CANVAS_ITEMS,
  ROLE_REVEAL_SEC,
  buildDrawGuessSyncChunks,
  calculateGuessPoints,
  clampDrawDuration,
  clampTotalRounds,
  decodeDrawGuessPacket,
  encodeDrawGuessPacket,
  exportDrawGuessArtworkPng,
  prepareDrawGuessStrokePoints,
  reassembleDrawGuessSyncChunk,
  validateCanvasItem,
} from "../utils/drawGuessProtocol"
import {
  clearDrawGuessChatMessages,
  pushDrawGuessChatMessage,
  setDrawGuessChatController,
} from "../utils/drawGuessChatBridge"
import {
  VOCAB_PICK_SEC,
  VOCAB_RESULT_AUTO_NEXT_SEC,
  markVocabWordUsed,
  pickNextDrawer,
  pickVocabChoices,
} from "../utils/drawGuessVocab"

const STROKE_BATCH_MS = 33
const IN_ROUND_PHASES = new Set([
  "word_selection",
  "role_reveal",
  "drawing",
  "round_result",
])

const createId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const parseMeta = (raw) => {
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

const isObserverMeta = (participant) => {
  const meta = parseMeta(participant?.metadata)
  return Boolean(
    meta.isObserver === true ||
      meta.role === "Observer" ||
      meta.role === "spectator" ||
      meta.isSpectator === true,
  )
}

const getParticipantInfo = (participant) => {
  const meta = parseMeta(participant?.metadata)
  const id = String(meta.accountId ?? participant?.identity ?? "")
  const name = (meta.fullName || participant?.name || id || "Player").trim()
  const avatarUrl =
    meta.meetingAvatarUrl || meta.avatarImageUrl || meta.avatarUrl || null
  return {
    id,
    identity: String(participant?.identity ?? id),
    name,
    avatarUrl,
  }
}

const pickRandomFrom = (list, excludeIds = new Set()) => {
  if (!Array.isArray(list) || list.length === 0) return null
  const filtered = list.filter((p) => !excludeIds.has(String(p.id)))
  const pool = filtered.length > 0 ? filtered : list
  return pool[Math.floor(Math.random() * pool.length)]
}

const filterParticipatingPlayers = (list, hostId, hostParticipates) => {
  if (!Array.isArray(list)) return []
  if (hostParticipates || hostId == null || hostId === "") return list
  return list.filter((p) => String(p.id) !== String(hostId))
}

const initialConfig = {
  drawDurationSec: 60,
  totalRounds: 3,
  endOnFirstCorrect: true,
  autoHints: true,
  hostParticipates: false,
  wordSetterMode: "host", // "host" | "pick" | "random"
  wordSource: "manual", // "manual" (setter types the word) | "vocab" (Host vocabulary list, drawer picks 1 of 2)
  wordSetterId: null,
  drawerMode: "random", // "random" | "pick"
  drawerId: null,
}

const initialSessionState = {
  active: false,
  phase: "idle", // idle | lobby_setup | word_selection | role_reveal | drawing | round_result | game_over
  hostId: null,
  hostIdentity: null,
  config: initialConfig,
  roundNumber: 0,
  totalRounds: 3,
  wordSetterId: null,
  wordSetterIdentity: null,
  wordSetterName: "",
  drawerId: null,
  drawerIdentity: null,
  drawerName: "",
  wordPickEndsAt: 0,
  wordChoices: [], // Vocab mode: the 2 words offered ONLY to the drawer
  revealEndsAt: 0,
  drawingStartedAt: 0,
  drawingEndsAt: 0,
  wordMask: "",
  wordLengths: [],
  charCount: 0,
  categoryHint: "",
  revealedIndices: [],
  secretWord: "", // Only populated for Word Setter, Drawer, Host (when set by host/peeked), or post-round reveal
  myCorrectWord: "", // Set immediately when local user guesses right (turns UI GREEN)
  myPointsEarned: 0,
  hasGuessedCorrectly: false,
  correctGuessers: [], // [{ id, name, rank, points }]
  winnerId: null,
  winnerName: "",
  winnerGuessText: "",
  roundEndReason: null, // won | all_guessed | timeout | host_skipped
  scores: {},
  scoresDelta: {},
  playerNames: {},
  roundPlayerIds: [],
  canvasBg: "#ffffff",
  canvasItems: [],
  liveStrokes: {},
  draftShape: null,
  album: [], // [{ roundNumber, secretWord, drawerName, winnerName, bgColor, items }]
  closeMissTick: 0,
  closeMissText: "",
}

export const useDrawGuessGame = ({ roomLanguage = "en" } = {}) => {
  const { t } = useLanguage()
  const {
    lkRoom = null,
    localParticipant = null,
    participants = [],
    user = null,
    room = null,
    isHost = false,
    setShowChat = null,
    setActiveChatTab = null,
  } = useGlobalVideoCall()

  const copy = t?.rooms?.game?.drawGuess ?? {}

  const [state, setState] = useState(initialSessionState)
  const [timeLeftSec, setTimeLeftSec] = useState(0)
  const [hostPeeked, setHostPeeked] = useState(false)

  const stateRef = useRef(state)
  const secretWordRef = useRef("")
  const revealedRef = useRef([])
  const hintsTriggeredRef = useRef({ half: false, quarter: false })
  const roundEndedRef = useRef(false)
  const correctListRef = useRef([])
  const historyRef = useRef({ undoStack: [], redoStack: [] })
  const strokeRef = useRef(null)
  const shapeRef = useRef(null)
  const syncBuffersRef = useRef({})
  const vocabRef = useRef([])
  const usedWordsRef = useRef(new Set())
  const drawnIdsRef = useRef(new Set())
  const choicesRef = useRef([])
  const lastDrawerRef = useRef(null)
  const [vocabWords, setVocabWordsState] = useState([])
  const latestRef = useRef({})

  const myIdentity = String(localParticipant?.identity ?? user?.accountId ?? "")
  const myId = String(user?.accountId ?? user?.id ?? localParticipant?.identity ?? "")
  const myName = (
    user?.fullName ||
    localParticipant?.name ||
    user?.username ||
    "Player"
  ).trim()

  const allPlayers = useMemo(() => {
    const map = new Map()
    const rawList =
      Array.isArray(participants) && participants.length > 0
        ? participants
        : localParticipant
          ? [localParticipant]
          : []
    for (const p of rawList) {
      if (!p || isExternalAiAgent(p) || isObserverMeta(p)) continue
      const info = getParticipantInfo(p)
      if (!info.id) continue
      map.set(info.id, info)
    }
    if (myId && !map.has(myId)) {
      map.set(myId, {
        id: myId,
        identity: myIdentity || myId,
        name: myName,
        avatarUrl: null,
      })
    }
    return Array.from(map.values())
  }, [participants, localParticipant, myId, myIdentity, myName])

  const isLocalHost = Boolean(
    isHost ||
      (room?.creatorId != null && String(room.creatorId) === myId) ||
      (state.hostId != null && String(state.hostId) === myId),
  )

  const effectiveHostId =
    state.hostId ??
    (isLocalHost ? myId : room?.creatorId != null ? String(room.creatorId) : null)

  const players = useMemo(
    () =>
      filterParticipatingPlayers(
        allPlayers,
        effectiveHostId,
        Boolean(state.config?.hostParticipates),
      ),
    [allPlayers, effectiveHostId, state.config?.hostParticipates],
  )

  useEffect(() => {
    stateRef.current = state
    latestRef.current = {
      lkRoom,
      allPlayers,
      players,
      myId,
      myIdentity,
      myName,
      isLocalHost,
      roomLanguage,
      t,
      copy,
      setShowChat,
      setActiveChatTab,
    }
  })

  const publish = useCallback((packet, { reliable = true, destinationIdentities } = {}) => {
    const local = latestRef.current.lkRoom?.localParticipant
    if (!local) return false
    try {
      const encoded = encodeDrawGuessPacket({ ...packet, v: DRAW_GUESS_VERSION })
      const options = { topic: DRAW_GUESS_TOPIC, reliable }
      if (Array.isArray(destinationIdentities) && destinationIdentities.length > 0) {
        const clean = [...new Set(destinationIdentities.filter(Boolean).map(String))]
        if (clean.length > 0) options.destinationIdentities = clean
      }
      const res = local.publishData(encoded, options)
      if (res && typeof res.catch === "function") res.catch(() => {})
      return true
    } catch {
      return false
    }
  }, [])

  const findPlayerById = useCallback((id) => {
    if (!id) return null
    return (
      latestRef.current.allPlayers.find((p) => String(p.id) === String(id)) || null
    )
  }, [])

  const finishRound = useCallback(
    (reason = "timeout", winnerPayload = null) => {
      const cur = stateRef.current
      if (!latestRef.current.isLocalHost || roundEndedRef.current) return
      roundEndedRef.current = true

      const finalWord = secretWordRef.current || cur.secretWord || ""
      const nextScores = { ...(cur.scores ?? {}) }
      const scoresDelta = {}
      const addScore = (pid, pts) => {
        if (!pid || !pts) return
        const key = String(pid)
        nextScores[key] = (nextScores[key] || 0) + pts
        scoresDelta[key] = (scoresDelta[key] || 0) + pts
      }

      const finalCorrectList = winnerPayload?.guesserId
        ? [
            ...correctListRef.current.filter(
              (g) => String(g.id) !== String(winnerPayload.guesserId),
            ),
            {
              id: String(winnerPayload.guesserId),
              name: winnerPayload.guesserName,
              rank: 1,
              points: winnerPayload.points,
            },
          ]
        : [...correctListRef.current]

      // Simple scoring: points are computed once per guesser at the moment of the
      // correct answer (1 pt in first-correct mode, N..1 in all-guess mode).
      // Drawer / Word Setter earn no points. Non-solvers earn nothing.
      finalCorrectList.forEach((g) => addScore(g.id, g.points))

      const topWinner = finalCorrectList[0] || null
      const winnerId = winnerPayload?.guesserId ?? topWinner?.id ?? null
      const winnerName = winnerPayload?.guesserName ?? topWinner?.name ?? ""
      const winnerGuessText = winnerPayload?.guessText ?? finalWord

      const payload = {
        t: "round-end",
        reason,
        roundNumber: cur.roundNumber,
        secretWord: finalWord,
        winnerId,
        winnerName,
        winnerGuessText,
        correctGuessers: finalCorrectList,
        scores: nextScores,
        scoresDelta,
        canvasBg: cur.canvasBg,
        items: cur.canvasItems,
      }

      publish(payload, { reliable: true })
      setState((prev) => {
        const albumEntry = {
          roundNumber: prev.roundNumber,
          secretWord: finalWord,
          drawerName: prev.drawerName,
          winnerName,
          bgColor: prev.canvasBg,
          items: prev.canvasItems,
        }
        const nextAlbum = [
          ...prev.album.filter((a) => a.roundNumber !== prev.roundNumber),
          albumEntry,
        ]
        return {
          ...prev,
          phase: "round_result",
          secretWord: finalWord,
          winnerId,
          winnerName,
          winnerGuessText,
          correctGuessers: finalCorrectList,
          roundEndReason: reason,
          scores: nextScores,
          scoresDelta,
          liveStrokes: {},
          draftShape: null,
          album: nextAlbum,
        }
      })

      if (reason === "won" && winnerId && winnerGuessText) {
        pushDrawGuessChatMessage({
          id: `dg-win-${cur.roundNumber}-${winnerId}`,
          timestamp: Date.now(),
          message: winnerGuessText,
          isCorrectGuess: true,
          pointsEarned: winnerPayload?.points || 0,
          from: {
            identity: String(winnerId),
            name: winnerName || "Winner",
            isLocal: String(winnerId) === String(latestRef.current.myId),
          },
        })
      }
    },
    [publish],
  )

  const beginRoundWithSecretWord = useCallback(
    (rawWord, rawCategory = "", { revealSec = ROLE_REVEAL_SEC } = {}) => {
      const cur = stateRef.current
      if (!latestRef.current.isLocalHost) return false
      const secretWord = normalizeKeyword(rawWord)
      if (!secretWord) return false
      const categoryHint = normalizeCategoryHint(rawCategory)
      const { mask, charCount, wordLengths } = buildKeywordMask(secretWord, [])

      secretWordRef.current = secretWord
      choicesRef.current = []
      if (cur.config.wordSource === "vocab") {
        markVocabWordUsed(usedWordsRef.current, secretWord)
      }
      revealedRef.current = []
      hintsTriggeredRef.current = { half: false, quarter: false }
      roundEndedRef.current = false
      correctListRef.current = []
      historyRef.current = { undoStack: [], redoStack: [] }

      const skipReveal = !(revealSec > 0)
      const nextPhase = skipReveal ? "drawing" : "role_reveal"
      const revealEndsAt = Date.now() + revealSec * 1000
      const durationMs = clampDrawDuration(cur.config.drawDurationSec) * 1000
      const drawingStartedAt = revealEndsAt
      const drawingEndsAt = revealEndsAt + durationMs

      // Targeted secret word ONLY to Drawer (+ Host stays informed locally without leaking to guessers)
      if (
        cur.drawerIdentity &&
        cur.drawerIdentity !== latestRef.current.myIdentity
      ) {
        publish(
          { t: "secret-word-grant", roundNumber: cur.roundNumber, secretWord, categoryHint },
          { reliable: true, destinationIdentities: [cur.drawerIdentity] },
        )
      }

      // Public start packet NEVER includes `secretWord`!
      publish(
        {
          t: "round-drawing-start",
          roundNumber: cur.roundNumber,
          wordMask: mask,
          wordLengths,
          charCount,
          categoryHint,
          skipReveal,
          revealEndsAt,
          drawingStartedAt,
          drawingEndsAt,
          roundPlayerIds: cur.roundPlayerIds,
        },
        { reliable: true },
      )

      const amDrawer = String(cur.drawerId) === String(latestRef.current.myId)
      const amSetter = String(cur.wordSetterId) === String(latestRef.current.myId)

      setHostPeeked(amDrawer || amSetter)
      setState((prev) => ({
        ...prev,
        phase: nextPhase,
        wordChoices: [],
        revealEndsAt,
        drawingStartedAt,
        drawingEndsAt,
        wordMask: mask,
        wordLengths,
        charCount,
        categoryHint,
        revealedIndices: [],
        secretWord: amDrawer || amSetter ? secretWord : "",
        myCorrectWord: "",
        myPointsEarned: 0,
        hasGuessedCorrectly: false,
        correctGuessers: [],
        winnerId: null,
        winnerName: "",
        winnerGuessText: "",
        roundEndReason: null,
        scoresDelta: {},
        canvasBg: "#ffffff",
        canvasItems: [],
        liveStrokes: {},
        draftShape: null,
      }))

      // Auto-open Room Chat on desktop for participating Guessers so they can type answers immediately
      if (
        (cur.config?.hostParticipates || !latestRef.current.isLocalHost) &&
        !amDrawer &&
        !amSetter &&
        typeof window !== "undefined" &&
        window.innerWidth >= 768
      ) {
        latestRef.current.setShowChat?.(true)
        latestRef.current.setActiveChatTab?.("room")
      }
      return true
    },
    [publish],
  )

  const evaluateAndRespondGuess = useCallback(
    (guesser, rawText) => {
      const cur = stateRef.current
      if (!latestRef.current.isLocalHost) return
      if (cur.phase !== "drawing" || roundEndedRef.current) return
      const guesserId = String(guesser.id)
      const guesserName = guesser.name || "Player"
      const guesserIdentity = guesser.identity

      // Ignore drawer / setter / non-playing host / late joiners not in this round / players who already got it right
      if (guesserId === String(cur.drawerId) || guesserId === String(cur.wordSetterId)) return
      if (!cur.config?.hostParticipates && guesserId === String(cur.hostId)) return
      const lockedRoundIds =
        Array.isArray(cur.roundPlayerIds) && cur.roundPlayerIds.length > 0
          ? cur.roundPlayerIds.map(String)
          : filterParticipatingPlayers(
              latestRef.current.allPlayers,
              cur.hostId,
              Boolean(cur.config?.hostParticipates),
            ).map((p) => String(p.id))
      if (!new Set(lockedRoundIds).has(guesserId)) return
      if (correctListRef.current.some((g) => String(g.id) === guesserId)) return

      const text = String(rawText ?? "").trim()
      if (!text) return
      const secretWord = secretWordRef.current
      const outcome = evaluateGuess(secretWord, text)
      const isMe = guesserId === String(latestRef.current.myId)

      if (outcome === "exact") {
        const rank = correctListRef.current.length + 1
        const roundEligibleIds = lockedRoundIds.filter(
          (id) =>
            id !== String(cur.drawerId) &&
            id !== String(cur.wordSetterId) &&
            (Boolean(cur.config?.hostParticipates) || id !== String(cur.hostId)),
        )
        const guesserCount = roundEligibleIds.length
        const points = calculateGuessPoints({
          endOnFirstCorrect: cur.config.endOnFirstCorrect,
          guesserCount,
          rank,
        })

        if (cur.config.endOnFirstCorrect) {
          if (!isMe && guesserIdentity) {
            publish(
              {
                t: "guess-ack",
                outcome: "correct",
                revealedWord: secretWord,
                pointsEarned: points,
                rank: 1,
                guessText: text,
                roundNumber: cur.roundNumber,
              },
              { reliable: true, destinationIdentities: [guesserIdentity] },
            )
          } else if (isMe) {
            setState((prev) => ({
              ...prev,
              hasGuessedCorrectly: true,
              myCorrectWord: secretWord,
              myPointsEarned: points,
            }))
          }
          finishRound("won", { guesserId, guesserName, points, guessText: text })
          return
        }

        // All-Guess Classroom Mode: record the solver & notify others WITHOUT revealing the word!
        // Scores are settled once in finishRound() from correctListRef (no stale state).
        const nextCorrectList = [
          ...correctListRef.current,
          { id: guesserId, name: guesserName, rank, points },
        ]
        correctListRef.current = nextCorrectList

        setState((prev) => ({
          ...prev,
          correctGuessers: nextCorrectList,
          ...(isMe
            ? {
                hasGuessedCorrectly: true,
                myCorrectWord: secretWord,
                myPointsEarned: points,
              }
            : {}),
        }))

        if (isMe) {
          pushDrawGuessChatMessage({
            id: createId("dg-me-ok"),
            timestamp: Date.now(),
            message: text,
            isCorrectGuess: true,
            pointsEarned: points,
            from: { identity: guesserIdentity, name: guesserName, isLocal: true },
          })
        } else if (guesserIdentity) {
          publish(
            {
              t: "guess-ack",
              outcome: "correct",
              revealedWord: secretWord,
              pointsEarned: points,
              rank,
              guessText: text,
              roundNumber: cur.roundNumber,
            },
            { reliable: true, destinationIdentities: [guesserIdentity] },
          )
        }

        // Broadcast spoiler-free celebration to room
        publish(
          {
            t: "player-guessed",
            guesserId,
            guesserName,
            rank,
            points,
            correctGuessers: nextCorrectList,
          },
          { reliable: true },
        )

        if (!isMe) {
          pushDrawGuessChatMessage({
            id: `dg-pg-${cur.roundNumber}-${guesserId}`,
            timestamp: Date.now(),
            message: (
              latestRef.current.copy.playerGuessedNotice ||
              "🐾 {{name}} đã đoán đúng! (#{{rank}} · +{{points}} pts)"
            )
              .replaceAll("{{name}}", guesserName)
              .replaceAll("{{rank}}", String(rank))
              .replaceAll("{{points}}", String(points)),
            isDrawGuessNotice: "correct",
            from: { identity: "catsketch", name: "CatSketch", isSystem: true },
          })
        }

        const connectedIds = new Set(
          latestRef.current.allPlayers.map((p) => String(p.id)),
        )
        const connectedEligibleIds = roundEligibleIds.filter((id) =>
          connectedIds.has(id),
        )
        const checkIds =
          connectedEligibleIds.length > 0 ? connectedEligibleIds : roundEligibleIds
        if (
          checkIds.length > 0 &&
          checkIds.every((id) =>
            nextCorrectList.some((g) => String(g.id) === id),
          )
        ) {
          finishRound("all_guessed")
        }
        return
      }

      if (outcome === "close") {
        if (isMe) {
          setState((prev) => ({
            ...prev,
            closeMissTick: prev.closeMissTick + 1,
            closeMissText: text,
          }))
          pushDrawGuessChatMessage({
            id: createId("dg-close"),
            timestamp: Date.now(),
            message: (
              latestRef.current.copy.closeGuessToast ||
              '🔥 "{{guess}}" gần đúng rồi!'
            ).replaceAll("{{guess}}", text),
            isDrawGuessNotice: "close",
            from: { identity: "catsketch", name: "CatSketch", isSystem: true },
          })
        } else if (guesserIdentity) {
          publish(
            { t: "guess-ack", outcome: "close", guessText: text },
            { reliable: true, destinationIdentities: [guesserIdentity] },
          )
        }
        return
      }

      // Wrong guess -> relay publicly into Room Chat so everyone feels the live energy!
      const msgEntry = {
        id: createId("dg-msg"),
        timestamp: Date.now(),
        message: text,
        from: { identity: guesserIdentity, name: guesserName, isLocal: isMe },
      }
      pushDrawGuessChatMessage(msgEntry)
      publish(
        {
          t: "public-guess",
          id: msgEntry.id,
          timestamp: msgEntry.timestamp,
          guesserId,
          guesserIdentity,
          guesserName,
          text,
        },
        { reliable: true },
      )
    },
    [finishRound, publish],
  )

  // LiveKit DataChannel listener
  useEffect(() => {
    if (!lkRoom) return undefined

    const handleData = (payload, participant, _kind, topic) => {
      if (topic !== DRAW_GUESS_TOPIC) return
      if (participant && isExternalAiAgent(participant)) return
      const sender = getParticipantInfo(participant)
      if (!sender.id) return

      const packet = decodeDrawGuessPacket(payload)
      if (!packet) return
      const cur = stateRef.current
      const isFromHost =
        cur.hostId == null ||
        String(sender.id) === String(cur.hostId) ||
        String(sender.identity) === String(cur.hostIdentity)
      const isFromDrawer =
        cur.drawerId != null &&
        (String(sender.id) === String(cur.drawerId) ||
          String(sender.identity) === String(cur.drawerIdentity))
      const isFromSetter =
        cur.wordSetterId != null &&
        (String(sender.id) === String(cur.wordSetterId) ||
          String(sender.identity) === String(cur.wordSetterIdentity))

      switch (packet.t) {
        case "session-open": {
          clearDrawGuessChatMessages()
          secretWordRef.current = ""
          setHostPeeked(false)
          setState({
            ...initialSessionState,
            active: true,
            phase: "lobby_setup",
            hostId: sender.id,
            hostIdentity: sender.identity,
            config: packet.config || initialConfig,
            totalRounds: packet.config?.totalRounds || 3,
            playerNames: packet.playerNames || {},
          })
          break
        }
        case "session-close": {
          if (!isFromHost) return
          clearDrawGuessChatMessages()
          secretWordRef.current = ""
          setHostPeeked(false)
          setState(initialSessionState)
          break
        }
        case "config-sync": {
          if (!isFromHost) return
          setState((prev) => ({
            ...prev,
            config: { ...prev.config, ...(packet.config || {}) },
            totalRounds: packet.config?.totalRounds ?? prev.totalRounds,
          }))
          break
        }
        case "round-word-pick": {
          if (!isFromHost) return
          secretWordRef.current = ""
          setHostPeeked(false)
          setState((prev) => ({
            ...prev,
            active: true,
            phase: "word_selection",
            wordChoices: [],
            config: packet.wordSource
              ? { ...prev.config, wordSource: packet.wordSource }
              : prev.config,
            roundNumber: packet.roundNumber,
            totalRounds: packet.totalRounds ?? prev.totalRounds,
            wordSetterId: packet.wordSetterId,
            wordSetterIdentity: packet.wordSetterIdentity,
            wordSetterName: packet.wordSetterName || "",
            drawerId: packet.drawerId,
            drawerIdentity: packet.drawerIdentity,
            drawerName: packet.drawerName || "",
            wordPickEndsAt: packet.wordPickEndsAt,
            secretWord: "",
            myCorrectWord: "",
            myPointsEarned: 0,
            hasGuessedCorrectly: false,
            correctGuessers: [],
            wordMask: "",
            categoryHint: "",
            canvasItems: [],
            liveStrokes: {},
            draftShape: null,
            playerNames: {
              ...prev.playerNames,
              ...(packet.playerNames || {}),
            },
            roundPlayerIds: Array.isArray(packet.roundPlayerIds)
              ? packet.roundPlayerIds.map(String)
              : [],
          }))
          break
        }
        case "word-choices": {
          if (!isFromHost) return
          const choices = Array.isArray(packet.choices)
            ? packet.choices.map(normalizeKeyword).filter(Boolean).slice(0, 2)
            : []
          const me = String(latestRef.current.myId)
          setState((prev) =>
            prev.roundNumber === packet.roundNumber && String(prev.drawerId) === me
              ? { ...prev, wordChoices: choices }
              : prev,
          )
          break
        }
        case "word-pick": {
          if (!latestRef.current.isLocalHost || !isFromDrawer) return
          const cur2 = stateRef.current
          if (cur2.phase !== "word_selection" || packet.roundNumber !== cur2.roundNumber) return
          const choice = choicesRef.current[packet.index]
          if (!choice) return
          beginRoundWithSecretWord(choice, "", { revealSec: 0 })
          break
        }
        case "secret-word-commit": {
          if (!latestRef.current.isLocalHost || !isFromSetter) return
          if (stateRef.current.phase !== "word_selection") return
          beginRoundWithSecretWord(packet.secretWord, packet.categoryHint)
          break
        }
        case "secret-word-grant": {
          if (!isFromHost) return
          secretWordRef.current = packet.secretWord || ""
          setState((prev) => ({
            ...prev,
            secretWord: packet.secretWord || prev.secretWord,
            categoryHint: packet.categoryHint ?? prev.categoryHint,
          }))
          break
        }
        case "round-drawing-start": {
          if (!isFromHost) return
          const amDrawer = String(stateRef.current.drawerId) === String(latestRef.current.myId)
          const amSetter = String(stateRef.current.wordSetterId) === String(latestRef.current.myId)
          setState((prev) => ({
            ...prev,
            phase: packet.skipReveal ? "drawing" : "role_reveal",
            roundNumber: packet.roundNumber,
            wordMask: packet.wordMask || "",
            wordLengths: packet.wordLengths || [],
            charCount: packet.charCount || 0,
            categoryHint: packet.categoryHint || "",
            revealedIndices: [],
            revealEndsAt: packet.revealEndsAt,
            drawingStartedAt: packet.drawingStartedAt,
            drawingEndsAt: packet.drawingEndsAt,
            hasGuessedCorrectly: false,
            myCorrectWord: "",
            myPointsEarned: 0,
            correctGuessers: [],
            canvasBg: "#ffffff",
            canvasItems: [],
            liveStrokes: {},
            draftShape: null,
            roundPlayerIds: Array.isArray(packet.roundPlayerIds)
              ? packet.roundPlayerIds.map(String)
              : prev.roundPlayerIds,
          }))
          const nextRoundIds = Array.isArray(packet.roundPlayerIds)
            ? packet.roundPlayerIds.map(String)
            : stateRef.current.roundPlayerIds
          const isRoundMember =
            !Array.isArray(nextRoundIds) ||
            nextRoundIds.length === 0 ||
            nextRoundIds.includes(String(latestRef.current.myId))
          const amNonPlayingHost =
            String(stateRef.current.hostId) === String(latestRef.current.myId) &&
            !stateRef.current.config?.hostParticipates
          if (
            isRoundMember &&
            !amNonPlayingHost &&
            !amDrawer &&
            !amSetter &&
            typeof window !== "undefined" &&
            window.innerWidth >= 768
          ) {
            latestRef.current.setShowChat?.(true)
            latestRef.current.setActiveChatTab?.("room")
          }
          break
        }
        case "hint-update": {
          if (!isFromHost) return
          setState((prev) => ({
            ...prev,
            wordMask: packet.wordMask || prev.wordMask,
            revealedIndices: packet.revealedIndices || prev.revealedIndices,
          }))
          break
        }
        case "guess-submit": {
          if (!latestRef.current.isLocalHost) return
          evaluateAndRespondGuess(sender, packet.text)
          break
        }
        case "guess-ack": {
          if (!isFromHost) return
          if (packet.outcome === "correct") {
            setState((prev) => ({
              ...prev,
              hasGuessedCorrectly: true,
              myCorrectWord: packet.revealedWord || prev.myCorrectWord,
              myPointsEarned: packet.pointsEarned || prev.myPointsEarned,
            }))
            pushDrawGuessChatMessage({
              id: createId("dg-ack-ok"),
              timestamp: Date.now(),
              message: packet.guessText || packet.revealedWord || "",
              isCorrectGuess: true,
              pointsEarned: packet.pointsEarned || 0,
              from: {
                identity: latestRef.current.myIdentity,
                name: latestRef.current.myName,
                isLocal: true,
              },
            })
          } else if (packet.outcome === "close") {
            setState((prev) => ({
              ...prev,
              closeMissTick: prev.closeMissTick + 1,
              closeMissText: packet.guessText || "",
            }))
            pushDrawGuessChatMessage({
              id: createId("dg-ack-close"),
              timestamp: Date.now(),
              message: (
                latestRef.current.copy.closeGuessToast ||
                '🔥 "{{guess}}" gần đúng rồi!'
              ).replaceAll("{{guess}}", packet.guessText || ""),
              isDrawGuessNotice: "close",
              from: { identity: "catsketch", name: "CatSketch", isSystem: true },
            })
          }
          break
        }
        case "player-guessed": {
          if (!isFromHost) return
          setState((prev) => ({
            ...prev,
            scores: packet.scores || prev.scores,
            correctGuessers: packet.correctGuessers || prev.correctGuessers,
          }))
          if (String(packet.guesserId) !== String(latestRef.current.myId)) {
            pushDrawGuessChatMessage({
              id: `dg-pg-${stateRef.current.roundNumber}-${packet.guesserId}`,
              timestamp: Date.now(),
              message: (
                latestRef.current.copy.playerGuessedNotice ||
                "🐾 {{name}} đã đoán đúng! (#{{rank}} · +{{points}} pts)"
              )
                .replaceAll("{{name}}", packet.guesserName || "Player")
                .replaceAll("{{rank}}", String(packet.rank || 1))
                .replaceAll("{{points}}", String(packet.points || 0)),
              isDrawGuessNotice: "correct",
              from: { identity: "catsketch", name: "CatSketch", isSystem: true },
            })
          }
          break
        }
        case "public-guess": {
          if (!isFromHost) return
          pushDrawGuessChatMessage({
            id: packet.id || createId("dg-pub"),
            timestamp: packet.timestamp || Date.now(),
            message: packet.text || "",
            from: {
              identity: packet.guesserIdentity || packet.guesserId,
              name: packet.guesserName || "Player",
              isLocal: String(packet.guesserId) === String(latestRef.current.myId),
            },
          })
          break
        }
        case "round-end": {
          if (!isFromHost) return
          setState((prev) => {
            const albumEntry = {
              roundNumber: packet.roundNumber ?? prev.roundNumber,
              secretWord: packet.secretWord || "",
              drawerName: prev.drawerName,
              winnerName: packet.winnerName || "",
              bgColor: packet.canvasBg || prev.canvasBg,
              items: Array.isArray(packet.items) ? packet.items : prev.canvasItems,
            }
            const nextAlbum = [
              ...prev.album.filter((a) => a.roundNumber !== albumEntry.roundNumber),
              albumEntry,
            ]
            return {
              ...prev,
              phase: "round_result",
              secretWord: packet.secretWord || prev.secretWord,
              winnerId: packet.winnerId ?? null,
              winnerName: packet.winnerName || "",
              winnerGuessText: packet.winnerGuessText || "",
              correctGuessers: packet.correctGuessers || prev.correctGuessers,
              roundEndReason: packet.reason || "timeout",
              scores: packet.scores || prev.scores,
              scoresDelta: packet.scoresDelta || {},
              liveStrokes: {},
              draftShape: null,
              album: nextAlbum,
            }
          })
          if (packet.reason === "won" && packet.winnerId && packet.winnerGuessText) {
            pushDrawGuessChatMessage({
              id: `dg-win-${packet.roundNumber}-${packet.winnerId}`,
              timestamp: Date.now(),
              message: packet.winnerGuessText,
              isCorrectGuess: true,
              pointsEarned: packet.scoresDelta?.[packet.winnerId] || 0,
              from: {
                identity: String(packet.winnerId),
                name: packet.winnerName || "Winner",
                isLocal: String(packet.winnerId) === String(latestRef.current.myId),
              },
            })
          }
          break
        }
        case "game-over": {
          if (!isFromHost) return
          setState((prev) => ({
            ...prev,
            phase: "game_over",
            scores: packet.scores || prev.scores,
            liveStrokes: {},
            draftShape: null,
          }))
          break
        }
        case "canvas-bg": {
          if (!isFromDrawer) return
          setState((prev) => ({ ...prev, canvasBg: packet.bgColor || "#ffffff" }))
          break
        }
        case "stroke-start": {
          if (!isFromDrawer) return
          const pt = packet.pt
          if (!Array.isArray(pt) || pt.length !== 2) return
          setState((prev) => ({
            ...prev,
            liveStrokes: {
              ...prev.liveStrokes,
              [packet.id]: {
                id: packet.id,
                kind: "stroke",
                tool: packet.tool || "pen",
                color: packet.color || "#1e293b",
                width: packet.width || 6,
                pts: [pt],
              },
            },
          }))
          break
        }
        case "stroke-point": {
          if (!isFromDrawer) return
          setState((prev) => {
            const live = prev.liveStrokes[packet.id]
            if (!live || !Array.isArray(packet.pts)) return prev
            return {
              ...prev,
              liveStrokes: {
                ...prev.liveStrokes,
                [packet.id]: { ...live, pts: [...live.pts, ...packet.pts].slice(-600) },
              },
            }
          })
          break
        }
        case "stroke-end": {
          if (!isFromDrawer) return
          const item = validateCanvasItem(packet.item)
          if (!item) return
          setState((prev) => {
            const nextLive = { ...prev.liveStrokes }
            delete nextLive[item.id]
            return {
              ...prev,
              liveStrokes: nextLive,
              canvasItems: [...prev.canvasItems, item].slice(-MAX_CANVAS_ITEMS),
            }
          })
          break
        }
        case "shape-commit": {
          if (!isFromDrawer) return
          const item = validateCanvasItem(packet.item)
          if (!item) return
          setState((prev) => ({
            ...prev,
            canvasItems: [...prev.canvasItems, item].slice(-MAX_CANVAS_ITEMS),
          }))
          break
        }
        case "erase": {
          if (!isFromDrawer) return
          const ids = new Set(packet.ids || [])
          setState((prev) => ({
            ...prev,
            canvasItems: prev.canvasItems.filter((i) => !ids.has(i.id)),
          }))
          break
        }
        case "undo": {
          if (!isFromDrawer) return
          setState((prev) => ({
            ...prev,
            canvasItems: prev.canvasItems.filter((i) => i.id !== packet.id),
          }))
          break
        }
        case "redo": {
          if (!isFromDrawer) return
          const item = validateCanvasItem(packet.item)
          if (!item) return
          setState((prev) => ({
            ...prev,
            canvasItems: prev.canvasItems.some((i) => i.id === item.id)
              ? prev.canvasItems
              : [...prev.canvasItems, item].slice(-MAX_CANVAS_ITEMS),
          }))
          break
        }
        case "clear": {
          if (!isFromDrawer) return
          setState((prev) => ({ ...prev, canvasItems: [], liveStrokes: {} }))
          break
        }
        case "sync-req": {
          if (!latestRef.current.isLocalHost || !stateRef.current.active) return
          const s = stateRef.current
          // Never include secretWord in sync-snap!
          const meta = {
            active: s.active,
            phase: s.phase,
            hostId: s.hostId,
            hostIdentity: s.hostIdentity,
            config: s.config,
            roundNumber: s.roundNumber,
            totalRounds: s.totalRounds,
            wordSetterId: s.wordSetterId,
            wordSetterIdentity: s.wordSetterIdentity,
            wordSetterName: s.wordSetterName,
            drawerId: s.drawerId,
            drawerIdentity: s.drawerIdentity,
            drawerName: s.drawerName,
            wordPickEndsAt: s.wordPickEndsAt,
            revealEndsAt: s.revealEndsAt,
            drawingStartedAt: s.drawingStartedAt,
            drawingEndsAt: s.drawingEndsAt,
            wordMask: s.wordMask,
            wordLengths: s.wordLengths,
            charCount: s.charCount,
            categoryHint: s.categoryHint,
            revealedIndices: s.revealedIndices,
            correctGuessers: s.correctGuessers,
            scores: s.scores,
            playerNames: s.playerNames,
            roundPlayerIds: s.roundPlayerIds,
            canvasBg: s.canvasBg,
          }
          const chunks = buildDrawGuessSyncChunks({ meta, items: s.canvasItems })
          chunks.forEach((chunk) =>
            publish(chunk, { reliable: true, destinationIdentities: [sender.identity] }),
          )
          const requesterIsDrawer =
            String(sender.id) === String(s.drawerId) ||
            String(sender.identity) === String(s.drawerIdentity)
          if (requesterIsDrawer && sender.identity) {
            if (s.phase === "word_selection" && choicesRef.current.length > 0) {
              publish(
                { t: "word-choices", roundNumber: s.roundNumber, choices: choicesRef.current },
                { reliable: true, destinationIdentities: [sender.identity] },
              )
            } else if (
              (s.phase === "role_reveal" || s.phase === "drawing") &&
              secretWordRef.current
            ) {
              publish(
                {
                  t: "secret-word-grant",
                  roundNumber: s.roundNumber,
                  secretWord: secretWordRef.current,
                  categoryHint: s.categoryHint,
                },
                { reliable: true, destinationIdentities: [sender.identity] },
              )
            }
          }
          break
        }
        case "sync-snap": {
          if (!isFromHost) return
          const res = reassembleDrawGuessSyncChunk(syncBuffersRef.current, packet)
          syncBuffersRef.current = res.buffers
          if (res.complete && res.meta) {
            setState((prev) => ({
              ...prev,
              ...res.meta,
              canvasItems: res.items || [],
              secretWord: prev.secretWord, // keep targeted word if already granted
              wordChoices: prev.wordChoices, // keep targeted choices if already granted
            }))
          }
          break
        }
        default:
          break
      }
    }

    lkRoom.on(RoomEvent.DataReceived, handleData)
    return () => {
      lkRoom.off(RoomEvent.DataReceived, handleData)
    }
  }, [lkRoom, beginRoundWithSecretWord, evaluateAndRespondGuess, publish])

  // Request sync on mount when connected (for late joiners)
  useEffect(() => {
    if (!lkRoom || !myIdentity) return
    publish({ t: "sync-req", requesterId: myIdentity }, { reliable: true })
  }, [lkRoom, myIdentity, publish])

  // Phase timer loop (role_reveal -> drawing, word_selection timeout, drawing hints & timeout)
  useEffect(() => {
    if (!state.active) return undefined
    const interval = setInterval(() => {
      const cur = stateRef.current
      const now = Date.now()

      if (cur.phase === "word_selection") {
        if (cur.wordPickEndsAt > 0) {
          // Vocabulary mode: drawer has VOCAB_PICK_SEC to choose 1 of 2 words.
          setTimeLeftSec(Math.max(0, Math.ceil((cur.wordPickEndsAt - now) / 1000)))
          const offered = choicesRef.current
          if (latestRef.current.isLocalHost && now >= cur.wordPickEndsAt && offered.length > 0) {
            const auto = offered[Math.floor(Math.random() * offered.length)]
            beginRoundWithSecretWord(auto, "", { revealSec: 0 })
          }
        } else {
          setTimeLeftSec(0)
        }
      } else if (cur.phase === "role_reveal") {
        const rem = Math.max(0, Math.ceil((cur.revealEndsAt - now) / 1000))
        setTimeLeftSec(rem)
        if (now >= cur.revealEndsAt) {
          setState((prev) => (prev.phase === "role_reveal" ? { ...prev, phase: "drawing" } : prev))
        }
      } else if (cur.phase === "drawing") {
        const remMs = Math.max(0, cur.drawingEndsAt - now)
        setTimeLeftSec(Math.ceil(remMs / 1000))

        if (latestRef.current.isLocalHost && !roundEndedRef.current) {
          const durationMs = Math.max(1000, cur.drawingEndsAt - cur.drawingStartedAt)
          const ratio = remMs / durationMs
          if (cur.config.autoHints && secretWordRef.current) {
            if (!hintsTriggeredRef.current.half && ratio <= 0.5) {
              hintsTriggeredRef.current.half = true
              const idx = pickHintIndexToReveal(secretWordRef.current, revealedRef.current)
              if (idx != null) {
                revealedRef.current = [...revealedRef.current, idx]
                const { mask } = buildKeywordMask(secretWordRef.current, revealedRef.current)
                setState((prev) => ({
                  ...prev,
                  wordMask: mask,
                  revealedIndices: revealedRef.current,
                }))
                publish(
                  { t: "hint-update", wordMask: mask, revealedIndices: revealedRef.current },
                  { reliable: true },
                )
              }
            } else if (!hintsTriggeredRef.current.quarter && ratio <= 0.25) {
              hintsTriggeredRef.current.quarter = true
              const idx = pickHintIndexToReveal(secretWordRef.current, revealedRef.current)
              if (idx != null) {
                revealedRef.current = [...revealedRef.current, idx]
                const { mask } = buildKeywordMask(secretWordRef.current, revealedRef.current)
                setState((prev) => ({
                  ...prev,
                  wordMask: mask,
                  revealedIndices: revealedRef.current,
                }))
                publish(
                  { t: "hint-update", wordMask: mask, revealedIndices: revealedRef.current },
                  { reliable: true },
                )
              }
            }
          }
          if (remMs <= 0) {
            finishRound("timeout")
          }
        }
      } else {
        setTimeLeftSec(0)
      }
    }, 250)

    return () => clearInterval(interval)
  }, [state.active, beginRoundWithSecretWord, finishRound, publish])

  // Public actions
  const openLobby = useCallback(() => {
    usedWordsRef.current.clear()
    drawnIdsRef.current.clear()
    choicesRef.current = []
    lastDrawerRef.current = null
    clearDrawGuessChatMessages()
    secretWordRef.current = ""
    setHostPeeked(false)
    const curPlayers = latestRef.current.allPlayers
    const names = {}
    curPlayers.forEach((p) => {
      names[p.id] = p.name
    })
    const prevCfg = stateRef.current.config || initialConfig
    const cfg = {
      ...initialConfig,
      ...prevCfg,
      wordSource:
        prevCfg.wordSource === "vocab" && vocabRef.current.length >= 2
          ? "vocab"
          : "manual",
      wordSetterId:
        prevCfg.wordSetterMode === "pick"
          ? prevCfg.wordSetterId
          : latestRef.current.myId,
    }
    setState({
      ...initialSessionState,
      active: true,
      phase: "lobby_setup",
      hostId: latestRef.current.myId,
      hostIdentity: latestRef.current.myIdentity,
      config: cfg,
      totalRounds: cfg.totalRounds,
      playerNames: names,
    })
    publish({ t: "session-open", config: cfg, playerNames: names }, { reliable: true })
  }, [publish])

  const updateConfig = useCallback(
    (patch) => {
      if (!latestRef.current.isLocalHost) return
      setState((prev) => {
        const nextCfg = {
          ...prev.config,
          ...patch,
          drawDurationSec: clampDrawDuration(
            patch.drawDurationSec ?? prev.config.drawDurationSec,
          ),
          totalRounds: clampTotalRounds(patch.totalRounds ?? prev.config.totalRounds),
        }
        if (!nextCfg.hostParticipates) {
          const myHostId = String(latestRef.current.myId)
          drawnIdsRef.current.delete(myHostId)
          const nonHost = filterParticipatingPlayers(
            latestRef.current.allPlayers,
            myHostId,
            false,
          )
          if (nextCfg.drawerId != null && String(nextCfg.drawerId) === myHostId) {
            nextCfg.drawerId = nonHost[0]?.id ?? null
          }
          if (
            nextCfg.wordSetterMode === "pick" &&
            nextCfg.wordSetterId != null &&
            String(nextCfg.wordSetterId) === myHostId
          ) {
            nextCfg.wordSetterId = nonHost[0]?.id ?? null
          }
        }
        publish({ t: "config-sync", config: nextCfg }, { reliable: true })
        return { ...prev, config: nextCfg, totalRounds: nextCfg.totalRounds }
      })
    },
    [publish],
  )

  const startNextRound = useCallback(
    (overrideConfig = null) => {
      if (!latestRef.current.isLocalHost) return false
      const cur = stateRef.current
      const cfg = overrideConfig ? { ...cur.config, ...overrideConfig } : cur.config
      const allCurPlayers = latestRef.current.allPlayers
      const curPlayers = filterParticipatingPlayers(
        allCurPlayers,
        latestRef.current.myId,
        Boolean(cfg.hostParticipates),
      )
      if (curPlayers.length === 0) return false

      const isVocab = cfg.wordSource === "vocab"
      if (isVocab && vocabRef.current.length === 0) return false

      let setter = null
      let drawer = null
      if (isVocab) {
        // Vocabulary mode: the drawer is the one who picks the word; rotate without repeats.
        drawer = pickNextDrawer(curPlayers, drawnIdsRef.current, lastDrawerRef.current)
        setter = drawer
      } else if (cfg.wordSetterMode === "host") {
        setter = findPlayerById(latestRef.current.myId) || allCurPlayers[0]
      } else if (cfg.wordSetterMode === "pick") {
        setter =
          curPlayers.find((p) => String(p.id) === String(cfg.wordSetterId)) || curPlayers[0]
      } else {
        setter = pickRandomFrom(curPlayers)
      }

      if (!isVocab) {
        if (cfg.drawerMode === "pick") {
          drawer =
            curPlayers.find((p) => String(p.id) === String(cfg.drawerId)) || curPlayers[0]
        } else {
          const setterInPool =
            setter && curPlayers.some((p) => String(p.id) === String(setter.id))
          const exclude =
            curPlayers.length >= 3 && setterInPool ? new Set([String(setter.id)]) : new Set()
          drawer = pickNextDrawer(
            curPlayers,
            drawnIdsRef.current,
            lastDrawerRef.current,
            exclude,
          )
        }
      }
      lastDrawerRef.current = drawer.id

      const nextRoundNumber = cur.roundNumber + 1
      const wordPickEndsAt = isVocab ? Date.now() + VOCAB_PICK_SEC * 1000 : 0
      const choices = isVocab ? pickVocabChoices(vocabRef.current, usedWordsRef.current) : []
      choicesRef.current = choices
      const drawerIsMe = String(drawer.identity) === String(latestRef.current.myIdentity)
      const names = { ...cur.playerNames }
      allCurPlayers.forEach((p) => {
        names[p.id] = p.name
      })

      secretWordRef.current = ""
      setHostPeeked(false)

      const payload = {
        t: "round-word-pick",
        roundNumber: nextRoundNumber,
        totalRounds: clampTotalRounds(cfg.totalRounds),
        wordSetterId: setter.id,
        wordSetterIdentity: setter.identity,
        wordSetterName: setter.name,
        drawerId: drawer.id,
        drawerIdentity: drawer.identity,
        drawerName: drawer.name,
        wordPickEndsAt,
        wordSource: cfg.wordSource,
        playerNames: names,
        roundPlayerIds: curPlayers.map((p) => String(p.id)),
      }
      publish(payload, { reliable: true })
      if (isVocab && !drawerIsMe) {
        publish(
          { t: "word-choices", roundNumber: nextRoundNumber, choices },
          { reliable: true, destinationIdentities: [drawer.identity] },
        )
      }
      setState((prev) => ({
        ...prev,
        active: true,
        phase: "word_selection",
        wordChoices: isVocab && drawerIsMe ? choices : [],
        config: cfg,
        roundNumber: nextRoundNumber,
        totalRounds: payload.totalRounds,
        wordSetterId: setter.id,
        wordSetterIdentity: setter.identity,
        wordSetterName: setter.name,
        drawerId: drawer.id,
        drawerIdentity: drawer.identity,
        drawerName: drawer.name,
        wordPickEndsAt,
        secretWord: "",
        myCorrectWord: "",
        myPointsEarned: 0,
        hasGuessedCorrectly: false,
        correctGuessers: [],
        wordMask: "",
        categoryHint: "",
        canvasItems: [],
        liveStrokes: {},
        draftShape: null,
        playerNames: names,
        roundPlayerIds: payload.roundPlayerIds,
      }))
      return true
    },
    [findPlayerById, publish],
  )

  const submitSecretWord = useCallback(
    (word, categoryHint = "") => {
      const cleanWord = normalizeKeyword(word)
      if (!cleanWord) return false
      const cleanCat = normalizeCategoryHint(categoryHint)
      if (latestRef.current.isLocalHost) {
        return beginRoundWithSecretWord(cleanWord, cleanCat)
      }
      secretWordRef.current = cleanWord
      setState((prev) => ({ ...prev, secretWord: cleanWord, categoryHint: cleanCat }))
      publish(
        { t: "secret-word-commit", secretWord: cleanWord, categoryHint: cleanCat },
        {
          reliable: true,
          destinationIdentities: [
            stateRef.current.hostIdentity,
            stateRef.current.drawerIdentity,
          ],
        },
      )
      return true
    },
    [beginRoundWithSecretWord, publish],
  )

  const submitChatGuess = useCallback(
    async (rawText) => {
      const cur = stateRef.current
      if (cur.phase !== "drawing") return { handled: false }
      const text = String(rawText ?? "").trim()
      if (!text) return { handled: true }

      const amDrawer = String(cur.drawerId) === String(latestRef.current.myId)
      const amSetter = String(cur.wordSetterId) === String(latestRef.current.myId)
      const amNonPlayingHost =
        latestRef.current.isLocalHost && !cur.config?.hostParticipates
      const isLateSpectator =
        !latestRef.current.isLocalHost &&
        Array.isArray(cur.roundPlayerIds) &&
        cur.roundPlayerIds.length > 0 &&
        !cur.roundPlayerIds.some((id) => String(id) === String(latestRef.current.myId))
      if (isLateSpectator) {
        return { handled: false }
      }
      const knownSecret = secretWordRef.current || cur.secretWord || cur.myCorrectWord

      // Anti-spoiler block for Drawer / Setter / non-playing Host / Host who peeked / players who already solved it
      if (
        (amDrawer || amSetter || amNonPlayingHost || cur.hasGuessedCorrectly || hostPeeked) &&
        knownSecret
      ) {
        if (containsSecretKeyword(knownSecret, text)) {
          toast.error(
            latestRef.current.copy.spoilerBlocked ||
              "Không thể gửi từ khóa đáp án vào chat!",
            { id: "dg-spoiler" },
          )
          return { handled: true }
        }
        return { handled: false }
      }

      if (latestRef.current.isLocalHost && secretWordRef.current) {
        evaluateAndRespondGuess(
          {
            id: latestRef.current.myId,
            identity: latestRef.current.myIdentity,
            name: latestRef.current.myName,
          },
          text,
        )
        return { handled: true }
      }

      publish(
        { t: "guess-submit", text },
        { reliable: true, destinationIdentities: [cur.hostIdentity] },
      )
      return { handled: true }
    },
    [evaluateAndRespondGuess, hostPeeked, publish],
  )

  // Register Room Chat interceptor whenever drawing is active
  useEffect(() => {
    setDrawGuessChatController({
      isDrawingActive: state.active && state.phase === "drawing",
      phase: state.phase,
      interceptSend: submitChatGuess,
    })
    return () => {
      setDrawGuessChatController({
        isDrawingActive: false,
        phase: "idle",
        interceptSend: null,
      })
    }
  }, [state.active, state.phase, submitChatGuess])

  // Canvas drawing handlers (Drawer only)
  const isLocalDrawer =
    state.drawerId != null && String(state.drawerId) === String(myId)
  const isLocalSetter =
    state.wordSetterId != null && String(state.wordSetterId) === String(myId)

  const beginStroke = useCallback(
    ({ tool = "pen", color = "#1e293b", width = 6, pt } = {}) => {
      if (!isLocalDrawer || stateRef.current.phase !== "drawing" || !pt) return
      const id = createId("dg-s")
      const rounded = [Number(clamp01(pt[0]).toFixed(4)), Number(clamp01(pt[1]).toFixed(4))]
      strokeRef.current = {
        id,
        tool,
        color,
        width,
        pts: [rounded],
        pending: [],
        lastFlush: 0,
      }
      setState((prev) => ({
        ...prev,
        liveStrokes: {
          ...prev.liveStrokes,
          [id]: { id, kind: "stroke", tool, color, width, pts: [rounded] },
        },
      }))
      publish({ t: "stroke-start", id, tool, color, width, pt: rounded }, { reliable: false })
    },
    [isLocalDrawer, publish],
  )

  const extendStroke = useCallback(
    (pt) => {
      const s = strokeRef.current
      if (!s || !pt) return
      const rounded = [Number(clamp01(pt[0]).toFixed(4)), Number(clamp01(pt[1]).toFixed(4))]
      s.pts.push(rounded)
      s.pending.push(rounded)
      setState((prev) => {
        const live = prev.liveStrokes[s.id]
        if (!live) return prev
        return {
          ...prev,
          liveStrokes: { ...prev.liveStrokes, [s.id]: { ...live, pts: [...live.pts, rounded] } },
        }
      })
      const now = Date.now()
      if (now - s.lastFlush >= STROKE_BATCH_MS) {
        const batch = s.pending
        s.pending = []
        s.lastFlush = now
        publish({ t: "stroke-point", id: s.id, pts: batch }, { reliable: false })
      }
    },
    [publish],
  )

  const endStroke = useCallback(() => {
    const s = strokeRef.current
    if (!s) return
    strokeRef.current = null
    if (s.pending.length > 0) {
      publish({ t: "stroke-point", id: s.id, pts: s.pending }, { reliable: false })
    }
    const pts = prepareDrawGuessStrokePoints(s.pts)
    if (pts.length === 0) return
    const item = { id: s.id, kind: "stroke", tool: s.tool, color: s.color, width: s.width, pts }
    historyRef.current.undoStack.push(item)
    historyRef.current.redoStack = []
    setState((prev) => {
      const nextLive = { ...prev.liveStrokes }
      delete nextLive[item.id]
      return {
        ...prev,
        liveStrokes: nextLive,
        canvasItems: [...prev.canvasItems, item].slice(-MAX_CANVAS_ITEMS),
      }
    })
    publish({ t: "stroke-end", item }, { reliable: true })
  }, [publish])

  const beginShape = useCallback(
    ({ tool = "line", color = "#1e293b", width = 6, pt } = {}) => {
      if (!isLocalDrawer || stateRef.current.phase !== "drawing" || !pt) return
      const draft = {
        id: createId("dg-sh"),
        kind: "shape",
        tool,
        color,
        width,
        x1: Number(clamp01(pt[0]).toFixed(4)),
        y1: Number(clamp01(pt[1]).toFixed(4)),
        x2: Number(clamp01(pt[0]).toFixed(4)),
        y2: Number(clamp01(pt[1]).toFixed(4)),
      }
      shapeRef.current = draft
      setState((prev) => ({ ...prev, draftShape: draft }))
    },
    [isLocalDrawer],
  )

  const extendShape = useCallback((pt) => {
    if (!shapeRef.current || !pt) return
    shapeRef.current.x2 = Number(clamp01(pt[0]).toFixed(4))
    shapeRef.current.y2 = Number(clamp01(pt[1]).toFixed(4))
    setState((prev) => ({ ...prev, draftShape: { ...shapeRef.current } }))
  }, [])

  const endShape = useCallback(() => {
    const sh = shapeRef.current
    shapeRef.current = null
    setState((prev) => ({ ...prev, draftShape: null }))
    if (!sh) return
    if (Math.max(Math.abs(sh.x2 - sh.x1), Math.abs(sh.y2 - sh.y1)) < 0.004) return
    historyRef.current.undoStack.push(sh)
    historyRef.current.redoStack = []
    setState((prev) => ({
      ...prev,
      canvasItems: [...prev.canvasItems, sh].slice(-MAX_CANVAS_ITEMS),
    }))
    publish({ t: "shape-commit", item: sh }, { reliable: true })
  }, [publish])

  const setCanvasBackground = useCallback(
    (bgColor) => {
      if (!isLocalDrawer || stateRef.current.phase !== "drawing") return
      setState((prev) => ({ ...prev, canvasBg: bgColor }))
      publish({ t: "canvas-bg", bgColor }, { reliable: true })
    },
    [isLocalDrawer, publish],
  )

  const eraseAt = useCallback(
    (pt) => {
      if (!isLocalDrawer || !pt) return
      const touched = hitTestAnnotations(stateRef.current.canvasItems, pt, {
        tolerance: 0.025,
      })
      const ids = touched.map((i) => i.id)
      if (ids.length === 0) return
      const idSet = new Set(ids)
      setState((prev) => ({
        ...prev,
        canvasItems: prev.canvasItems.filter((i) => !idSet.has(i.id)),
      }))
      publish({ t: "erase", ids }, { reliable: true })
    },
    [isLocalDrawer, publish],
  )

  const undo = useCallback(() => {
    if (!isLocalDrawer) return
    const item = historyRef.current.undoStack.pop()
    if (!item) return
    historyRef.current.redoStack.push(item)
    setState((prev) => ({
      ...prev,
      canvasItems: prev.canvasItems.filter((i) => i.id !== item.id),
    }))
    publish({ t: "undo", id: item.id }, { reliable: true })
  }, [isLocalDrawer, publish])

  const redo = useCallback(() => {
    if (!isLocalDrawer) return
    const item = historyRef.current.redoStack.pop()
    if (!item) return
    historyRef.current.undoStack.push(item)
    setState((prev) => ({
      ...prev,
      canvasItems: [...prev.canvasItems, item].slice(-MAX_CANVAS_ITEMS),
    }))
    publish({ t: "redo", item }, { reliable: true })
  }, [isLocalDrawer, publish])

  const clearCanvas = useCallback(() => {
    if (!isLocalDrawer) return
    historyRef.current = { undoStack: [], redoStack: [] }
    setState((prev) => ({ ...prev, canvasItems: [], liveStrokes: {} }))
    publish({ t: "clear" }, { reliable: true })
  }, [isLocalDrawer, publish])

  const skipOrEndRound = useCallback(() => {
    if (!latestRef.current.isLocalHost) return
    if (stateRef.current.phase === "word_selection") {
      const offered = choicesRef.current
      if (offered.length > 0) {
        beginRoundWithSecretWord(offered[Math.floor(Math.random() * offered.length)], "", {
          revealSec: 0,
        })
        return
      }
      const fallbackWord = pickRandomSuggestions(latestRef.current.roomLanguage, 1)[0] || "cat"
      beginRoundWithSecretWord(fallbackWord, "")
      return
    }
    finishRound("host_skipped")
  }, [beginRoundWithSecretWord, finishRound])

  const finishGame = useCallback(() => {
    if (!latestRef.current.isLocalHost) return
    const nextScores = stateRef.current.scores
    publish({ t: "game-over", scores: nextScores }, { reliable: true })
    setState((prev) => ({ ...prev, phase: "game_over" }))
  }, [publish])

  const closeSession = useCallback(() => {
    if (latestRef.current.isLocalHost) {
      publish({ t: "session-close" }, { reliable: true })
    }
    clearDrawGuessChatMessages()
    secretWordRef.current = ""
    setHostPeeked(false)
    setState(initialSessionState)
  }, [publish])

  const toggleHostPeek = useCallback(() => {
    if (!latestRef.current.isLocalHost) return
    setHostPeeked((prev) => {
      const next = !prev
      if (next && secretWordRef.current) {
        setState((s) => ({ ...s, secretWord: secretWordRef.current }))
      }
      return next
    })
  }, [])

  const exportArtwork = useCallback((entry = null) => {
    const s = stateRef.current
    const target = entry || {
      roundNumber: s.roundNumber,
      secretWord: s.secretWord || s.myCorrectWord,
      drawerName: s.drawerName,
      winnerName: s.winnerName,
      bgColor: s.canvasBg,
      items: s.canvasItems,
    }
    return exportDrawGuessArtworkPng(target)
  }, [])

  const setVocabWords = useCallback((words) => {
    const list = Array.isArray(words) ? words : []
    vocabRef.current = list
    usedWordsRef.current.clear()
    setVocabWordsState(list)
  }, [])

  const pickVocabWord = useCallback(
    (index) => {
      const cur = stateRef.current
      if (cur.phase !== "word_selection") return false
      if (String(cur.drawerId) !== String(latestRef.current.myId)) return false
      if (latestRef.current.isLocalHost) {
        const choice = choicesRef.current[index]
        if (!choice) return false
        return beginRoundWithSecretWord(choice, "", { revealSec: 0 })
      }
      if (!cur.wordChoices[index]) return false
      setState((prev) => ({ ...prev, wordChoices: [] }))
      publish(
        { t: "word-pick", roundNumber: cur.roundNumber, index },
        { reliable: true, destinationIdentities: [cur.hostIdentity] },
      )
      return true
    },
    [beginRoundWithSecretWord, publish],
  )

  // Vocabulary mode: rounds advance automatically (up to the configured total).
  useEffect(() => {
    if (
      !state.active ||
      state.phase !== "round_result" ||
      state.config.wordSource !== "vocab" ||
      !isLocalHost
    ) {
      return undefined
    }
    const timer = setTimeout(() => {
      const s = stateRef.current
      if (s.phase !== "round_result") return
      if (s.roundNumber >= s.totalRounds) finishGame()
      else startNextRound()
    }, VOCAB_RESULT_AUTO_NEXT_SEC * 1000)
    return () => clearTimeout(timer)
  }, [
    state.active,
    state.phase,
    state.roundNumber,
    state.config.wordSource,
    isLocalHost,
    finishGame,
    startNextRound,
  ])

  const isWaitingNextRound = Boolean(
    state.active &&
      IN_ROUND_PHASES.has(state.phase) &&
      Array.isArray(state.roundPlayerIds) &&
      state.roundPlayerIds.length > 0 &&
      !isLocalHost &&
      !isLocalDrawer &&
      !isLocalSetter &&
      !state.roundPlayerIds.some((id) => String(id) === String(myId)),
  )

  const hostParticipates = Boolean(state.config?.hostParticipates)

  const activeGamePlayerIds = useMemo(() => {
    const ids = new Set()
    const base =
      IN_ROUND_PHASES.has(state.phase) &&
      Array.isArray(state.roundPlayerIds) &&
      state.roundPlayerIds.length > 0
        ? state.roundPlayerIds
        : players.map((p) => String(p.id))
    base.forEach((id) => ids.add(String(id)))
    Object.keys(state.scores ?? {}).forEach((id) => {
      const score = Number(state.scores[id]) || 0
      const isNonPlayingHost =
        effectiveHostId != null &&
        String(id) === String(effectiveHostId) &&
        !hostParticipates
      if (!isNonPlayingHost || score > 0) ids.add(String(id))
    })
    return Array.from(ids)
  }, [
    state.phase,
    state.roundPlayerIds,
    state.scores,
    hostParticipates,
    players,
    effectiveHostId,
  ])

  return {
    ...state,
    vocabWords,
    setVocabWords,
    pickVocabWord,
    timeLeftSec,
    players,
    activeGamePlayerIds,
    myId,
    myIdentity,
    isLocalHost,
    isLocalDrawer,
    isLocalSetter,
    isWaitingNextRound,
    hostPeeked,
    openLobby,
    updateConfig,
    startNextRound,
    submitSecretWord,
    submitChatGuess,
    beginStroke,
    extendStroke,
    endStroke,
    beginShape,
    extendShape,
    endShape,
    setCanvasBackground,
    eraseAt,
    undo,
    redo,
    clearCanvas,
    skipOrEndRound,
    finishGame,
    playAgain: openLobby,
    closeSession,
    toggleHostPeek,
    exportArtwork,
  }
}

export default useDrawGuessGame
