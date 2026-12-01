import mascotCompletionCertificate from "../assets/mascot_completion_certificate.png"
import mascotRewardCoin from "../assets/mascot_reward_coin.png"

export const TEACHER_HIGHLIGHT_TAGS = [
  {
    code: "EASY_TO_UNDERSTAND",
    i18nKey: "easyToUnderstand",
    fallback: "Giảng bài dễ hiểu",
  },
  { code: "ENTHUSIASTIC", i18nKey: "enthusiastic", fallback: "Nhiệt tình" },
  { code: "PATIENT", i18nKey: "patient", fallback: "Kiên nhẫn" },
  { code: "GREAT_MATERIALS", i18nKey: "greatMaterials", fallback: "Tài liệu hay" },
  { code: "GOOD_INTERACTION", i18nKey: "goodInteraction", fallback: "Tương tác tốt" },
]

export const TEACHER_STAR_LABELS = [
  { rating: 1, i18nKey: "veryDissatisfied", fallback: "Rất không hài lòng" },
  { rating: 2, i18nKey: "dissatisfied", fallback: "Không hài lòng" },
  { rating: 3, i18nKey: "neutral", fallback: "Bình thường" },
  { rating: 4, i18nKey: "satisfied", fallback: "Hài lòng" },
  { rating: 5, i18nKey: "verySatisfied", fallback: "Rất hài lòng" },
]

export const getTeacherStarLabel = (rating, labels) => {
  const entry = TEACHER_STAR_LABELS.find((item) => item.rating === rating)
  if (!entry) return ""
  return labels?.[entry.i18nKey] || entry.fallback
}

export const getTeacherTagLabel = (code, tags) => {
  const entry = TEACHER_HIGHLIGHT_TAGS.find((item) => item.code === code)
  if (!entry) return code
  return tags?.[entry.i18nKey] || entry.fallback
}

export const MASCOT_COMPLETION_CERTIFICATE = mascotCompletionCertificate
export const MASCOT_REWARD_COIN = mascotRewardCoin
