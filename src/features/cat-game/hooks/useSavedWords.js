import { useCallback, useMemo, useSyncExternalStore } from "react"
import { useSelector } from "react-redux"
import { selectCurrentUser } from "@/store/slices/authSlice"

/** Báo các chỗ khác trong cùng tab khi danh sách đổi; tab khác nhận qua sự kiện `storage`. */
const CHANGED = "catGame:savedWords"

const subscribe = (onChange) => {
  window.addEventListener(CHANGED, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener("storage", onChange)
  }
}

const readRaw = (key) => {
  try {
    return key ? (globalThis.localStorage?.getItem(key) ?? null) : null
  } catch {
    return null
  }
}

const parse = (raw) => {
  try {
    const value = JSON.parse(raw ?? "[]")
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

/**
 * Từ người học đánh sao trong một giáo trình server (mobile: catgame-learn/utils/savedWords.ts). Lưu trên máy theo
 * tài khoản và bộ sách; server chưa có API cho phần này. Mỗi từ là `{ word, reading, meaningVi }` như `vocab` của bài.
 */
const useSavedWords = (bookId) => {
  const accountId = useSelector(selectCurrentUser)?.accountId
  const key = accountId != null && bookId ? `catGame:savedWords:${accountId}:${bookId}` : null
  const raw = useSyncExternalStore(subscribe, () => readRaw(key))
  const saved = useMemo(() => parse(raw), [raw])

  const isSaved = useCallback((word) => saved.some((w) => w.word === word), [saved])
  const toggle = useCallback(
    ({ word, reading, meaningVi }) => {
      if (!key) return
      const current = parse(readRaw(key))
      const others = current.filter((w) => w.word !== word)
      const next = others.length < current.length ? others : [...current, { word, reading, meaningVi }]
      try {
        globalThis.localStorage?.setItem(key, JSON.stringify(next))
      } catch {
        return
      }
      window.dispatchEvent(new Event(CHANGED))
    },
    [key],
  )

  return { saved, isSaved, toggle }
}

export default useSavedWords
