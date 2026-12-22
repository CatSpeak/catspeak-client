import { baseApi } from "@/store/api/baseApi"

/**
 * Ghi kết quả ôn 1 từ Word Atlas (fe-vocabulary-review-modes-guide.md, mục 4.2).
 * Sổ từ vựng giờ chứa từ đã học trên Ngân hà nên ghi qua system-review, khoá là slug.
 *
 *   POST /api/v1/system-review/review
 *   { sourceWordKey, mode, sessionId?, rating 1..4, isCorrect, hintUsed, userAnswer?,
 *     audioReplayCount, reviewDurationMs, clientRequestId? }
 *
 * Có `userAnswer` ở chế độ gõ thì BE tự chấm lại; `clientRequestId` để gửi lại không ghi 2 lần.
 * Invalidate VocabularyState để Ngân hà và nhãn trạng thái trong Sổ cập nhật.
 */
export const vocabularyReviewApi = baseApi
  .enhanceEndpoints({ addTagTypes: ["VocabularyState"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      submitSystemReview: builder.mutation({
        query: (body) => ({ url: "/v1/system-review/review", method: "POST", body }),
        invalidatesTags: ["VocabularyState"],
      }),
    }),
    overrideExisting: false,
  })

export const { useSubmitSystemReviewMutation } = vocabularyReviewApi
