import React, { useMemo } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { ReviewSession } from "../components/flashcard"
import { flashcardResultPath, parseReviewParams } from "../utils/flashcardReview"

/**
 * /:lang/ai-tutor/vocabulary-notebook/review?mode=due|early|free&deck=&source=&session=
 *
 * fc02. Lối vào (phần của Thái) dựng link bằng flashcardReviewPath() trong
 * utils/flashcardReview.js:
 *   fc01 "Bắt đầu ôn"   mode=due
 *   fc05 "Ôn tập"       mode=free&deck=<deck_id>
 *   ss11 "Ôn ngay"      mode=early&source=<speaking session_id>
 *   fc06 thông báo      mode=due
 *   fc05 chọn thẻ       mode=free&cards=1,2,3
 *   fc01 "Tiếp tục"     session=<review session_id>
 */
const FlashcardReviewPage = () => {
  const { lang: routeLang } = useParams()
  const lang =
    routeLang ||
    (typeof localStorage !== "undefined" &&
      localStorage.getItem("communityLanguage")) ||
    "zh"
  const { search } = useLocation()
  const navigate = useNavigate()
  const params = useMemo(() => parseReviewParams(search), [search])
  const notebook = `/${lang}/ai-tutor/vocabulary-notebook`

  return (
    <ReviewSession
      mode={params.mode}
      deckId={params.deckId}
      sourceSessionId={params.sourceSessionId}
      resumeSessionId={params.sessionId}
      cardIds={params.cardIds}
      onExit={() => navigate(notebook)}
      onFinished={(sessionId, state) => navigate(flashcardResultPath(lang, sessionId), { replace: true, state })}
    />
  )
}

export default FlashcardReviewPage
