import React from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { ReviewResult } from "../components/flashcard"
import { flashcardReviewPath } from "../utils/flashcardReview"

/**
 * /:lang/ai-tutor/vocabulary-notebook/review/:sessionId/result
 *
 * fc03. Mở lại link (tải lại trang) vẫn xem được: /finish idempotent.
 */
const FlashcardResultPage = () => {
  const { lang: routeLang, sessionId } = useParams()
  const lang =
    routeLang ||
    (typeof localStorage !== "undefined" &&
      localStorage.getItem("communityLanguage")) ||
    "zh"
  const { state } = useLocation()
  const navigate = useNavigate()

  return (
    <ReviewResult
      sessionId={sessionId}
      localResults={state?.localResults || []}
      totalCards={state?.totalCards || 0}
      onContinue={() => navigate(flashcardReviewPath(lang, { mode: "due" }), { replace: true })}
      onHome={() => navigate(`/${lang}/ai-tutor/vocabulary-notebook`)}
    />
  )
}

export default FlashcardResultPage
