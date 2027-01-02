import { baseApi } from "@/store/api/baseApi"

const post = (url, body) => ({ url, method: "POST", body })
/** /v1/speaking/* mặc định đi sang ai-api (baseApi); luyện nói của game nằm ở core API (CatSpeakingController). */
const CORE_API = { coreApi: true }
/** Core API có chờ AI (chấm lượt nói tới 30 giây, chép giọng nói qua gateway): dùng mức chờ 45 giây của AI thay vì 15 giây. */
const CORE_AI = { coreApi: true, aiTimeout: true }

export const catGameApi = baseApi
  .enhanceEndpoints({ addTagTypes: ["CatProfile", "CatPath", "CatReview", "CatTopics", "CatBooks", "CatWrite"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      // GET: danh sách giáo trình của ngôn ngữ đang học kèm số sao từng bài (trang Giáo trình).
      getTextbooks: builder.query({
        query: ({ lang }) => ({ url: "/v1/textbooks", params: { lang } }),
        providesTags: ["CatBooks"],
      }),

      // GET: nội dung một bài trong giáo trình (từ, câu, bài tập) theo mã sách và số bài.
      getTextbookLesson: builder.query({
        query: ({ bookId, lessonNo }) => `/v1/textbooks/${encodeURIComponent(bookId)}/lessons/${lessonNo}`,
        providesTags: ["CatBooks"],
      }),

      // POST: nộp kết quả một phần của bài giáo trình; server cộng sao, XP, cá.
      submitTextbookProgress: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/textbooks/lessons/${lessonId}/progress`, body),
        invalidatesTags: (result) => (result ? ["CatBooks", "CatProfile"] : []),
      }),
      // GET: danh sách bộ chữ luyện viết (Hán tự, kana) của ngôn ngữ, kèm tiến độ.
      getWriteSets: builder.query({
        query: ({ lang }) => ({ url: "/v1/write/sets", params: { lang } }),
        providesTags: ["CatWrite"],
      }),
      // GET: chi tiết một bộ chữ: các chữ trong bộ và chữ nào đã thuộc.
      getWriteSet: builder.query({
        query: ({ setId }) => `/v1/write/sets/${encodeURIComponent(setId)}`,
        providesTags: ["CatWrite"],
      }),
      // GET: dữ liệu nét của một chữ (thứ tự, đường nét) theo dạng chữ `variant`, để vẽ mẫu và chấm nét.
      getCharStrokes: builder.query({
        query: ({ char, variant }) => ({
          url: `/v1/write/chars/${encodeURIComponent(char)}/strokes`,
          params: { variant },
        }),
      }),
      // POST: báo đã viết xong một chữ (số nét sai ở bước viết nhớ); server ghi thuộc chữ và trả thưởng.
      completeChar: builder.mutation({
        query: ({ char, ...body }) => post(`/v1/write/chars/${encodeURIComponent(char)}/complete`, body),
        invalidatesTags: (result) => (result ? ["CatWrite", "CatProfile"] : []),
      }),
      // GET: danh sách đề luyện thi của ngôn ngữ kèm điểm tốt nhất (tab Luyện đề).
      getExams: builder.query({
        query: ({ lang }) => ({ url: "/v1/exams", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      // POST: mở một lượt làm bài cho một bộ đề (`setNo`), trả `attemptId` và câu hỏi.
      startExam: builder.mutation({
        query: ({ examId, setNo, ...body }) =>
          post(`/v1/exams/${encodeURIComponent(examId)}/sets/${setNo}/start`, body),
      }),
      // POST: lưu câu trả lời của một câu trong lượt làm bài đang mở.
      answerExam: builder.mutation({
        query: ({ attemptId, ...body }) => post(`/v1/exams/attempts/${attemptId}/answer`, body),
      }),
      // POST: nộp bài; server chấm, trả điểm thô và điểm quy đổi.
      submitExam: builder.mutation({
        query: ({ attemptId, ...body }) => post(`/v1/exams/attempts/${attemptId}/submit`, body),
        invalidatesTags: ["CatProfile"],
      }),
      // GET: danh sách bài luyện kỹ năng (nghe, đọc…) của ngôn ngữ kèm số sao (tab Luyện).
      getSkillDrills: builder.query({
        query: ({ lang }) => ({ url: "/v1/exams/skill-drills", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      // GET: câu hỏi của một bài luyện kỹ năng.
      getSkillDrill: builder.query({
        query: (drillId) => `/v1/exams/skill-drills/${drillId}`,
      }),
      // POST: nộp toàn bộ câu trả lời bài luyện kỹ năng; server chấm, trả đáp án đúng, sao, XP, cá.
      completeSkillDrill: builder.mutation({
        query: ({ drillId, ...body }) => post(`/v1/exams/skill-drills/${drillId}/complete`, body),
        invalidatesTags: (result) => (result ? ["CatProfile"] : []),
      }),
      // GET: danh sách kịch bản hội thoại luyện nói của ngôn ngữ kèm điểm tốt nhất.
      getSpeakingScenarios: builder.query({
        query: ({ lang }) => ({ url: "/v1/speaking/scenarios", params: { lang } }),
        extraOptions: CORE_API,
        providesTags: ["CatProfile"],
      }),
      // POST: gửi một đoạn ghi âm (m4a, wav, webm, tối đa 2 MB) để server chép thành chữ; trả `text`, `confidence`.
      transcribeSpeech: builder.mutation({
        query: ({ file, name, lang }) => {
          const form = new FormData()
          form.append("file", file, name)
          form.append("lang", lang)
          return { url: "/v1/speaking/transcribe", method: "POST", body: form }
        },
        extraOptions: CORE_AI,
      }),
      // POST: mở phiên hội thoại theo một kịch bản, trả `sessionId` và lượt đầu tiên.
      startSpeaking: builder.mutation({
        query: (body) => post("/v1/speaking/sessions/start", body),
        extraOptions: CORE_API,
      }),
      // POST: gửi câu người học nói ở một lượt (hoặc bỏ qua); server chấm điểm lượt và trả lượt tiếp theo.
      speakingTurn: builder.mutation({
        query: ({ sessionId, ...body }) => post(`/v1/speaking/sessions/${sessionId}/turn`, body),
        extraOptions: CORE_AI,
      }),
      // POST: kết thúc phiên hội thoại; trả điểm trung bình và thưởng.
      finishSpeaking: builder.mutation({
        query: ({ sessionId, ...body }) => post(`/v1/speaking/sessions/${sessionId}/finish`, body),
        extraOptions: CORE_AI,
        invalidatesTags: ["CatProfile"],
      }),
      // POST: mở một ván minigame chơi một mình (`game`: wordle, spelling-bee, word-chain, escape-room…).
      startSolo: builder.mutation({
        query: ({ game, ...body }) => post(`/v1/games/solo/${game}/start`, body),
      }),
      // POST: một lượt trong ván minigame đang mở (`action`: guess, hint, submit, move, solve-object, unlock…).
      soloAction: builder.mutation({
        query: ({ game, sessionId, action, ...body }) => post(`/v1/games/solo/${game}/${sessionId}/${action}`, body),
        invalidatesTags: (result) => (result?.reward ? ["CatProfile"] : []),
      }),
      // POST: bỏ dở ván minigame đang mở (rời trang hoặc mở ván mới khi chưa xong); server đóng phiên, không thưởng.
      abandonSolo: builder.mutation({
        query: (sessionId) => post(`/v1/games/solo/sessions/${sessionId}/abandon`, {}),
      }),
      // GET: danh sách phòng của minigame thoát phòng theo ngôn ngữ, kèm số sao đã đạt.
      getEscapeRooms: builder.query({
        query: ({ lang }) => ({ url: "/v1/games/solo/escape-room/rooms", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      // GET: tổng quan tiến độ của ngôn ngữ (XP, bài đã học, % từng cấp) cho trang Tiến độ.
      getProgressSummary: builder.query({
        query: ({ lang }) => ({ url: "/v1/games/progress/summary", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      // GET: lịch streak `days` ngày gần nhất (ngày nào có học, ngày dùng băng giữ streak).
      getStreakCalendar: builder.query({
        query: ({ days }) => ({ url: "/v1/games/streak/calendar", params: { days } }),
        providesTags: ["CatProfile"],
      }),
      // GET: hộ chiếu ngôn ngữ: cấp đã mở và tiến độ từng cấp của ngôn ngữ.
      getPassport: builder.query({
        query: ({ lang }) => ({ url: "/v1/games/passport", params: { lang } }),
        providesTags: ["CatPath"],
      }),
      // GET: danh sách thành tích, cái nào đã đạt và tiến độ cái chưa đạt.
      getAchievements: builder.query({
        query: () => "/v1/games/achievements",
        providesTags: ["CatProfile"],
      }),
      // GET: nhiệm vụ trong ngày và tiến độ từng nhiệm vụ.
      getDailyMissions: builder.query({
        query: () => "/v1/games/missions/daily",
        providesTags: ["CatProfile"],
      }),
      // POST: nhận thưởng của một nhiệm vụ ngày đã hoàn thành.
      claimDailyMission: builder.mutation({
        query: ({ missionId, ...body }) => post(`/v1/games/missions/daily/${missionId}/claim`, body),
        invalidatesTags: ["CatProfile"],
      }),
      // GET: dữ liệu mở game: hồ sơ (XP, cá, tim, streak, cài đặt), số dư CatXu, sự kiện, bài tiếp theo, số mục cần ôn. Gọi một lần khi vào game.
      getCatGameBootstrap: builder.query({
        query: () => "/v1/games/bootstrap",
        providesTags: ["CatProfile"],
      }),
      // PUT: lưu cài đặt game của người học (ngôn ngữ, mục tiêu ngày, âm thanh, giọng đọc…).
      updateCatGamePreferences: builder.mutation({
        query: (body) => ({ url: "/v1/games/profile/preferences", method: "PUT", body }),
        invalidatesTags: ["CatProfile"],
      }),
      // GET: ví CatXu: số dư, tổng đã kiếm và CatXu kiếm được 7 ngày qua (trang Ví).
      getCatXuWallet: builder.query({
        query: () => "/v1/games/catxu/wallet",
        providesTags: ["CatProfile"],
      }),
      // GET: lịch sử giao dịch CatXu, phân trang bằng `cursor`.
      getCatXuTransactions: builder.query({
        query: ({ cursor, limit = 20 }) => ({
          url: "/v1/games/catxu/transactions",
          params: cursor ? { cursor, limit } : { limit },
        }),
        providesTags: ["CatProfile"],
      }),
      // GET: cấu hình game từ server (tỉ lệ XP → CatXu, giới hạn chống cày, thưởng theo bài…).
      getCatGameRuntimeConfig: builder.query({
        query: () => "/v1/games/config/runtime",
      }),
      // POST: mở bài kiểm tra trình độ (tối đa 10 câu từ A1 tới C1), trả `attemptId` và câu hỏi chưa kèm đáp án.
      startPlacement: builder.mutation({
        query: (body) => post("/v1/games/onboarding/placement/start", body),
      }),
      // POST: nộp bài kiểm tra trình độ; trả cấp đề xuất, tỉ lệ đúng theo kỹ năng. `apply` thì đặt Lộ trình theo cấp đó.
      submitPlacement: builder.mutation({
        query: (body) => post("/v1/games/onboarding/placement/submit", body),
        invalidatesTags: (result) => (result?.applied ? ["CatProfile", "CatPath"] : []),
      }),
      // PUT: lưu trạng thái hướng dẫn lần đầu (đã xong, bước cuối đã xem, có bỏ qua không).
      updateCatGameTour: builder.mutation({
        query: (body) => ({ url: "/v1/games/onboarding/tour", method: "PUT", body }),
        invalidatesTags: ["CatProfile"],
      }),
      // POST: gửi sự kiện thống kê hành vi (tối đa 50 sự kiện một lần: tên, thời điểm, thuộc tính).
      postCatGameEvents: builder.mutation({
        query: (body) => post("/v1/games/analytics/events", body),
      }),
      // POST: tạo hồ sơ game cho tài khoản chưa qua onboarding, với ngôn ngữ đang mở.
      catGameQuickstart: builder.mutation({
        query: (body) => post("/v1/games/onboarding/quickstart", body),
        invalidatesTags: ["CatProfile"],
      }),

      // GET: các mục học server mở cho ngôn ngữ (giáo trình, chủ đề, nói với AI, luyện đề, viết chữ), Lộ trình không nằm trong danh sách.
      getLearnModes: builder.query({
        query: ({ lang }) => ({ url: "/v1/learn/modes", params: { lang } }),
      }),
      // GET: Lộ trình học của một cấp: các unit, bài trong unit và trạng thái khóa/mở/đã xong.
      getLearnPath: builder.query({
        query: ({ lang, level }) => ({ url: "/v1/learn/path", params: { lang, level } }),
        providesTags: ["CatPath"],
      }),
      // GET: sổ tay ngữ pháp, từ vựng của một unit.
      getUnitHandbook: builder.query({
        query: (unitId) => `/v1/learn/units/${unitId}/handbook`,
      }),
      // POST: mở một lượt học bài trên Lộ trình, trả câu hỏi của bài.
      startLesson: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/learn/lessons/${lessonId}/start`, body),
      }),
      // POST: gửi câu trả lời một câu trong bài; server chấm ngay, câu sai vào Review Bank.
      answerLesson: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/learn/lessons/${lessonId}/answer`, body),
        // Câu sai vào Review Bank ở server, kể cả khi bỏ bài giữa chừng.
        invalidatesTags: (result) => (result && !result.correct ? ["CatReview"] : []),
      }),
      // POST: hoàn thành bài; server tính sao, XP, cá và mở bài tiếp theo.
      completeLesson: builder.mutation({
        query: ({ lessonId, ...body }) => post(`/v1/learn/lessons/${lessonId}/complete`, body),
        invalidatesTags: ["CatPath", "CatProfile", "CatTopics"],
      }),
      // POST: mở bài kiểm tra nhảy tới unit đích (bỏ qua các unit trước).
      startJump: builder.mutation({
        query: ({ unitId, ...body }) => post(`/v1/learn/units/${unitId}/jump/start`, body),
      }),
      // POST: nộp bài nhảy unit; đạt thì server mở khóa tới unit đích.
      submitJump: builder.mutation({
        query: ({ unitId, ...body }) => post(`/v1/learn/units/${unitId}/jump/submit`, body),
        invalidatesTags: (result) => (result?.status === "passed" ? ["CatPath", "CatProfile"] : []),
      }),
      // POST: mở Thử thách của cấp (đề tổng hợp từ các bài đã học).
      startChallenge: builder.mutation({
        query: (body) => post("/v1/learn/challenges/start", body),
      }),

      // POST: nộp Thử thách; trả kết quả và thưởng.
      submitChallenge: builder.mutation({
        query: (body) => post("/v1/learn/challenges/submit", body),
        invalidatesTags: ["CatPath", "CatProfile"],
      }),

      // GET: danh sách chủ đề học theo ngôn ngữ kèm tiến độ từng chủ đề.
      getTopics: builder.query({
        query: ({ lang }) => ({ url: "/v1/learn/topics", params: { lang } }),
        providesTags: ["CatTopics"],
      }),

      // GET: các bài trong một chủ đề và trạng thái từng bài.
      getTopicLessons: builder.query({
        query: ({ code, lang }) => ({ url: `/v1/learn/topics/${encodeURIComponent(code)}/lessons`, params: { lang } }),
        providesTags: ["CatTopics"],
      }),

      // GET: Review Bank: các mục đã trả lời sai cần ôn, số lần đúng liên tiếp của từng mục.
      getReviewBank: builder.query({
        query: ({ lang }) => ({ url: "/v1/learn/review/bank", params: { lang } }),
        providesTags: ["CatReview"],
      }),

      // POST: mở Review Challenge với tối đa 5 mục sai nhiều nhất.
      startReviewChallenge: builder.mutation({
        query: (body) => post("/v1/learn/review/challenge/start", body),
      }),

      // POST: nộp Review Challenge; mục đúng đủ số lần liên tiếp thì thành thạo, hồi 1 tim.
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
  useTranscribeSpeechMutation,
  useSpeakingTurnMutation,
  useFinishSpeakingMutation,
  useStartSoloMutation,
  useSoloActionMutation,
  useAbandonSoloMutation,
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
  usePostCatGameEventsMutation,
  useUpdateCatGameTourMutation,
  useStartPlacementMutation,
  useSubmitPlacementMutation,
  useGetLearnModesQuery,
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
