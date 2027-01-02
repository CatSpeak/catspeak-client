import { useState, useMemo, useCallback } from "react"
import { useGame } from "@/features/games/context/GameContext"

export const GAME_SPOTLIGHT_TYPE = "game"
export const PRESENTATION_SPOTLIGHT_TYPE = "presentation"

const GAME_SPOTLIGHT_ITEM = Object.freeze({ type: GAME_SPOTLIGHT_TYPE })
export const PRESENTATION_SPOTLIGHT_ITEM = Object.freeze({
  type: PRESENTATION_SPOTLIGHT_TYPE,
})

const getScreenTrackKey = (trackRef) =>
  trackRef?.publication?.trackSid ?? trackRef?.participant?.identity ?? null

export const useSpotlight = (screenShareTracks, participants, options = {}) => {
  const { layoutMode = "auto", isPresentationActive = false } = options ?? {}
  const isGridMode = layoutMode === "grid"

  const [spotlightState, setSpotlightState] = useState({
    item: null,
    prior: null,
  })
  const [autoSpottedKeys, setAutoSpottedKeys] = useState([])
  const { gameState, gameType } = useGame()
  const isGameActive = gameState !== "idle" && !!gameType

  // Synchronously reconcile screen-share auto-spotlight and departed tracks/participants
  if (!isGameActive && !isPresentationActive) {
    const hasTracks = Boolean(screenShareTracks && screenShareTracks.length > 0)

    if (!hasTracks && autoSpottedKeys.length > 0) {
      setAutoSpottedKeys([])
    }

    const firstTrack = hasTracks ? screenShareTracks[0] : null
    const firstTrackKey = firstTrack ? getScreenTrackKey(firstTrack) : null

    if (
      !isGridMode &&
      firstTrackKey &&
      !autoSpottedKeys.includes(firstTrackKey)
    ) {
      setAutoSpottedKeys((prev) =>
        prev.includes(firstTrackKey) ? prev : [...prev, firstTrackKey],
      )
      setSpotlightState((prev) => ({
        item: { type: "screen", trackRef: firstTrack },
        prior: prev.item?.type !== "screen" ? prev.item : prev.prior,
      }))
    } else if (spotlightState.item?.type === GAME_SPOTLIGHT_TYPE) {
      setSpotlightState({ item: null, prior: null })
    } else if (spotlightState.item?.type === PRESENTATION_SPOTLIGHT_TYPE) {
      setSpotlightState({ item: null, prior: null })
    } else if (spotlightState.item?.type === "screen") {
      const currentKey = getScreenTrackKey(spotlightState.item.trackRef)
      const stillExists = screenShareTracks?.some(
        (t) => getScreenTrackKey(t) === currentKey,
      )
      if (!stillExists) {
        const prior = spotlightState.prior
        const restored =
          prior?.type === "video" &&
          participants?.some(
            (p) => p.identity === prior.participant?.identity,
          )
            ? prior
            : null
        setSpotlightState({ item: restored, prior: null })
      }
    } else if (spotlightState.item?.type === "video") {
      const stillExists = participants?.some(
        (p) => p.identity === spotlightState.item.participant?.identity,
      )
      if (!stillExists) {
        setSpotlightState({ item: null, prior: null })
      }
    }
  }

  const spotlightItem = useMemo(() => {
    if (isGameActive) return GAME_SPOTLIGHT_ITEM
    if (isPresentationActive) return PRESENTATION_SPOTLIGHT_ITEM
    if (spotlightState.item?.type === GAME_SPOTLIGHT_TYPE) return null
    if (spotlightState.item?.type === PRESENTATION_SPOTLIGHT_TYPE) return null
    return spotlightState.item
  }, [isGameActive, isPresentationActive, spotlightState.item])

  const setSpotlightItem = useCallback((next) => {
    setSpotlightState((prev) => ({
      item: typeof next === "function" ? next(prev.item) : next,
      prior: null,
    }))
  }, [])

  const handleTileClick = useCallback(
    (item) => {
      if (!item) return
      // When a game is active, keep the Game pinned as the primary spotlight item
      if (isGameActive) return
      if (isPresentationActive) return

      if (item.type === GAME_SPOTLIGHT_TYPE) {
        setSpotlightState({ item: GAME_SPOTLIGHT_ITEM, prior: null })
        return
      }
      if (
        spotlightItem?.type === item.type &&
        spotlightItem?.type === "screen" &&
        getScreenTrackKey(spotlightItem.trackRef) ===
          getScreenTrackKey(item.trackRef)
      ) {
        setSpotlightState({ item: null, prior: null })
        return
      }
      if (
        spotlightItem?.type === item.type &&
        spotlightItem?.type === "video" &&
        spotlightItem.participant?.identity === item.participant?.identity
      ) {
        setSpotlightState({ item: null, prior: null })
        return
      }
      setSpotlightState({ item, prior: null })
    },
    [isGameActive, isPresentationActive, spotlightItem],
  )

  return {
    spotlightItem,
    setSpotlightItem,
    handleTileClick,
  }
}
