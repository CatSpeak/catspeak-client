import { useSyncExternalStore } from "react"

/**
 * Lightweight external store bridging CatSketch (`useDrawGuessGame` inside
 * `GameProvider`) with `VideoCallRoom` / `ChatBox` without requiring
 * `GlobalCallContent` to sit underneath `GameProvider`.
 */

const MAX_GAME_CHAT_MESSAGES = 120

let state = {
  isDrawingActive: false,
  phase: "idle",
  interceptSend: null,
  extraMessages: [],
}

const listeners = new Set()

const emit = () => {
  listeners.forEach((fn) => fn())
}

export const setDrawGuessChatController = ({
  isDrawingActive = false,
  phase = "idle",
  interceptSend = null,
} = {}) => {
  if (
    state.isDrawingActive === isDrawingActive &&
    state.phase === phase &&
    state.interceptSend === interceptSend
  ) {
    return
  }
  state = { ...state, isDrawingActive, phase, interceptSend }
  emit()
}

export const pushDrawGuessChatMessage = (entry) => {
  if (!entry || !entry.id) return
  if (state.extraMessages.some((m) => m.id === entry.id)) return
  const next = [...state.extraMessages, entry].slice(-MAX_GAME_CHAT_MESSAGES)
  state = { ...state, extraMessages: next }
  emit()
}

export const clearDrawGuessChatMessages = () => {
  if (state.extraMessages.length === 0) return
  state = { ...state, extraMessages: [] }
  emit()
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => state

export const useDrawGuessChatBridge = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
