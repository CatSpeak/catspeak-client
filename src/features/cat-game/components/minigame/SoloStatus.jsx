import React from "react"
import useCatGameText from "../../hooks/useCatGameText"
import useLearnText from "../../hooks/useLearnText"
import { serverErrorKind } from "../../utils/catGameServer"
import ServerErrorCard from "../ServerErrorCard"

/**
 * Trạng thái mở ván minigame ở server (useSoloGame): đang mở, lỗi mở (thử lại), hoặc server không có đủ từ cho
 * ngôn ngữ, cấp này (cho chơi không lưu). Ván đã mở thì không hiện gì.
 */
export const SoloStart = ({ solo, onLocal }) => {
  const t = useCatGameText().minigame.server
  const x = useLearnText()
  if (solo.starting)
    return (
      <p role="status" className="text-center text-sm text-[var(--g-muted)]">
        {x.loading}
      </p>
    )
  if (!solo.startError) return null
  if (!solo.noWords) return <ServerErrorCard error={solo.startError} onRetry={solo.retryStart} />
  return (
    <section role="alert" className="g-card flex flex-col items-start gap-3 p-6">
      <p className="text-sm">{t.noWords}</p>
      <button type="button" className="g-btn" onClick={onLocal}>
        {t.playLocal}
      </button>
    </section>
  )
}

/**
 * Lỗi khi gửi một lượt: mất mạng hoặc lỗi server thì cho gửi lại đúng lượt đó; phiên đã hết hạn hoặc đã xong thì
 * chỉ còn mở ván mới.
 */
export const SoloActError = ({ solo, onNewGame }) => {
  const t = useCatGameText().minigame.server
  const x = useLearnText().exercise
  const err = solo.actError
  if (!err) return null
  return (
    <section role="alert" className="g-card flex w-full flex-col items-start gap-3 p-4">
      <p className="text-sm">
        {err.gone ? t.gone : serverErrorKind(err.error) === "offline" ? x.serverOffline : x.serverFailed}
      </p>
      <button type="button" className="g-btn is-small" onClick={err.gone ? onNewGame : err.retry}>
        {err.gone ? t.newGame : x.retry}
      </button>
    </section>
  )
}
