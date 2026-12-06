import { baseApi } from "./baseApi"

// BA-TASK-08 — Daily vocabulary widget.
// "Vocabulary" is the tag already used by interactiveScriptApi's vocabulary
// notebook query, so saving a daily word refreshes that list automatically.
export const dailyVocabApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTodayDailyVocab: builder.query({
      query: ({ language } = {}) => ({
        url: "/daily-vocabulary/today",
        method: "GET",
        params: { language },
      }),
      providesTags: ["DailyVocabulary"],
    }),

    saveDailyVocab: builder.mutation({
      query: ({ dailyVocabularyId }) => ({
        url: "/daily-vocabulary/save",
        method: "POST",
        body: { dailyVocabularyId },
      }),
      invalidatesTags: ["DailyVocabulary", "Vocabulary"],
    }),

    markKnownDailyVocab: builder.mutation({
      query: ({ dailyVocabularyId }) => ({
        url: "/daily-vocabulary/known",
        method: "POST",
        body: { dailyVocabularyId },
      }),
      invalidatesTags: ["DailyVocabulary"],
    }),

    reviewDailyVocab: builder.mutation({
      query: ({ queueItemId, remembered }) => ({
        url: "/daily-vocabulary/review",
        method: "POST",
        body: { queueItemId, remembered },
      }),
      invalidatesTags: ["DailyVocabulary"],
    }),
  }),
})

export const {
  useGetTodayDailyVocabQuery,
  useSaveDailyVocabMutation,
  useMarkKnownDailyVocabMutation,
  useReviewDailyVocabMutation,
} = dailyVocabApi
