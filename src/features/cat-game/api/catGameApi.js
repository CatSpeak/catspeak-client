import { baseApi } from "@/store/api/baseApi"

/**
 * API của Cat Speak Game (catspeak-api, nhánh feature/game). Thứ tự nối: catspeak-game/ke-hoach-noi-api.md.
 * Lỗi của game có dạng { errorCode, message, statusCode, details? } (CatGameExceptionFilter).
 *
 * Hồ sơ (CatGameProfileController)
 *   GET  /v1/games/bootstrap  → { profile, catXu, seasonalEvent, nextLesson, dueReviewCount, isPlus, serverTimeUtc }
 *        Lần đầu gọi thì server tự tạo hồ sơ, ví; mỗi lần gọi server reset theo ngày (tim, XP ngày, streak).
 *   POST /v1/games/onboarding/quickstart  { lang, clientRequestId } → { profile, firstLessonId }
 *   PUT  /v1/games/profile/preferences { currentLang?, displayName?, dailyGoalXp?, catName?, catPersonality?,
 *        soundEnabled?, snowEnabled?, timezoneOffsetMinutes? } → { profile }. `displayName` đổi cả nickname của tài
 *        khoản CatSpeak.
 *   GET  /v1/games/catxu/wallet → { balance, totalEarned, chart7Days[{ date, earnedCatXu }], vndValue, milestones, … }
 *   GET  /v1/games/catxu/transactions?cursor&limit → { items[{ id, amount, balanceAfter, source, noteVi,
 *        createdAtUtc }], nextCursor }
 *   GET  /v1/games/config/runtime → { economy{ catXuPerXp, … }, antiFarmCaps, learnRewards, … }
 *
 * Lộ trình học (CatLearnController). Mỗi unit có 9 bài, bài 9 là bài tổng kết (đạt từ 80% thì qua unit).
 *   GET  /v1/learn/path?lang&level → { levelUnlocked, unitsDone, unitsTotal, units[{ unitId, unitNumber, titleVi,
 *        grammarTitle, status, lessons[{ lessonId, lessonNumber, skill, focus, status, stars }] }] }
 *   GET  /v1/learn/units/{unitId}/handbook → { vocab[{ word, reading, meaningVi }], grammar[{ title, explanationVi,
 *        examples[{ text, meaningVi }] }] }
 *   POST /v1/learn/lessons/{id}/start     { source: "path", clientRequestId } → { attemptId, hearts, exercises[] }
 *   POST /v1/learn/lessons/{id}/answer    { attemptId, exerciseId, answer } → { correct, correctAnswer, hearts, … }
 *   POST /v1/learn/lessons/{id}/complete  { attemptId, clientRequestId } → { stars, unitCompleted, reward }
 *   POST /v1/learn/units/{id}/jump/start  { clientRequestId } → { attemptId, maxErrors, exercises[] }
 *   POST /v1/learn/units/{id}/jump/submit { attemptId, exerciseId, answer } → { correct, status, unlockedUnit }
 *   POST /v1/learn/challenges/start       { lang, targetLevel, clientRequestId } → { attemptId, exercises[] }
 *   POST /v1/learn/challenges/submit      { attemptId, answers[{ exerciseId, answer }], clientRequestId }
 *        → { result: passed | near | failed, levelUnlocked, answers[], reward }
 *
 * Ôn tập (CatLearnController). Server thêm một mục ôn mỗi khi trả lời sai trong bài Lộ trình (answer); đúng 2 lần
 * liên tiếp trong Review Challenge thì mục đó thành thạo và không còn trong bank.
 *   GET  /v1/learn/review/bank?lang → { total, bySkill[{ skill, count }], items[≤ 50]{ reviewItemId, skill,
 *        previewText, consecutiveCorrect, lastWrongAtUtc } }
 *   POST /v1/learn/review/challenge/start    { lang, clientRequestId } → { attemptId, exercises[≤ 5] }
 *        Bank rỗng thì lỗi 422 VALIDATION_FAILED.
 *   POST /v1/learn/review/challenge/complete { attemptId, answers[{ exerciseId, answer }], clientRequestId }
 *        → { correct, total, masteredItemIds[], hearts, heartRestored, answers[], reward }
 *
 * Chủ đề (CatLearnController). Bài chủ đề chạy bằng lessons/{id}/start · answer · complete như bài Lộ trình, nhưng
 * server không trừ tim (start trả hearts null) và câu sai không vào Review Bank.
 *   GET  /v1/learn/topics?lang → { items[{ code, titleVi, icon, lessonsDone, lessonsTotal, progress }] }
 *   GET  /v1/learn/topics/{code}/lessons?lang → { code, titleVi, items[{ lessonId, titleVi, skill, status,
 *        bestAccuracy }] }
 *
 * Tiến độ (CatProgressController). Server tính từ DB mỗi lần gọi.
 *   GET  /v1/games/progress/summary?lang → { lang, currentLevel, totalXp, lessonsDone, accuracy, minutesThisWeek,
 *        unitsDone, weakSkills[{ skill, reviewItemCount }], minigameStats }
 *   GET  /v1/games/streak/calendar?days(1–60) → { streak, bestStreak, today, items[{ date, active, xpEarned }] }
 *   GET  /v1/games/passport?lang → { stamps, total, levels[{ level, count, total, items[{ unitNumber, titleVi,
 *        stampedAtUtc }] }] }. Mỗi unit đã qua (bài 9 đạt từ 80%) là một con dấu.
 *   GET  /v1/games/achievements → { achievements[{ id, titleVi, unlockedAtUtc }], medals[{ id, value, tier,
 *        thresholds, nextThreshold, progress }] }. 5 huy chương: streak, lessons, xp, stamps, levels.
 *   GET  /v1/games/missions/daily → { date, items[{ missionId, code, titleVi, progress, target, rewardXp, rewardFood,
 *        status: in_progress | claimable | claimed }] }
 *   POST /v1/games/missions/daily/{missionId}/claim { clientRequestId } → { missionId, status, reward }
 *
 * Minigame chơi một mình (CatGameSoloController, base /v1/games/solo). Server chọn từ, chấm từng lượt, giữ phiên 30
 * phút; ván kết thúc (status won | lost) thì trả `reward`. Từ lấy từ Word Atlas (Mongo), không có thì 404 NOT_FOUND.
 *   POST {game}/start { lang, roomId?, clientRequestId } → phiên mới (gửi lại cùng clientRequestId thì trả phiên cũ)
 *   POST {game}/{sessionId}/{action} → kết quả lượt
 *        wordle: guess { guess }, hint · spelling-bee: submit { roundNo, letters }, hint { roundNo }
 *        word-chain: move { word } · escape-room: solve-object { objectId, answer }, hint { objectId }, unlock { code }
 *   Ván bỏ dở không gọi abandon: phiên tự hết hạn sau 30 phút và không tính vào thống kê.
 *   GET  escape-room/rooms?lang → { items[{ roomId, titleVi, level, durationSec, escaped, bestTimeSec }] }
 *
 * Luyện đề (CatExamController, base /v1/exams). Chế độ "real" thì server tính giờ (deadlineUtc) và không chấm từng câu;
 * "practice" thì không giới hạn giờ và answer trả đúng sai ngay.
 *   GET  ?lang → { items[{ examId, titleVi, scale, sets[{ setNumber, titleVi, totalDurationSec, totalQuestions,
 *        sections[], bestResult{ rawScore, maxScore, scaledDisplay } }] }] }
 *   POST {examId}/sets/{setNo}/start { mode, clientRequestId } → { attemptId, mode, deadlineUtc, sections[{ sectionId,
 *        titleVi, parts[{ title, instructionVi, passage, questions[{ questionId, type, prompt, options[{ id, text }] }] }] }] }
 *   POST attempts/{attemptId}/answer { questionId, answer } → { saved, correct?, correctAnswer?, explanationVi? }.
 *        Hết giờ thì 410 EXAM_TIME_EXPIRED: server đã tự nộp, gọi submit để lấy kết quả.
 *   POST attempts/{attemptId}/submit { clientRequestId } → { rawScore, maxScore, accuracy, scaledDisplay, sections[],
 *        answers[{ questionId, correct, correctAnswer, explanationVi }], reward }
 *
 * Luyện nói theo kịch bản (CatSpeakingController, base /v1/speaking). Server chấm theo từ khóa của câu mẫu.
 *   GET  scenarios?lang → { items[{ scenarioId, titleVi, descriptionVi, level, turnCount, completedCount, bestScore }] }
 *   POST sessions/start { scenarioId, clientRequestId } → { sessionId, titleVi, turnCount, currentTurn{ turnIndex,
 *        prompt, promptVi, sampleAnswer, hintVi, keywords } }
 *   POST sessions/{id}/turn { turnIndex, transcript, skipped } → { score, feedbackVi, sampleAnswer, nextTurn }
 *   POST sessions/{id}/finish { clientRequestId } → { averageScore, turnsCompleted, turnsSkipped, summaryVi, tipsVi,
 *        reward }
 *
 * Giáo trình (CatTextbookController). Mỗi bài có các phần (key: vocab, grammar, dialogue, practice, writing, stroke),
 * mỗi phần tối đa 3 sao; server chỉ thưởng phần sao mới tăng.
 *   GET  /v1/textbooks?lang → { items[{ bookId, series, titleVi, level, lessonCount, starsEarned, maxStars,
 *        lessons[{ lessonId, lessonNumber, title, pinyin, meaningVi, stars, maxStars }] }] }
 *   GET  /v1/textbooks/{bookId}/lessons/{lessonNo} → { lessonId, bookTitleVi, title, pinyin, meaningVi, stars,
 *        maxStars, sectionStars{ [key]: n }, sections[] } (đã bỏ đáp án)
 *   POST /v1/textbooks/lessons/{lessonId}/progress { sectionKey, answers?[{ exerciseId, answer }], writingText?,
 *        completed?, clientRequestId } → { sectionStars, stars, maxStars, newlyEarnedStars,
 *        answers[{ exerciseId, correct, correctAnswer }], reward }
 */
const post = (url, body) => ({ url, method: "POST", body })

export const catGameApi = baseApi
  .enhanceEndpoints({ addTagTypes: ["CatProfile", "CatPath", "CatReview", "CatTopics", "CatBooks"] })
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
      getSpeakingScenarios: builder.query({
        query: ({ lang }) => ({ url: "/v1/speaking/scenarios", params: { lang } }),
        providesTags: ["CatProfile"],
      }),
      startSpeaking: builder.mutation({
        query: (body) => post("/v1/speaking/sessions/start", body),
      }),
      speakingTurn: builder.mutation({
        query: ({ sessionId, ...body }) => post(`/v1/speaking/sessions/${sessionId}/turn`, body),
      }),
      finishSpeaking: builder.mutation({
        query: ({ sessionId, ...body }) => post(`/v1/speaking/sessions/${sessionId}/finish`, body),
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
  useGetExamsQuery,
  useStartExamMutation,
  useAnswerExamMutation,
  useSubmitExamMutation,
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
