import { baseApi } from "@/store/api/baseApi"

const post = (url, body) => ({ url, method: "POST", body })
/** /v1/speaking/* mặc định đi sang ai-api (baseApi); luyện nói của game nằm ở core API (CatSpeakingController). */
const CORE_API = { coreApi: true }

export const catGameApi = baseApi
  .enhanceEndpoints({ addTagTypes: ["CatProfile", "CatPath", "CatReview", "CatTopics", "CatBooks", "CatWrite"] })
  .injectEndpoints({
    endpoints: (builder) => ({

      getTextbooks: builder.query({
        query: ({ lang }) => ({ url: "/v1/textbooks", params: { lang } }),
        providesTags: ["CatBooks"],
      }),

      getTextbookLesson: builder.query({
        query: ({ bookId, lessonNo }) => `/v1/textbooks/${encodeURIComponent(bookId)}/lessons/${lessonNo}`,
        providesTags: ["CatBooks"],
      }),
      
      submitTextbookProgress: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/textbooks/lessons/${lessonId}/progress`, body),
        invalidatesTags: (result) => (result ? ["CatBooks", "CatProfile"] : []),
      }),
      getWriteSets: builder.query({
        query: ({ lang }) => ({ url: "/v1/write/sets", params: { lang } }),
        providesTags: ["CatWrite"],
      }),
      getWriteSet: builder.query({
        query: ({ setId }) => `/v1/write/sets/${encodeURIComponent(setId)}`,
        providesTags: ["CatWrite"],
      }),
      getCharStrokes: builder.query({
        query: ({ char, variant }) => ({
          url: `/v1/write/chars/${encodeURIComponent(char)}/strokes`,
          params: { variant },
        }),
      }),
      completeChar: builder.mutation({
        query: ({ char, ...body }) => post(`/v1/write/chars/${encodeURIComponent(char)}/complete`, body),
        invalidatesTags: (result) => (result ? ["CatWrite", "CatProfile"] : []),
      }),
      getExams: builder.query({
        query: ({ lang }) => ({ url: "/v1/exams", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      startExam: builder.mutation({
        query: ({ examId, setNo, ...body }) =>
          post(`/v1/exams/${encodeURIComponent(examId)}/sets/${setNo}/start`, body),
      }),
      answerExam: builder.mutation({
        query: ({ attemptId, ...body }) => post(`/v1/exams/attempts/${attemptId}/answer`, body),
      }),
      submitExam: builder.mutation({
        query: ({ attemptId, ...body }) => post(`/v1/exams/attempts/${attemptId}/submit`, body),
        invalidatesTags: ["CatProfile"],
      }),
      getSkillDrills: builder.query({
        query: ({ lang }) => ({ url: "/v1/exams/skill-drills", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      getSkillDrill: builder.query({
        query: (drillId) => `/v1/exams/skill-drills/${drillId}`,
      }),
      completeSkillDrill: builder.mutation({
        query: ({ drillId, ...body }) => post(`/v1/exams/skill-drills/${drillId}/complete`, body),
        invalidatesTags: (result) => (result ? ["CatProfile"] : []),
      }),
      getSpeakingScenarios: builder.query({
        query: ({ lang }) => ({ url: "/v1/speaking/scenarios", params: { lang } }),
        extraOptions: CORE_API,
        providesTags: ["CatProfile"],
      }),
      startSpeaking: builder.mutation({
        query: (body) => post("/v1/speaking/sessions/start", body),
        extraOptions: CORE_API,
      }),
      speakingTurn: builder.mutation({
        query: ({ sessionId, ...body }) => post(`/v1/speaking/sessions/${sessionId}/turn`, body),
        extraOptions: CORE_API,
      }),
      finishSpeaking: builder.mutation({
        query: ({ sessionId, ...body }) => post(`/v1/speaking/sessions/${sessionId}/finish`, body),
        extraOptions: CORE_API,
        invalidatesTags: ["CatProfile"],
      }),
      startSolo: builder.mutation({
        query: ({ game, ...body }) => post(`/v1/games/solo/${game}/start`, body),
      }),
      soloAction: builder.mutation({
        query: ({ game, sessionId, action, ...body }) => post(`/v1/games/solo/${game}/${sessionId}/${action}`, body),
        invalidatesTags: (result) => (result?.reward ? ["CatProfile"] : []),
      }),
      getEscapeRooms: builder.query({
        query: ({ lang }) => ({ url: "/v1/games/solo/escape-room/rooms", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      getProgressSummary: builder.query({
        query: ({ lang }) => ({ url: "/v1/games/progress/summary", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      getStreakCalendar: builder.query({
        query: ({ days }) => ({ url: "/v1/games/streak/calendar", params: { days } }),
        providesTags: ["CatProfile"],
      }),
      getPassport: builder.query({
        query: ({ lang }) => ({ url: "/v1/games/passport", params: { lang } }),
        providesTags: ["CatPath"],
      }),
      getAchievements: builder.query({
        query: () => "/v1/games/achievements",
        providesTags: ["CatProfile"],
      }),
      getDailyMissions: builder.query({
        query: () => "/v1/games/missions/daily",
        providesTags: ["CatProfile"],
      }),
      claimDailyMission: builder.mutation({
        query: ({ missionId, ...body }) => post(`/v1/games/missions/daily/${missionId}/claim`, body),
        invalidatesTags: ["CatProfile"],
      }),
      getCatGameBootstrap: builder.query({
        query: () => "/v1/games/bootstrap",
        providesTags: ["CatProfile"],
      }),
      updateCatGamePreferences: builder.mutation({
        query: (body) => ({ url: "/v1/games/profile/preferences", method: "PUT", body }),
        invalidatesTags: ["CatProfile"],
      }),
      getCatXuWallet: builder.query({
        query: () => "/v1/games/catxu/wallet",
        providesTags: ["CatProfile"],
      }),
      getCatXuTransactions: builder.query({
        query: ({ cursor, limit = 20 }) => ({
          url: "/v1/games/catxu/transactions",
          params: cursor ? { cursor, limit } : { limit },
        }),
        providesTags: ["CatProfile"],
      }),
      getCatGameRuntimeConfig: builder.query({
        query: () => "/v1/games/config/runtime",
      }),
      catGameQuickstart: builder.mutation({
        query: (body) => post("/v1/games/onboarding/quickstart", body),
        invalidatesTags: ["CatProfile"],
      }),

      getLearnPath: builder.query({
        query: ({ lang, level }) => ({ url: "/v1/learn/path", params: { lang, level } }),
        providesTags: ["CatPath"],
      }),
      getUnitHandbook: builder.query({
        query: (unitId) => `/v1/learn/units/${unitId}/handbook`,
      }),
      startLesson: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/learn/lessons/${lessonId}/start`, body),
      }),
      answerLesson: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/learn/lessons/${lessonId}/answer`, body),
        // Câu sai vào Review Bank ở server, kể cả khi bỏ bài giữa chừng.
        invalidatesTags: (result) => (result && !result.correct ? ["CatReview"] : []),
      }),
      completeLesson: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/learn/lessons/${lessonId}/complete`, body),
        invalidatesTags: ["CatPath", "CatProfile", "CatTopics"],
      }),
      startJump: builder.mutation({
        query: ({ unitId, ...body }) => post(`/v1/learn/units/${unitId}/jump/start`, body),
      }),
      submitJump: builder.mutation({
        query: ({ unitId, ...body }) => post(`/v1/learn/units/${unitId}/jump/submit`, body),
        invalidatesTags: (result) => (result?.status === "passed" ? ["CatPath", "CatProfile"] : []),
      }),
      startChallenge: builder.mutation({
        query: (body) => post("/v1/learn/challenges/start", body),
      }),
      submitChallenge: builder.mutation({
        query: (body) => post("/v1/learn/challenges/submit", body),
        invalidatesTags: ["CatPath", "CatProfile"],
      }),

      getTopics: builder.query({
        query: ({ lang }) => ({ url: "/v1/learn/topics", params: { lang } }),
        providesTags: ["CatTopics"],
      }),
      getTopicLessons: builder.query({
        query: ({ code, lang }) => ({ url: `/v1/learn/topics/${encodeURIComponent(code)}/lessons`, params: { lang } }),
        providesTags: ["CatTopics"],
      }),

      getReviewBank: builder.query({
        query: ({ lang }) => ({ url: "/v1/learn/review/bank", params: { lang } }),
        providesTags: ["CatReview"],
      }),
      startReviewChallenge: builder.mutation({
        query: (body) => post("/v1/learn/review/challenge/start", body),
      }),
      completeReviewChallenge: builder.mutation({
        query: (body) => post("/v1/learn/review/challenge/complete", body),
        invalidatesTags: ["CatReview", "CatProfile"],
      }),
    }),
    overrideExisting: false,
  })

export const {
  useGetTextbooksQuery,
  useGetTextbookLessonQuery,
  useSubmitTextbookProgressMutation,
  useGetWriteSetsQuery,
  useGetWriteSetQuery,
  useGetCharStrokesQuery,
  useCompleteCharMutation,
  useGetExamsQuery,
  useStartExamMutation,
  useAnswerExamMutation,
  useSubmitExamMutation,
  useGetSkillDrillsQuery,
  useLazyGetSkillDrillQuery,
  useCompleteSkillDrillMutation,
  useGetSpeakingScenariosQuery,
  useStartSpeakingMutation,
  useSpeakingTurnMutation,
  useFinishSpeakingMutation,
  useStartSoloMutation,
  useSoloActionMutation,
  useGetEscapeRoomsQuery,
  useGetProgressSummaryQuery,
  useGetStreakCalendarQuery,
  useGetPassportQuery,
  useGetAchievementsQuery,
  useGetDailyMissionsQuery,
  useClaimDailyMissionMutation,
  useUpdateCatGamePreferencesMutation,
  useGetCatXuWalletQuery,
  useGetCatXuTransactionsQuery,
  useGetCatGameRuntimeConfigQuery,
  useGetTopicsQuery,
  useGetTopicLessonsQuery,
  useGetReviewBankQuery,
  useStartReviewChallengeMutation,
  useCompleteReviewChallengeMutation,
  useGetCatGameBootstrapQuery,
  useCatGameQuickstartMutation,
  useGetLearnPathQuery,
  useGetUnitHandbookQuery,
  useStartLessonMutation,
  useAnswerLessonMutation,
  useCompleteLessonMutation,
  useStartJumpMutation,
  useSubmitJumpMutation,
  useStartChallengeMutation,
  useSubmitChallengeMutation,
} = catGameApi
