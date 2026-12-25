import React, { useEffect, useRef, useState } from "react"
import { useUpdateCatGamePreferencesMutation } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import useCatGameText from "../hooks/useCatGameText"
import { browserOffsetMinutes, prefsPatch, serverErrorKind } from "../utils/catGameServer"

/** Chờ người học ngừng thao tác (gõ tên, bấm liên tiếp) rồi mới gửi. */
const DELAY_MS = 400

/**
 * Lưu cài đặt lên server (đợt 4b): so state game với hồ sơ trong bootstrap, phần nào khác thì gửi
 * PUT /v1/games/profile/preferences. Gửi xong, bootstrap được lấy lại và `hydrate` đưa state về đúng số của server.
 * Vì so theo state nên mọi chỗ đổi cài đặt (trang Cài đặt, nút âm thanh trên HUD, banner lễ hội) đều được lưu.
 * Giọng đọc và gợi ý chưa gửi: server lưu được `voiceSettings` nhưng bootstrap không trả lại.
 * Lỗi thì giữ thay đổi ở state, hiện thông báo và cho thử lại.
 */
const CatGamePrefsSync = ({ lang, profile }) => {
  const t = useCatGameText().server
  const state = useCatGameState()
  const [save] = useUpdateCatGamePreferencesMutation()
  const [error, setError] = useState(null)
  const [retry, setRetry] = useState(0)
  const sending = useRef("")
  const patch = prefsPatch(state, profile, lang, browserOffsetMinutes())
  const body = JSON.stringify(patch)

  useEffect(() => {
    if (body === "{}" || body === sending.current) return undefined
    const timer = setTimeout(() => {
      sending.current = body
      save(JSON.parse(body))
        .unwrap()
        .then(() => setError(null))
        .catch((e) => setError(serverErrorKind(e)))
        .finally(() => {
          sending.current = ""
        })
    }, DELAY_MS)
    return () => clearTimeout(timer)
  }, [body, retry, save])

  // Bootstrap lấy lại có thể đã đưa state về số của server: không còn gì chờ lưu thì thôi báo lỗi.
  if (!error || body === "{}") return null
  return (
    <div
      role="alert"
      className="g-card fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md items-center gap-3 p-3 lg:bottom-6"
    >
      <p className="min-w-0 flex-1 text-sm">{error === "offline" ? t.prefsOffline : t.prefsFailed}</p>
      <button
        type="button"
        className="g-btn is-small"
        onClick={() => {
          setError(null)
          setRetry((n) => n + 1)
        }}
      >
        {t.retry}
      </button>
    </div>
  )
}

export default CatGamePrefsSync
