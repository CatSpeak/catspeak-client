import { useSyncExternalStore } from "react"

const STORAGE_KEY = "catspeak:chat:drafts:v1"
const CHANGE_EVENT = "catspeak:chat-drafts-changed"
const MAX_DRAFTS = 50

let cachedRaw = null
let cachedMap = {}

function readDraftsMap() {
  if (typeof window === "undefined") return cachedMap
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || ""
    if (raw === cachedRaw) return cachedMap
    cachedRaw = raw
    if (!raw) {
      cachedMap = {}
      return cachedMap
    }
    const parsed = JSON.parse(raw)
    cachedMap = parsed && typeof parsed === "object" ? parsed : {}
    return cachedMap
  } catch {
    cachedMap = {}
    return cachedMap
  }
}

function writeDraftsMap(nextMap) {
  if (typeof window === "undefined") return
  try {
    const entries = Object.entries(nextMap).filter(
      ([, v]) => typeof v === "string" && v.trim().length > 0,
    )
    const trimmed =
      entries.length > MAX_DRAFTS ? entries.slice(-MAX_DRAFTS) : entries
    const cleanMap = Object.fromEntries(trimmed)
    const serialized = JSON.stringify(cleanMap)
    cachedRaw = serialized
    cachedMap = cleanMap
    window.localStorage.setItem(STORAGE_KEY, serialized)
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getConversationDraft(conversationId) {
  if (conversationId == null || conversationId === "") return ""
  const map = readDraftsMap()
  return map[String(conversationId)] || ""
}

export function setConversationDraft(conversationId, text) {
  if (conversationId == null || conversationId === "") return
  const key = String(conversationId)
  const currentMap = readDraftsMap()
  const value = typeof text === "string" ? text : ""

  if (!value.trim()) {
    if (!(key in currentMap)) return
    const next = { ...currentMap }
    delete next[key]
    writeDraftsMap(next)
    return
  }

  if (currentMap[key] === value) return
  writeDraftsMap({ ...currentMap, [key]: value })
}

export function clearConversationDraft(conversationId) {
  setConversationDraft(conversationId, "")
}

function subscribe(callback) {
  if (typeof window === "undefined") return () => {}
  const onStorage = (e) => {
    if (!e.key || e.key === STORAGE_KEY) callback()
  }
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener("storage", onStorage)
  }
}

export function useConversationDraft(conversationId) {
  const key = conversationId != null ? String(conversationId) : ""
  return useSyncExternalStore(
    subscribe,
    () => (key ? readDraftsMap()[key] || "" : ""),
    () => "",
  )
}
