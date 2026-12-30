import { CAT_STAGES, GAME_LANGS, GAME_RULES, LEVELS } from "../constants/catGame"
import { addMistake, gradeReview } from "./reviewBank"
import { withAchievements } from "./achievements"
import { MEDALS, withMedals } from "./medals"
import { DAILY_GOALS, DEFAULT_DAILY_MINUTES, SHOP_RULES } from "../constants/shop"
import { SERVER_TEST_LESSON, serverFields } from "./catGameServer"

/**
 * State của game, port từ `fresh()` và các luật trong prototype:
 * 029-helpers-state-luu-tru-log.js (state), 032-xp-ca.js (addXP), 053-phien-lam-bai-va-cham.js (chấm, finish,
 * checkLevel, challenge), 215-thi-nhay-unit.js (jumpFinish), 031-reset-ngay-va-tinh-streak.js (activity),
 * 087-vi-catxu.js (CatXu theo XP).
 * Khách (hoặc khi tắt cờ gameApi) chơi với state trong bộ nhớ: tải lại trang là về trạng thái ban đầu. Đã đăng nhập thì
 * các chỉ số server giữ (XP, cá, tim, streak, CatXu, mèo, cài đặt) lấy từ bootstrap qua action "hydrate"
 * (utils/catGameServer.js); các phần chưa có API vẫn nằm trong bộ nhớ.
 */
const freshDaily = (date) => ({ date, xp: 0, claimed: false, lessons: 0, review: 0, speak: 0, fed: 0, acc: 0 })

const perLang = (value) => Object.fromEntries(GAME_LANGS.map((lang) => [lang, value()]))

export const createInitialGameState = () => ({
  /** "local": chơi không lưu; "server": đã lấy hồ sơ từ API (action "hydrate"). */
  source: "local",
  /** Sự kiện đang chạy theo server (bootstrap.seasonalEvent): { code, endsAt }. */
  event: null,
  /** Bài kế tiếp theo server (bootstrap.nextLesson): { lang, level, unit, lesson }, lesson là 0–7 hoặc "test". */
  next: null,
  streak: 0,
  best: 0,
  lastActive: "",
  lives: GAME_RULES.maxLives,
  food: 0,
  xp: 0,
  coin: 0,
  /** Độ no của mèo, 0–100. */
  full: 60,
  catName: "Miu",
  personality: "cute",
  skin: "classic",
  room: "blush",
  wear: [],
  sound: true,
  /** Cấp đang học theo từng ngôn ngữ (prototype: p.lvl). */
  levels: perLang(() => LEVELS[0]),
  /** Cấp đã mở (p.open). Cấp thấp hơn cấp đang học luôn coi là mở. */
  open: perLang(() => [LEVELS[0]]),
  /** Bài lộ trình đã xong: "A1:3:2" → { perfect, acc }. */
  done: perLang(() => ({})),
  /** Bài tổng kết unit đã qua: "A1:3" → true. */
  tests: perLang(() => ({})),
  /** Bài chủ đề đã xong: "food:0" → độ chính xác cao nhất. */
  topics: perLang(() => ({})),
  /** Challenge gần đạt phải chờ tới ngày này mới làm lại (S.cool): "B1" → "2026-12-25". */
  cooldown: perLang(() => ({})),
  /** Review Bank (S.review) theo ngôn ngữ: id câu → { q, sk, w, ok, due, m }. Xem utils/reviewBank.js. */
  review: perLang(() => ({})),
  /** Đồ đã mua (S.owned), dạng "slot:id". Đồ có sẵn hoặc mở theo thành tích, cấp thì tính riêng (utils/wardrobe.js). */
  owned: [],
  /** Chữ đã tập viết (S.wr), khoá theo chính chữ: "学" → true. Chưa chấm nét nên người học tự đánh dấu. */
  written: perLang(() => ({})),
  /** Ngày có hoạt động học thật (S.days), "2026-12-24". */
  days: [],
  /** XP theo ngày cho biểu đồ ở tab Tiến độ: "2026-12-24" → XP. */
  xpLog: {},
  /** Bộ đếm cho thống kê và thành tích (S.stats). */
  stats: { lessons: 0, perfect: 0, reviews: 0, fed: 0, challenges: 0, games: 0, missions: 0 },
  /** Độ chính xác theo kỹ năng: lang → kỹ năng → [đúng, tổng]. */
  skills: perLang(() => ({})),
  /** Thành tích đã mở (S.ach): id → ngày mở. */
  achievements: {},
  /** Ngày đầu của các con dấu trong Language Passport: "zh:A1:3" → ngày qua bài tổng kết lần đầu (S.stamp). */
  stamps: {},
  /**
   * Hàng đợi màn ăn mừng (celBuild): { k: "streak", n } ở lần học đầu tiên trong ngày, { k: "spoken", lang, n } khi số từ
   * đã nói qua một mốc, { k: "medal", id, tier } khi huy chương lên bậc. Hiện lần lượt sau khi rời màn làm bài.
   */
  celebrate: [],
  /** Số từ đã nói đúng (S.spk): tiếng Anh đếm theo từ, tiếng Trung và tiếng Nhật đếm theo chữ. */
  spoken: perLang(() => 0),
  /** Huy chương nhiều bậc (S.medal): id → { bậc: ngày đạt }. Xem utils/medals.js. */
  medals: {},
  /** Tuần đã nhận rương "Tuần hoàn hảo" (S.pw): ngày thứ Hai của tuần → true. */
  perfectWeeks: {},
  /** Minigame: game → lang → { played, won, streak, best, top } (mgStat). */
  minigames: {},
  /** Số liệu của hôm nay (S.daily): XP cho Daily Goal, đã nhận thưởng chưa, đếm cho nhiệm vụ ngày. */
  daily: freshDaily(todayKey()),
  /** Băng giữ chuỗi đang trang bị (S.frz), tối đa SHOP_RULES.freeze.max. */
  freeze: 0,
  /** Lần gần nhất băng giữ chuỗi được dùng khi sang ngày: { date, n }, để Home báo cho người học. */
  freezeUsed: null,
  /** Rương theo giờ hôm nay (S.chest): 0 chưa mở khóa, 1 mở được, 2 đã nhận. */
  chest: { date: "", am: 0, pm: 0 },
  /** Số lượt đổi gói cá trong ngày (S.buyDay): { date, counts: { fish120: 1 } }. */
  shopDay: { date: "", counts: {} },
  /** Mảnh tranh Tết đã mở (S.puz). */
  puzzle: 0,
  /** Ngày đã nhận bao lì xì Tết (S.lixi). */
  lixi: "",
  /** Tên hiển thị trong game (S.name); để trống thì hiện "Bạn". */
  userName: "",
  /** Mục tiêu mỗi ngày tính bằng phút (S.dmin), xem DAILY_GOALS. */
  dailyMinutes: DEFAULT_DAILY_MINUTES,
  /** Hiệu ứng sự kiện (S.xmas): đèn lồng, hoa rơi, banner. */
  festive: true,
  /** Gợi ý theo từng mục (S.hints, S.hintOff): id → đã xem; tắt hẳn thì `hintsOff`. */
  hints: {},
  hintsOff: false,
  /** Giọng đọc theo ngôn ngữ (S.tv): tốc độ và tên giọng của trình duyệt (trống = tự chọn). */
  voice: perLang(() => ({ rate: 0.9, name: "" })),
  /** Nhiệm vụ thực tế (S.mis): id → điểm cao nhất (%). */
  missions: perLang(() => ({})),
  /** Kết quả bài vừa xong, để màn kết quả hiện. */
  lastReward: null,
  /** Cấp vừa mở, để hiện hộp thoại lên cấp. */
  levelUp: null,
})

export const todayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

const addDays = (key, days) => {
  const [y, m, d] = key.split("-").map(Number)
  return todayKey(new Date(y, m - 1, d + days))
}

const dayGap = (from, to) => Math.round((new Date(to) - new Date(from)) / 864e5)

const levelIndex = (level) => LEVELS.indexOf(level)

/**
 * Sang ngày mới (tick): tim hồi đầy, mèo đói dần theo số ngày đã qua, số liệu hôm nay về 0.
 * Chạy trước mỗi action nên state luôn là của hôm nay.
 */
export const withToday = (state, today = todayKey()) => {
  if (state.daily.date === today) return state
  const days = Math.max(1, dayGap(state.daily.date, today))
  const { perDay, min } = GAME_RULES.hunger
  // BR-012 (tick): bỏ trọn một ngày không học thì chuỗi về 0. Chuỗi dài nhất vẫn giữ.
  // Có đủ Băng giữ chuỗi thì mỗi ngày bỏ lỡ dùng một băng và chuỗi được giữ.
  const missed = state.lastActive ? dayGap(state.lastActive, today) - 1 : 0
  const frozen = state.streak > 0 && missed > 0 && state.freeze >= missed
  const broken = missed > 0 && !frozen
  return {
    ...state,
    ...(frozen && {
      freeze: state.freeze - missed,
      lastActive: addDays(today, -1),
      freezeUsed: { date: today, n: missed },
    }),
    streak: broken ? 0 : state.streak,
    lives: GAME_RULES.maxLives,
    full: Math.max(min, state.full - perDay * days),
    daily: freshDaily(today),
  }
}

const bumpDaily = (state, changes) => {
  const daily = { ...state.daily, ...changes }
  const xpLog = changes.xp === undefined ? state.xpLog : { ...state.xpLog, [daily.date]: daily.xp }
  return { ...state, daily, xpLog }
}

const bumpStat = (state, key, n = 1) => ({ ...state, stats: { ...state.stats, [key]: state.stats[key] + n } })

/** Cộng XP (addXP): tổng XP, CatXu và XP hôm nay. */
const addXp = (state, xp) =>
  bumpDaily({ ...state, xp: state.xp + xp, coin: state.coin + xp * GAME_RULES.coinPerXp }, { xp: state.daily.xp + xp })

/** Số liệu hôm nay để hiển thị; state chưa nhận action nào trong ngày mới thì coi như về 0. */
export const dailyOf = (state, today = todayKey()) => (state.daily.date === today ? state.daily : freshDaily(today))

/** XP cần cho Daily Goal theo số phút người học chọn (CFG.goalXp[S.dmin]). */
export const goalXpOf = (state) => DAILY_GOALS[state.dailyMinutes] || GAME_RULES.dailyGoal.xp

export const dailyGoalReached = (daily, goal = GAME_RULES.dailyGoal.xp) => daily.xp >= goal

/** Cho mèo ăn (feed()): "full" khi đã no, "noFood" khi thiếu cá, "fed" khi cho ăn được. */
export const feedOutcome = (state) =>
  state.full >= 100 ? "full" : state.food < GAME_RULES.feed.cost ? "noFood" : "fed"

/** Rương theo giờ của hôm nay; sang ngày mới thì khóa lại. */
export const chestOf = (state, today = todayKey()) =>
  state.chest.date === today ? state.chest : { date: today, am: 0, pm: 0 }

/** Học trong khung giờ của rương thì rương đó mở được (shMark). */
const markChest = (state, today, hour) => {
  const chest = chestOf(state, today)
  const k = ["am", "pm"].find((x) => hour >= SHOP_RULES.chests[x].from && hour < SHOP_RULES.chests[x].to)
  if (!k || chest[k]) return chest.date === state.chest.date ? state : { ...state, chest }
  return { ...state, chest: { ...chest, [k]: 1 } }
}

/** Chuỗi ngày tính theo hoạt động học thật (BR-012). */
const withActivity = (current, today = todayKey(), hour = new Date().getHours()) => {
  const state = markChest(current, today, hour)
  if (state.lastActive === today) return state
  const streak = state.lastActive && dayGap(state.lastActive, today) === 1 ? state.streak + 1 : 1
  return {
    ...state,
    streak,
    best: Math.max(state.best, streak),
    lastActive: today,
    days: state.days.includes(today) ? state.days : [...state.days, today],
    // Hoạt động đầu tiên trong ngày thì mở màn ăn mừng chuỗi ngày (celBuild: C.st !== today), đứng đầu hàng đợi.
    celebrate: [{ k: "streak", n: streak }, ...state.celebrate.filter((c) => c.k !== "streak")],
  }
}

/** Ngày thứ Hai và 7 ngày của tuần chứa `today` (celWeek). */
export const weekOf = (today = todayKey()) => {
  const [y, m, d] = today.split("-").map(Number)
  const offset = (new Date(y, m - 1, d).getDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - offset))
}

/** Mở mọi cấp từ A1 tới `target` và đặt cấp đang học là `target` nếu cao hơn. */
const openUpTo = (state, lang, target) => {
  const open = [...new Set([...state.open[lang], ...LEVELS.slice(0, levelIndex(target) + 1)])]
  const level = levelIndex(target) > levelIndex(state.levels[lang]) ? target : state.levels[lang]
  return { ...state, open: { ...state.open, [lang]: open }, levels: { ...state.levels, [lang]: level } }
}

/** Lượt ôn: Review Challenge ("review", xong thì hồi 1 tim) và các lượt luyện ở tab Luyện ("drill"). */
export const REVIEW_KINDS = new Set(["review", "drill"])

const setReview = (state, lang, bank) => ({ ...state, review: { ...state.review, [lang]: bank } })

const answer = (state, { lang, kind, correct, question }) => {
  const today = todayKey()
  let next = state
  if (question?.sk) {
    const [ok, all] = next.skills[lang][question.sk] || [0, 0]
    const mine = { ...next.skills[lang], [question.sk]: [ok + (correct ? 1 : 0), all + 1] }
    next = { ...next, skills: { ...next.skills, [lang]: mine } }
  }
  if (REVIEW_KINDS.has(kind)) {
    next = bumpStat(next, "reviews")
    // Câu trong lượt ôn: cập nhật mục ôn, đếm cho nhiệm vụ "Ôn 5 mục", đúng được 5 XP (addXP(5)).
    if (question) next = setReview(next, lang, gradeReview(next.review[lang], question, correct, today, addDays))
    next = bumpDaily(next, { review: next.daily.review + 1 })
  }
  if (correct) {
    const xp = REVIEW_KINDS.has(kind) ? GAME_RULES.xpPerReview : GAME_RULES.xpPerCorrect
    // Nhiệm vụ "1 bài speaking": một câu nói đúng là đủ (S.daily.m.speak++ khi q.sk === "speaking").
    const spoke = question?.sk === "speaking" ? 1 : 0
    if (spoke) next = addSpoken(next, lang, question)
    return bumpDaily(addXp(next, xp), { speak: next.daily.speak + spoke })
  }
  // BR-003: sai trong bài lộ trình hoặc bài tổng kết thì mất 1 tim và câu đó vào Review Bank (BR-011).
  // Chủ đề, nhảy unit và Challenge không trừ tim.
  if (kind === "lesson" || kind === "test") {
    const withMistake = question ? setReview(next, lang, addMistake(next.review[lang], question, today)) : next
    return { ...withMistake, lives: Math.max(0, next.lives - 1) }
  }
  return next
}

/** Mốc số từ đã nói (celMS); từ 10.000 thì mỗi 2.500 là một mốc. */
const SPOKEN_MILESTONES = [10, 25, 50, 100, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000]
export const spokenMilestone = (n) =>
  n >= 10000 ? Math.floor(n / 2500) * 2500 : SPOKEN_MILESTONES.filter((m) => n >= m).pop() || 0

/** Câu nói đúng (celSpoke): cộng số từ hoặc số chữ đã nói, qua mốc mới thì xếp màn ăn mừng. */
const addSpoken = (state, lang, question) => {
  const text = String(question.say || question.a || "")
  const n =
    lang === "en"
      ? text.split(/\s+/).filter(Boolean).length
      : (text.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length
  const before = state.spoken[lang]
  const after = before + Math.max(1, n)
  const mark = spokenMilestone(after)
  const celebrate =
    mark > spokenMilestone(before) ? [...state.celebrate, { k: "spoken", lang, n: mark }] : state.celebrate
  return { ...state, spoken: { ...state.spoken, [lang]: after }, celebrate }
}

const unitsPassed = (tests, level) => Object.keys(tests).filter((k) => k.startsWith(`${level}:`)).length

const finishLesson = (state, action) => {
  const { lang, kind, key, level, ok, total } = action
  const acc = total ? ok / total : 1
  const perfect = ok === total
  const reward = {
    key,
    kind,
    food: 0,
    xp: ok * (REVIEW_KINDS.has(kind) ? GAME_RULES.xpPerReview : GAME_RULES.xpPerCorrect),
    passed: true,
  }
  let next = withActivity(state)

  // Nhiệm vụ ngày: bài lộ trình và bài chủ đề tính vào "Hoàn thành 2 lesson" và "≥ 80% trong 1 lesson".
  if (kind === "lesson" || kind === "topic") {
    next = bumpDaily(next, {
      lessons: next.daily.lessons + 1,
      acc: acc >= GAME_RULES.missionAcc ? 1 : next.daily.acc,
    })
  }

  if (kind === "lesson") {
    next = bumpStat(next, "lessons")
    if (perfect) next = bumpStat(next, "perfect")
    const prev = next.done[lang][key]
    if (!prev) reward.food = perfect ? GAME_RULES.food.perfect : GAME_RULES.food.lesson
    else if (perfect && !prev.perfect) reward.food = GAME_RULES.food.perfect - GAME_RULES.food.lesson
    const entry = { perfect: perfect || Boolean(prev?.perfect), acc: Math.max(acc, prev?.acc || 0) }
    next = { ...next, done: { ...next.done, [lang]: { ...next.done[lang], [key]: entry } } }
  } else if (kind === "test") {
    reward.passed = acc >= GAME_RULES.testPass
    if (reward.passed) {
      if (!next.tests[lang][key]) {
        reward.food = GAME_RULES.food.unitTest
        // Con dấu mới trong Language Passport (ppStamp).
        reward.stamp = true
        next = { ...next, stamps: { ...next.stamps, [`${lang}:${key}`]: todayKey() } }
      }
      next = { ...next, tests: { ...next.tests, [lang]: { ...next.tests[lang], [key]: true } } }
      // checkLevel: qua bài tổng kết của mọi unit trong cấp đang học thì mở cấp sau.
      const upcoming = LEVELS[levelIndex(level) + 1]
      if (unitsPassed(next.tests[lang], level) >= GAME_RULES.unitsPerLevel && level === next.levels[lang] && upcoming) {
        next = { ...openUpTo(next, lang, upcoming), levelUp: { lang, level: upcoming } }
      }
    }
  } else if (kind === "topic") {
    const prev = next.topics[lang][key]
    if (prev === undefined) reward.food = GAME_RULES.food.lesson
    next = { ...next, topics: { ...next.topics, [lang]: { ...next.topics[lang], [key]: Math.max(acc, prev || 0) } } }
  } else if (kind === "jump") {
    // jumpFinish: đạt thì coi mọi unit bị bỏ qua là đã qua tổng kết, mở các cấp tới cấp của unit đích.
    reward.passed = total - ok <= GAME_RULES.jump.maxWrong && action.answered === total
    if (reward.passed) {
      reward.food = GAME_RULES.food.unitTest
      const tests = { ...next.tests[lang], ...Object.fromEntries(action.skip.map((k) => [k, true])) }
      next = openUpTo({ ...next, tests: { ...next.tests, [lang]: tests } }, lang, level)
    }
  } else if (kind === "review") {
    // BR-004: xong Review Challenge thì hồi 1 tim, tối đa 5.
    reward.life = next.lives < GAME_RULES.maxLives
    next = { ...next, lives: Math.min(GAME_RULES.maxLives, next.lives + 1) }
  } else if (kind === "challenge") {
    const rule = GAME_RULES.challenge
    let status = acc >= rule.pass ? "pass" : acc >= rule.border ? "border" : "fail"
    if (status === "pass" && acc === 1 && action.avgMs < rule.suspiciousMs) status = "suspicious"
    reward.status = status
    reward.passed = status === "pass"
    if (status === "pass") {
      reward.food = GAME_RULES.food.challenge
      next = bumpStat(next, "challenges")
      next = { ...openUpTo(next, lang, level), levelUp: { lang, level } }
    } else if (status === "border") {
      next = {
        ...next,
        cooldown: {
          ...next.cooldown,
          [lang]: { ...next.cooldown[lang], [level]: addDays(todayKey(), rule.cooldownDays) },
        },
      }
    }
  }

  return { ...next, food: next.food + reward.food, lastReward: reward }
}

const MEDAL_IDS = new Set(MEDALS.map((m) => m.id))

/**
 * Cộng phần thưởng server đã ghi (RewardDto của complete, challenge…) vào state để HUD và màn ăn mừng cập nhật ngay;
 * bootstrap lấy lại sau đó ghi đè bằng số của server. Bậc huy chương server báo được ghi trước, để withMedals không
 * xếp màn ăn mừng lần hai.
 */
const applyReward = (state, reward, today = todayKey()) => {
  if (!reward) return state
  let celebrate = state.celebrate
  // Lần học đầu tiên trong ngày: màn ăn mừng chuỗi ngày đứng đầu hàng đợi, như withActivity.
  if (reward.streak > 0 && state.lastActive !== today) {
    celebrate = [{ k: "streak", n: reward.streak }, ...celebrate.filter((c) => c.k !== "streak")]
  }
  let medals = state.medals
  for (const { medalId, tier } of reward.medalTierUps || []) {
    if (!MEDAL_IDS.has(medalId) || medals[medalId]?.[tier]) continue
    const filled = { ...medals[medalId] }
    for (let i = 0; i <= tier; i++) filled[i] = filled[i] || today
    medals = { ...medals, [medalId]: filled }
    celebrate = [...celebrate, { k: "medal", id: medalId, tier }]
  }
  const active = reward.xp > 0 || reward.food > 0 || reward.streak !== state.streak
  return bumpDaily(
    {
      ...state,
      xp: state.xp + reward.xp,
      food: state.food + reward.food,
      coin: state.coin + reward.catXu,
      streak: reward.streak,
      best: reward.bestStreak,
      lastActive: active ? today : state.lastActive,
      days: active && !state.days.includes(today) ? [...state.days, today] : state.days,
      medals,
      celebrate,
    },
    { xp: reward.dailyXp, claimed: state.daily.claimed || reward.dailyGoalReachedNow },
  )
}

const markDone = (state, lang, field, key, value) => ({
  ...state,
  [field]: { ...state[field], [lang]: { ...state[field][lang], [key]: value } },
})

/**
 * Xong một bài chấm ở server (Lộ trình, nhảy unit, Challenge): ghi kết quả vào state theo cùng dạng finishLesson để
 * màn kết quả (state.lastReward), Hộ chiếu và Home dùng chung. Số XP, cá là số server trả, không tự tính.
 *   lesson, test: { response: LessonCompleteResponse }
 *   jump:         { passed }
 *   minigame:     { response: { reward }, game, win, score?, room?, stars? }
 *   challenge:    { response: ChallengeSubmitResponse }
 *   exam:         { response: ExamSubmitResponse }
 *   speaking:     { response: SpeakingFinishResponse }
 */
const finishServer = (state, action) => {
  const { lang, kind, key, level } = action
  const response = action.response || {}
  const reward = response.reward
  const today = todayKey()
  let next = applyReward(state, reward, today)
  const last = { key, kind, xp: reward?.xp || 0, food: reward?.food || 0, passed: true }
  if (kind === "lesson") {
    const prev = next.done[lang][key]
    const entry = {
      perfect: response.perfect || Boolean(prev?.perfect),
      acc: Math.max(response.accuracy, prev?.acc || 0),
    }
    next = bumpStat(markDone(next, lang, "done", key, entry), "lessons")
    if (response.perfect) next = bumpStat(next, "perfect")
  } else if (kind === "test") {
    last.passed = response.unitCompleted
    if (last.passed) {
      next = markDone(next, lang, "tests", key, true)
      if (reward?.stampAdded) {
        last.stamp = true
        next = { ...next, stamps: { ...next.stamps, [`${lang}:${key}`]: today } }
      }
    }
  } else if (kind === "topic") {
    // Điểm cao nhất của bài chủ đề, như bản không lưu (finishLesson, kind "topic").
    const best = next.topics[lang][key]
    const acc = Math.max(response.accuracy || 0, best || 0)
    next = { ...next, topics: { ...next.topics, [lang]: { ...next.topics[lang], [key]: acc } } }
  } else if (kind === "jump") {
    last.passed = action.passed
  } else if (kind === "minigame") {
    // Ván minigame server đã chấm: { game, win, score?, room?, stars? }. XP, cá là số server trả trong reward.
    last.passed = action.win
    next = withMinigameStat(next, action)
  } else if (kind === "exam" || kind === "drill") {
    last.passed = (response.accuracy || 0) >= 0.6
  } else if (kind === "speaking") {
    // Lượt đã nói tính cho nhiệm vụ nói, như "aiTurn" của hội thoại không lưu.
    next = bumpDaily(next, { speak: next.daily.speak + (response.turnsCompleted || 0) })
  } else if (kind === "review") {
    // BR-003: server hồi 1 tim khi xong Review Challenge; số câu đã ôn tính cho nhiệm vụ "Ôn 5 mục" và huy chương.
    const answered = (response.answers || []).length
    last.life = Boolean(response.heartRestored)
    last.mastered = (response.masteredItemIds || []).length
    if (response.hearts) next = { ...next, lives: response.hearts.hearts }
    next = bumpDaily(bumpStat(next, "reviews", answered), { review: next.daily.review + answered })
  } else if (kind === "challenge") {
    const status = { passed: "pass", near: "border" }[response.result] || "fail"
    last.status = status
    last.passed = status === "pass"
    if (status === "pass") {
      const target = response.levelUnlocked || level
      next = { ...bumpStat(openUpTo(next, lang, target), "challenges"), levelUp: { lang, level: target } }
    } else if (status === "border") {
      const until = addDays(today, GAME_RULES.challenge.cooldownDays)
      next = { ...next, cooldown: { ...next.cooldown, [lang]: { ...next.cooldown[lang], [level]: until } } }
    }
  }
  return { ...next, lastReward: last }
}

const feedCat = (state) => {
  if (feedOutcome(state) !== "fed") return state
  return bumpDaily(
    {
      ...bumpStat(state, "fed"),
      food: state.food - GAME_RULES.feed.cost,
      full: Math.min(100, state.full + GAME_RULES.feed.gain),
    },
    { fed: state.daily.fed + 1 },
  )
}

/** Rương "Tuần hoàn hảo" (celchest): học đủ 7 ngày của tuần này thì nhận cá, mỗi tuần một lần. */
export const perfectWeekReady = (state, today = todayKey()) => {
  const week = weekOf(today)
  return week.every((d) => state.days.includes(d)) && !state.perfectWeeks[week[0]]
}

const claimWeek = (state) => {
  if (!perfectWeekReady(state)) return state
  const monday = weekOf()[0]
  return {
    ...state,
    food: state.food + GAME_RULES.food.perfectWeek,
    perfectWeeks: { ...state.perfectWeeks, [monday]: true },
  }
}

/**
 * Thống kê một minigame theo ngôn ngữ sau một ván (số ván, số thắng, chuỗi thắng, điểm cao nhất).
 * Game có màn (`room`, như Minigame 7) giữ số sao cao nhất của từng màn trong `rooms`; `top` là số màn đã qua.
 */
const withMinigameStat = (state, { game, lang, win, score = 0, room, stars = 0 }) => {
  const mine = state.minigames[game]?.[lang] || { played: 0, won: 0, streak: 0, best: 0, top: 0 }
  const streak = win ? mine.streak + 1 : 0
  // `top`: điểm cao nhất của game có tính điểm (st.best của Ong chính tả, kỷ lục số từ của Nối từ…).
  const stat = {
    played: mine.played + 1,
    won: mine.won + (win ? 1 : 0),
    streak,
    best: Math.max(mine.best, streak),
    top: Math.max(mine.top || 0, score),
  }
  if (room) {
    stat.rooms = { ...mine.rooms, [room]: Math.max(mine.rooms?.[room] || 0, stars) }
    stat.top = Object.values(stat.rooms).filter(Boolean).length
  }
  const next = win ? bumpStat(state, "games") : state
  return { ...next, minigames: { ...next.minigames, [game]: { ...next.minigames[game], [lang]: stat } } }
}

/** Xong một ván minigame (wdEnter khi hết ván): XP, chuỗi thắng, tính là hoạt động học. */
const finishMinigame = (state, action) => withMinigameStat(addXp(withActivity(state), action.xp), action)

/** Lượt đổi gói cá hôm nay. */
export const packsToday = (state, today = todayKey()) => (state.shopDay.date === today ? state.shopDay.counts : {})

const shop = (state, action, today = todayKey()) => {
  const R = SHOP_RULES
  switch (action.type) {
    case "buyFreeze":
      if (state.freeze >= R.freeze.max || state.food < R.freeze.price) return state
      return { ...state, food: state.food - R.freeze.price, freeze: state.freeze + 1 }
    case "claimChest": {
      const chest = chestOf(state, today)
      if (chest[action.k] !== 1) return state
      return { ...state, food: state.food + action.fish, chest: { ...chest, [action.k]: 2 } }
    }
    case "exchangePack": {
      const pack = R.packs.find((p) => p.id === action.id)
      const counts = packsToday(state, today)
      if (!pack || state.coin < pack.price || (pack.limit && (counts[pack.id] || 0) >= pack.limit)) return state
      return {
        ...state,
        coin: state.coin - pack.price,
        food: state.food + pack.fish,
        shopDay: { date: today, counts: { ...counts, [pack.id]: (counts[pack.id] || 0) + 1 } },
      }
    }
    case "refillHearts": {
      const missing = GAME_RULES.maxLives - state.lives
      const cost = action.full ? Math.min(R.hearts.full, R.hearts.one * missing) : R.hearts.one
      if (missing <= 0 || state.food < cost) return state
      return { ...state, food: state.food - cost, lives: action.full ? GAME_RULES.maxLives : state.lives + 1 }
    }
    case "buyItem": {
      const key = `${action.slot}:${action.id}`
      if (state.owned.includes(key) || state.food < action.price) return state
      return { ...state, food: state.food - action.price, owned: [...state.owned, key] }
    }
    default:
      return state
  }
}

const PREFS = new Set(["userName", "catName", "personality", "dailyMinutes", "festive", "hintsOff"])

/**
 * Xong một nhiệm vụ thực tế (mAnswer): từ 60% là hoàn thành, được 15 XP; lần đầu hoàn thành thêm cá.
 * Dưới 60% chỉ ghi nhận đã thử, không cộng gì.
 */
const finishMission = (state, { lang, id, score }) => {
  if (score < GAME_RULES.mission.pass) return state
  const best = state.missions[lang][id]
  let next = addXp(withActivity(state), GAME_RULES.mission.xp)
  next = bumpStat(next, "missions")
  if (best === undefined) next = { ...next, food: next.food + GAME_RULES.food.mission }
  return {
    ...next,
    missions: { ...next.missions, [lang]: { ...next.missions[lang], [id]: Math.max(best || 0, score) } },
  }
}

const claimDaily = (state) => {
  if (state.daily.claimed || !dailyGoalReached(state.daily, goalXpOf(state))) return state
  return bumpDaily({ ...state, food: state.food + GAME_RULES.food.daily }, { claimed: true })
}

/**
 * Đổ hồ sơ từ server vào state. Lần đầu (đang ở chế độ không lưu) thì bắt đầu từ state trống để tiến độ của khách
 * không lẫn vào tài khoản; các lần sau (lấy lại bootstrap) chỉ ghi đè phần server giữ.
 * Huy chương và thành tích tính lại theo số liệu server nhưng không mở màn ăn mừng cho những gì đã đạt từ trước.
 */
const hydrate = (current, bootstrap, today = todayKey(), saved = null) => {
  // Vào từ chế độ không lưu: lấy ngăn đã lưu của tài khoản (catGameStorage), không có thì state trống.
  const base = withToday(current.source === "server" ? current : saved || createInitialGameState(), today)
  const { lang, level, dailyXp, dailyClaimed, ...fields } = serverFields(bootstrap, today, addDays(today, -1))
  const next = {
    ...base,
    ...fields,
    source: "server",
    levels: lang && level ? { ...base.levels, [lang]: level } : base.levels,
    daily: { ...dailyOf(base, today), xp: dailyXp, claimed: dailyClaimed },
    xpLog: { ...base.xpLog, [today]: dailyXp },
    days: dailyXp > 0 && !base.days.includes(today) ? [...base.days, today] : base.days,
  }
  return { ...withMedals(withAchievements(next, today), today), celebrate: base.celebrate }
}

/**
 * Tiến độ Lộ trình lấy từ server, đổi sang khoá của state để các màn đọc state.done, state.tests (thanh % cấp, Hộ
 * chiếu, màn Xong Unit, tủ đồ) hiện đúng sau khi tải lại trang.
 *   passport (GET /v1/games/passport): mỗi con dấu là một unit đã qua → tests và ngày đóng dấu của mọi cấp.
 *   path (GET /v1/learn/path của một cấp, có thể không có): bài 1–8 đã xong → done của cấp đó.
 * Các khoá đã có trong phiên được giữ: server chỉ thêm, không xoá.
 */
const serverProgress = (current, { lang, passport, path }) => {
  const tests = { ...current.tests[lang] }
  const stamps = { ...current.stamps }
  for (const group of passport?.levels || []) {
    for (const item of group.items) {
      if (!item.stampedAtUtc) continue
      const key = unitTestKey(group.level, item.unitNumber - 1)
      tests[key] = true
      stamps[`${lang}:${key}`] = todayKey(new Date(item.stampedAtUtc))
    }
  }
  const done = { ...current.done[lang] }
  for (const unit of path?.units || []) {
    if (unit.status === "completed") tests[unitTestKey(path.level, unit.unitNumber - 1)] = true
    for (const lesson of unit.lessons) {
      if (lesson.status !== "completed" || lesson.lessonNumber === SERVER_TEST_LESSON) continue
      const key = lessonKey(path.level, unit.unitNumber - 1, lesson.lessonNumber - 1)
      const prev = done[key]
      done[key] = {
        perfect: lesson.stars === 3 || Boolean(prev?.perfect),
        acc: Math.max(lesson.bestAccuracy || 0, prev?.acc || 0),
      }
    }
  }
  return {
    ...current,
    tests: { ...current.tests, [lang]: tests },
    done: { ...current.done, [lang]: done },
    stamps,
  }
}

export const gameReducer = (current, action) => {
  if (action.type === "hydrate") return hydrate(current, action.bootstrap, todayKey(), action.saved)
  // Như hydrate: huy chương tính lại theo tiến độ server nhưng không mở màn ăn mừng cho những gì đã đạt từ trước.
  if (action.type === "serverProgress") {
    if (current.source !== "server") return current
    const next = serverProgress(current, action)
    return { ...withMedals(withAchievements(next, todayKey()), todayKey()), celebrate: current.celebrate }
  }
  // Đăng xuất hoặc chọn chơi không lưu: bỏ số liệu của tài khoản, quay về ngăn khách đã lưu (`saved`) hoặc state trống.
  if (action.type === "useLocal")
    return current.source === "server" ? withToday(action.saved || createInitialGameState()) : current
  const next = reduce(withToday(current), action)
  return next === current ? current : withMedals(withAchievements(next, todayKey()), todayKey())
}

const reduce = (state, action) => {
  switch (action.type) {
    case "toggleSound":
      return { ...state, sound: !state.sound }
    case "answer":
      return answer(state, action)
    case "lessonFinished":
      return finishLesson(state, action)
    case "charWritten": {
      const { lang, char, value } = action
      const mine = { ...state.written[lang] }
      if (value) mine[char] = true
      else delete mine[char]
      return { ...state, written: { ...state.written, [lang]: mine } }
    }
    case "feedCat":
      return feedCat(state)
    case "claimDaily":
      return claimDaily(state)
    case "aiTurn":
      // Mỗi lượt nói với AI tính cho nhiệm vụ nói (062-chat-tinh-huong.js).
      return bumpDaily(state, { speak: state.daily.speak + 1 })
    case "equip": {
      // Mặc hoặc cởi phụ kiện, đổi phong cách và phòng (data-a="item" trong vShop).
      const { slot, id } = action
      if (slot === "wear") {
        const wear = state.wear.includes(id) ? state.wear.filter((w) => w !== id) : [...state.wear, id]
        return { ...state, wear }
      }
      return { ...state, [slot]: id }
    }
    case "dismissLevelUp":
      return { ...state, levelUp: null }
    case "celebrateNext":
      return { ...state, celebrate: state.celebrate.slice(1) }
    case "claimWeek":
      return claimWeek(state)
    case "minigameFinished":
      return finishMinigame(state, action)
    case "buyFreeze":
    case "claimChest":
    case "exchangePack":
    case "refillHearts":
    case "buyItem":
      return shop(state, action)
    case "buyPieces": {
      const left = action.pieces - state.puzzle
      if (left <= 0 || state.food < action.cost) return state
      return { ...state, food: state.food - action.cost, puzzle: state.puzzle + Math.min(action.n, left) }
    }
    case "claimLixi":
      // Bao lì xì: mỗi ngày một bao, sau khi đã học hôm nay.
      if (state.lixi === todayKey() || state.daily.xp <= 0) return state
      return { ...state, lixi: todayKey(), food: state.food + action.fish }
    case "setPref":
      return PREFS.has(action.key) ? { ...state, [action.key]: action.value } : state
    case "setVoice":
      return { ...state, voice: { ...state.voice, [action.lang]: { ...state.voice[action.lang], ...action.patch } } }
    case "seeHint":
      return { ...state, hints: { ...state.hints, [action.id]: true } }
    case "resetHints":
      return { ...state, hints: {}, hintsOff: false }
    case "dismissFreezeNote":
      return { ...state, freezeUsed: null }
    case "missionFinished":
      return finishMission(state, action)
    case "serverHearts":
      // Tim sau khi server chấm một câu (BR-002: sai trừ 1 tim ở server).
      return state.lives === action.hearts ? state : { ...state, lives: action.hearts }
    case "serverFinished":
      return finishServer(state, action)
    case "serverReward":
      // Thưởng server đã ghi mà không gắn với bài nào (nhận thưởng nhiệm vụ ngày).
      return applyReward(state, action.reward)
    default:
      return state
  }
}

export const levelOf = (state, lang) => state.levels[lang] || LEVELS[0]

/** Khoá của bài lộ trình, bài tổng kết unit và bài chủ đề, dùng chung cho state và trang. */
export const lessonKey = (level, unitIndex, lessonIndex) => `${level}:${unitIndex}:${lessonIndex}`
export const unitTestKey = (level, unitIndex) => `${level}:${unitIndex}`
export const topicLessonKey = (topicId, lessonIndex) => `${topicId}:${lessonIndex}`

/** % bài đã xong trong cấp đang học (prototype: levelPct): 8 bài + 1 bài tổng kết mỗi unit. */
export const levelProgressOf = (state, lang) => {
  const level = levelOf(state, lang)
  const lessons = Object.keys(state.done[lang]).filter((k) => k.startsWith(`${level}:`)).length
  const total = GAME_RULES.unitsPerLevel * (GAME_RULES.lessonsPerUnit + 1)
  return Math.round(((lessons + unitsPassed(state.tests[lang], level)) / total) * 100)
}

/** Giai đoạn của mèo theo cấp độ (prototype: stage()). */
export const catStageOf = (state, lang) => CAT_STAGES[Math.max(0, levelIndex(levelOf(state, lang)))]
