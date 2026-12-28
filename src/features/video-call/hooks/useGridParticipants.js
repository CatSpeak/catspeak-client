import { useState, useEffect, useRef, useMemo } from "react"
import {
  MOBILE_PORTRAIT_MAX_TILES,
  MOBILE_PORTRAIT_BREAKPOINT_PX,
  DESKTOP_SIDEBAR_BREAKPOINT_PX,
  AUTO_SPEAKER_DWELL_MS,
  clampMaxTiles,
} from "@/features/video-call/utils/layoutConfig"

const parseMetadata = (metadata) => {
  if (!metadata) return {}
  try {
    return JSON.parse(metadata)
  } catch {
    return {}
  }
}

const getVideoIdentity = (item) =>
  item?.data?.identity ?? item?.data?.participant?.identity ?? null

const isPausedParticipant = (item, pausedCameraIds) => {
  if (item?.type !== "video" || !pausedCameraIds) return false
  const id = getVideoIdentity(item)
  if (!id) return false
  if (pausedCameraIds instanceof Set) return pausedCameraIds.has(id)
  if (Array.isArray(pausedCameraIds)) return pausedCameraIds.includes(id)
  return false
}

const isCameraOffParticipant = (item) =>
  item?.type === "video" && item.data?.isCameraEnabled === false

const EMPTY_ORDER_STATE = {
  orderedKeys: [],
  prevSpeaking: new Map(),
  prevHandRaised: new Map(),
  dwellingKey: null,
}

const computeNextOrderState = (
  prevState,
  allItems,
  itemsByKeyMap,
  maxCapacity,
  pinnedParticipantId,
  pausedCameraIds,
  dwellMs,
) => {
  const currentKeys = allItems.map((item) => String(item.key))
  const currentKeySet = new Set(currentKeys)

  const updatedOrder = prevState.orderedKeys.filter((k) =>
    currentKeySet.has(k),
  )

  currentKeys.forEach((key) => {
    if (!updatedOrder.includes(key)) {
      const item = itemsByKeyMap.get(key)
      if (item?.type === "screen") {
        updatedOrder.unshift(key)
      } else {
        updatedOrder.push(key)
      }
    }
  })

  let nextDwellingKey =
    dwellMs > 0 &&
    prevState.dwellingKey !== null &&
    currentKeySet.has(prevState.dwellingKey)
      ? prevState.dwellingKey
      : null

  let promotedKey = null
  const nextSpeaking = new Map()
  const nextHandRaised = new Map()

  allItems.forEach((item) => {
    if (!item?.key) return
    const key = String(item.key)

    const isSpeaking = item.type === "video" && item.data?.isSpeaking === true
    const wasSpeaking = prevState.prevSpeaking.get(key) === true
    nextSpeaking.set(key, isSpeaking)

    const meta =
      item.type === "video" ? parseMetadata(item.data?.metadata) : {}
    const isHandRaised = meta.handRaised === true
    const wasHandRaised = prevState.prevHandRaised.get(key) === true
    nextHandRaised.set(key, isHandRaised)

    const handJustRaised = isHandRaised && !wasHandRaised
    const speechJustStarted = isSpeaking && !wasSpeaking

    if (handJustRaised || speechJustStarted) {
      const currentIndex = updatedOrder.indexOf(key)
      const shouldPromote = handJustRaised || currentIndex >= maxCapacity - 1
      const isDwellActive = nextDwellingKey !== null

      if (shouldPromote && currentIndex !== -1 && !isDwellActive) {
        updatedOrder.splice(currentIndex, 1)
        updatedOrder.unshift(key)
        if (dwellMs > 0) {
          nextDwellingKey = key
          promotedKey = key
        }
      }
    }
  })

  const normalizedPinnedId =
    pinnedParticipantId != null ? String(pinnedParticipantId) : null

  const getTier = (key) => {
    const item = itemsByKeyMap.get(key)
    if (!item) return 3
    const videoId = getVideoIdentity(item)
    if (
      item.type === "video" &&
      normalizedPinnedId !== null &&
      videoId != null &&
      String(videoId) === normalizedPinnedId
    ) {
      return 0
    }
    if (item.type === "screen" || item.type === "game") {
      return 1
    }
    if (
      isPausedParticipant(item, pausedCameraIds) ||
      isCameraOffParticipant(item)
    ) {
      return 3
    }
    return 2
  }

  updatedOrder.sort((a, b) => getTier(a) - getTier(b))

  return {
    state: {
      orderedKeys: updatedOrder,
      prevSpeaking: nextSpeaking,
      prevHandRaised: nextHandRaised,
      dwellingKey: nextDwellingKey,
    },
    promotedKey,
  }
}

/**
 * Custom hook to manage responsive video grid capacity and smart active speaker reordering.
 *
 * Requirements:
 * 1. Fixed grid capacities:
 *    - Mobile (<640px): 4 tiles max (2x2)
 *    - Tablet (640px-1279px): 9 tiles max (3x3)
 *    - Desktop (>=1280px): 16 tiles max (or user maxTiles setting)
 * 2. Smart speaker reordering:
 *    - User speaks while INSIDE overflow tile (index >= maxCapacity - 1):
 *      Move user to front, guarded by autoSpeakerDwellMs cooldown.
 *    - User speaks while ALREADY VISIBLE in grid (index < maxCapacity - 1):
 *      Keep user in current spot (do not move) to avoid UI jitter.
 *    - Pinned participant always bypasses dwell and sorts to Slot 0.
 *
 * @param {Array} allItems - Combined array of { type: 'screen'|'video', key: string, data: Participant|TrackRef }
 * @param {number} [customMaxTiles] - Optional user override for desktop capacity
 * @param {Object} [options] - Pin, paused camera, and dwell options
 * @returns {{
 *   visibleItems: Array,
 *   overflowItems: Array,
 *   overflowCount: number,
 *   maxCapacity: number
 * }}
 */
export const useGridParticipants = (
  allItems = [],
  customMaxTiles,
  options = {},
) => {
  const {
    pinnedParticipantId = null,
    pausedCameraIds = null,
    autoSpeakerDwellMs = AUTO_SPEAKER_DWELL_MS,
    allowCustomSmallCap = false,
  } = options ?? {}

  // 1. Detect viewport width and calculate max capacity
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1200,
  )

  useEffect(() => {
    if (typeof window === "undefined") return undefined
    const handleResize = () => setWindowWidth(window.innerWidth)
    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  const maxCapacity = useMemo(() => {
    if (windowWidth < MOBILE_PORTRAIT_BREAKPOINT_PX) {
      if (
        allowCustomSmallCap &&
        typeof customMaxTiles === "number" &&
        Number.isFinite(customMaxTiles) &&
        customMaxTiles > 0
      ) {
        return Math.min(Math.round(customMaxTiles), MOBILE_PORTRAIT_MAX_TILES)
      }
      return MOBILE_PORTRAIT_MAX_TILES
    }

    const screenLimit =
      windowWidth < DESKTOP_SIDEBAR_BREAKPOINT_PX ? 9 : 16

    if (customMaxTiles != null) {
      if (
        allowCustomSmallCap &&
        typeof customMaxTiles === "number" &&
        Number.isFinite(customMaxTiles) &&
        customMaxTiles > 0
      ) {
        return Math.min(Math.round(customMaxTiles), screenLimit)
      }
      return Math.min(clampMaxTiles(customMaxTiles), screenLimit)
    }

    return screenLimit
  }, [windowWidth, customMaxTiles, allowCustomSmallCap])

  const dwellMs =
    typeof autoSpeakerDwellMs === "number" &&
    Number.isFinite(autoSpeakerDwellMs) &&
    autoSpeakerDwellMs > 0
      ? autoSpeakerDwellMs
      : 0

  // Create a map for quick item lookup by key
  const itemsByKeyMap = useMemo(() => {
    const map = new Map()
    allItems.forEach((item) => {
      if (item?.key) {
        map.set(String(item.key), item)
      }
    })
    return map
  }, [allItems])

  const [orderState, setOrderState] = useState(() =>
    computeNextOrderState(
      EMPTY_ORDER_STATE,
      allItems,
      itemsByKeyMap,
      maxCapacity,
      pinnedParticipantId,
      pausedCameraIds,
      dwellMs,
    ).state,
  )

  const [prevInputs, setPrevInputs] = useState({
    allItems,
    maxCapacity,
    pinnedParticipantId,
    pausedCameraIds,
    dwellMs,
  })
  const [pendingPromotedKey, setPendingPromotedKey] = useState(null)

  if (
    prevInputs.allItems !== allItems ||
    prevInputs.maxCapacity !== maxCapacity ||
    prevInputs.pinnedParticipantId !== pinnedParticipantId ||
    prevInputs.pausedCameraIds !== pausedCameraIds ||
    prevInputs.dwellMs !== dwellMs
  ) {
    setPrevInputs({
      allItems,
      maxCapacity,
      pinnedParticipantId,
      pausedCameraIds,
      dwellMs,
    })
    const next = computeNextOrderState(
      orderState,
      allItems,
      itemsByKeyMap,
      maxCapacity,
      pinnedParticipantId,
      pausedCameraIds,
      dwellMs,
    )
    setOrderState(next.state)
    if (next.promotedKey) {
      setPendingPromotedKey(next.promotedKey)
    }
  }

  // Release dwell lock after dwellMs
  const dwellTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (dwellTimerRef.current !== null) {
        clearTimeout(dwellTimerRef.current)
        dwellTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!pendingPromotedKey) return undefined
    if (dwellMs <= 0) {
      if (dwellTimerRef.current !== null) {
        clearTimeout(dwellTimerRef.current)
        dwellTimerRef.current = null
      }
      const resetTimer = setTimeout(() => {
        setPendingPromotedKey(null)
      }, 0)
      return () => clearTimeout(resetTimer)
    }

    const key = pendingPromotedKey

    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current)
    }
    dwellTimerRef.current = setTimeout(() => {
      dwellTimerRef.current = null
      setPendingPromotedKey(null)
      setOrderState((prev) =>
        prev.dwellingKey === key ? { ...prev, dwellingKey: null } : prev,
      )
    }, dwellMs)

    return undefined
  }, [pendingPromotedKey, dwellMs])

  const orderedItems = useMemo(() => {
    const result = []
    orderState.orderedKeys.forEach((key) => {
      const item = itemsByKeyMap.get(key)
      if (item) {
        result.push(item)
      }
    })
    return result
  }, [orderState.orderedKeys, itemsByKeyMap])

  // 5. Split into visible and overflow lists
  if (orderedItems.length <= maxCapacity) {
    return {
      visibleItems: orderedItems,
      overflowItems: [],
      overflowCount: 0,
      maxCapacity,
    }
  }

  // When total > maxCapacity: display (maxCapacity - 1) visible tiles + 1 OverflowTile
  const visibleCount = maxCapacity - 1
  const visibleItems = orderedItems.slice(0, visibleCount)
  const overflowItems = orderedItems.slice(visibleCount)
  const overflowCount = overflowItems.length

  return {
    visibleItems,
    overflowItems,
    overflowCount,
    maxCapacity,
  }
}
