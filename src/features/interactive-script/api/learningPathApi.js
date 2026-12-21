import { baseApi } from "@/store/api/baseApi"

/**
 * Ôn tuần tự 4 bước cho 1 từ (word-atlas/fe-vocabulary-review-modes-guide.md, mục 3).
 *
 * Hai nguồn từ dùng chung cấu trúc request/response, chỉ khác đường dẫn và khoá nhận diện từ:
 *  - "system":   Word Atlas (Galaxy tiếng Anh), /api/v1/system-review/*, khoá `sourceWordKey`
 *  - "notebook": Sổ từ cá nhân, /api/review-sessions/*, khoá `vocabularyId`
 *
 * Lịch ôn (FSRS/Leitner) chỉ cập nhật 1 lần ở `complete`; `check-step` chỉ chấm, không đổi lịch.
 */
export const LEARNING_PATH_SOURCE = { SYSTEM: "system", NOTEBOOK: "notebook" }

const PREFIX = {
  [LEARNING_PATH_SOURCE.SYSTEM]: "/v1/system-review",
  [LEARNING_PATH_SOURCE.NOTEBOOK]: "/review-sessions",
}

/** Body chỉ mang đúng khoá nhận diện của nguồn tương ứng. */
const wordRef = ({ source, wordKey }) =>
  source === LEARNING_PATH_SOURCE.NOTEBOOK ? { vocabularyId: wordKey } : { sourceWordKey: wordKey }

// Galaxy đọc trạng thái học qua tag "VocabularyState"; `complete` đổi lịch ôn nên invalidate để sao cập nhật.
export const learningPathApi = baseApi.enhanceEndpoints({ addTagTypes: ["VocabularyState"] }).injectEndpoints({
  endpoints: (builder) => ({
    /** Tạo learning path 4 bước: { drillSessionId, word, steps[] }. */
    createLearningPath: builder.mutation({
      query: ({ source, wordKey, accent = "us", allowTtsFallback = true }) => ({
        url: `${PREFIX[source]}/word-drill`,
        method: "POST",
        body: { ...wordRef({ source, wordKey }), accent, allowTtsFallback },
      }),
    }),

    /** Chấm tức thời bước copy_word / copy_sentence / dictation (không gọi cho flashcard). */
    checkLearningPathStep: builder.mutation({
      query: ({ source, wordKey, mode, userAnswer, hintUsed = false, audioReplayCount = 0 }) => ({
        url: `${PREFIX[source]}/word-drill/check-step`,
        method: "POST",
        body: { ...wordRef({ source, wordKey }), mode, userAnswer, hintUsed, audioReplayCount },
      }),
    }),

    /** Chốt chuỗi: ghi log từng bước + cập nhật lịch ôn đúng 1 lần. overallRating để BE tự tổng hợp. */
    completeLearningPath: builder.mutation({
      query: ({ source, wordKey, sessionId, clientRequestId, steps }) => ({
        url: `${PREFIX[source]}/word-drill/complete`,
        method: "POST",
        body: {
          ...wordRef({ source, wordKey }),
          sessionId,
          clientRequestId,
          overallRating: null,
          steps,
        },
      }),
      invalidatesTags: ["VocabularyState"],
    }),

    /** AI sinh câu chép khi bước 3 thiếu câu ví dụ hoặc người học muốn đổi câu (20 lần/phút). */
    generateCopySentence: builder.mutation({
      query: ({ source, wordKey, targetLanguage = "vi", forceRegenerate = false }) => ({
        url: `${PREFIX[source]}/copy-sentence/generate`,
        method: "POST",
        body: {
          ...wordRef({ source, wordKey }),
          targetLanguage,
          forceRegenerate,
          ...(source === LEARNING_PATH_SOURCE.NOTEBOOK ? { saveToVocabulary: true } : {}),
        },
      }),
    }),
  }),
  overrideExisting: false,
})

export const {
  useCreateLearningPathMutation,
  useCheckLearningPathStepMutation,
  useCompleteLearningPathMutation,
  useGenerateCopySentenceMutation,
} = learningPathApi
