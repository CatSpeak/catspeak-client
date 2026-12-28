/**
 * Dựng bài học từ dữ liệu giáo trình. Port từ prototype `1-giao-trinh/chung/023-dung-bai-tu-curriculum.js`
 * (curriculum v6: 6 cấp × 20 unit × 8 bài theo kỹ năng + 1 bài tổng kết).
 *
 * Chuỗi unit: "từ|đọc|nghĩa;…@tên ngữ pháp|giải thích|câu {đúng/sai/sai}=nghĩa|câu …".
 * Tiếng Anh không có cột "đọc". Câu hỏi giữ đúng dạng của prototype:
 *   mc, fill, ls (nghe chọn), rd (đọc), tf, match, order, tr (dịch/gõ), sr (nói lại), lt (nghe gõ).
 * Lời hỏi viết bằng tiếng Việt vì nghĩa trong dữ liệu là tiếng Việt.
 */
import { pick, seededRandom, shuffle } from "./random"

export const SKILLS = Object.freeze(["listening", "speaking", "reading", "writing"])
export const LESSONS_PER_UNIT = 8
export const UNIT_TEST_INDEX = LESSONS_PER_UNIT
const UNIT_TEST_SIZE = 10

const LANG_VN = { en: "tiếng Anh", zh: "tiếng Trung", ja: "tiếng Nhật" }

const display = (lang, s) =>
  lang === "en"
    ? s
        .replace(/\s+([.,!?;:])/g, "$1")
        .replace(/\s+/g, " ")
        .trim()
    : s.replace(/\s+/g, "")

const tokens = (s) => {
  const t = []
  for (const w of s.trim().split(/\s+/)) {
    if (/^[.,!?;:。、，！？」]+$/.test(w) && t.length) t[t.length - 1] += w
    else t.push(w)
  }
  return t
}

/** Đọc một chuỗi unit thành { words, grammar, examples }. */
export const parseUnit = (lang, raw) => {
  const [vocab, gram] = raw.split("@")
  const words = vocab.split(";").map((x) => {
    const f = x.split("|")
    return f.length >= 3 ? { w: f[0], r: f[1], m: f[2] } : { w: f[0], r: "", m: f[1] }
  })
  const [name, explain, ...ex] = gram.split("|")
  const examples = ex.map((x) => {
    const [source, vi] = x.split("=")
    const m = source.match(/\{([^}]*)\}/)
    const opts = m[1].split("/")
    const pre = source.slice(0, m.index)
    const post = source.slice(m.index + m[0].length)
    const make = (o) => display(lang, pre + o + post)
    const full = (pre + opts[0] + post).replace(/\s+/g, " ").trim()
    return {
      opts,
      full,
      disp: make(opts[0]),
      alt: opts.slice(1).map(make),
      blank: display(lang, `${pre} ＿＿＿ ${post}`),
      vi,
      tok: tokens(full),
      bad: opts[1].split(" ")[0],
    }
  })
  return { words, grammar: { name, explain }, examples }
}

/** Từ kèm cách đọc, ví dụ "你好 (nǐ hǎo)". */
export const wordLabel = (x) => (x.r ? `${x.w} (${x.r})` : x.w)

/** Các unit của một cấp, đã đọc sẵn. `names` là tên 20 unit của cấp đó. */
export const parseLevel = (lang, rawUnits, names = []) =>
  rawUnits.map((raw, i) => ({ index: i, name: names[i] || `Unit ${i + 1}`, ...parseUnit(lang, raw) }))

const buildPool = (units) => ({
  words: [...new Map(units.flatMap((u) => u.words).map((x) => [x.w, x])).values()],
  examples: units.flatMap((u) => u.examples),
  grammars: units.map((u) => u.grammar),
})

/** 8 bài của một unit (c6build). Kết quả cố định theo ngôn ngữ, cấp và số thứ tự unit. */
export const buildUnitLessons = (lang, level, units, unitIndex) => {
  const unit = units[unitIndex]
  const pool = buildPool(units)
  const rand = seededRandom(lang + level + unitIndex)
  const { words: W, grammar: G, examples: E } = unit

  const otherWords = (k, n = 2) =>
    pick(
      pool.words.filter((x) => x.w !== W[k].w),
      n,
      rand,
    )
  const otherMeanings = (k, n = 2) =>
    pick(
      [...new Set(pool.words.map((x) => x.m))].filter((m) => m !== W[k].m),
      n,
      rand,
    )
  const otherExample = () =>
    pick(
      pool.examples.filter((e) => e.disp !== E[0].disp && e.disp !== E[1].disp),
      1,
      rand,
    )[0]
  const otherGrammars = (n) =>
    pick(
      pool.grammars.filter((g) => g.name !== G.name),
      n,
      rand,
    )

  const match = (ks) => ({ t: "match", p: ks.map((k) => [W[k].w, W[k].m]), sk: "vocab" })
  const listenWord = (k) => ({
    t: "ls",
    say: W[k].w,
    o: [W[k].w, ...otherWords(k).map((x) => x.w)],
    a: 0,
    sk: "listening",
  })
  const meaningOf = (k, sk = "vocab") => ({
    t: "mc",
    q: `“${wordLabel(W[k])}” nghĩa là gì?`,
    o: [W[k].m, ...otherMeanings(k)],
    a: 0,
    sk,
  })
  const wordFor = (k, sk = "vocab") => ({
    t: "mc",
    q: `Chọn từ có nghĩa “${W[k].m}”`,
    o: [W[k].w, ...otherWords(k).map((x) => x.w)],
    a: 0,
    sk,
  })
  const repeat = (say) => ({ t: "sr", say, sk: "speaking" })
  const fill = (e, sk = "grammar", withAudio = false) => ({
    t: "fill",
    q: `${e.blank}  (${e.vi})`,
    o: e.opts,
    a: 0,
    ex: `${G.name}: ${G.explain}`,
    sk,
    ...(withAudio ? { say: e.disp } : {}),
  })
  const order = (e) => ({
    t: "order",
    q: e.vi,
    a: e.tok.join(" "),
    x: e.tok.includes(e.bad) ? [] : [e.bad],
    sk: "writing",
  })
  const accepted = (x) => {
    const a = [x.w]
    if (x.r) {
      a.push(x.r)
      if (lang === "zh") a.push(x.r.replace(/\s+/g, ""))
    }
    return a
  }
  const hint = { en: "", zh: " (gõ chữ Hán hoặc pinyin)", ja: " (gõ kanji hoặc hiragana)" }[lang]
  const translate = (k) => ({
    t: "tr",
    q: `Viết bằng ${LANG_VN[lang]}: “${W[k].m}”${hint}`,
    acc: accepted(W[k]),
    sk: "writing",
  })

  const sep = lang === "en" ? " " : ""
  const passage = E[0].disp + sep + E[1].disp
  const oe = otherExample() || E[0]

  const lessons = [
    [
      match([0, 1, 2, 3]),
      listenWord(0),
      listenWord(1),
      {
        t: "mc",
        say: W[2].w,
        q: "Từ bạn vừa nghe nghĩa là gì?",
        o: [W[2].m, ...otherMeanings(2)],
        a: 0,
        sk: "listening",
      },
      listenWord(4),
      listenWord(5),
    ],
    [
      { t: "ls", say: E[0].disp, o: [E[0].disp, ...E[0].alt], a: 0, sk: "listening" },
      fill(E[0], "listening", true),
      {
        t: "mc",
        say: E[1].disp,
        q: "Câu bạn vừa nghe có nghĩa là?",
        o: [E[1].vi, E[0].vi, oe.vi],
        a: 0,
        sk: "listening",
      },
      { t: "ls", say: E[1].disp, o: [E[1].disp, ...E[1].alt], a: 0, sk: "listening" },
      { t: "tf", q: `Câu “${E[1].disp}” nghĩa là: ${E[0].vi}`, a: false, ex: `Nghĩa đúng: ${E[1].vi}`, sk: "grammar" },
    ],
    [repeat(W[0].w), wordFor(1), repeat(W[1].w), repeat(W[2].w), match([2, 3, 4, 5]), repeat(W[5].w)],
    [
      fill(E[1]),
      repeat(E[0].disp),
      { t: "mc", q: `Câu nào dùng đúng “${G.name}”?`, o: [E[0].disp, ...E[0].alt], a: 0, ex: G.explain, sk: "grammar" },
      repeat(E[1].disp),
    ],
    [
      meaningOf(3, "reading"),
      meaningOf(4, "reading"),
      { t: "tf", q: `“${wordLabel(W[5])}” nghĩa là “${W[5].m}”.`, a: true, sk: "reading" },
      {
        t: "tf",
        q: `“${wordLabel(W[0])}” nghĩa là “${otherMeanings(0, 1)[0]}”.`,
        a: false,
        ex: `“${W[0].w}” = ${W[0].m}`,
        sk: "reading",
      },
      match([0, 1, 4, 5]),
    ],
    [
      {
        t: "rd",
        p: passage,
        q: `Câu nào có nghĩa: “${E[1].vi}”?`,
        o: [E[1].disp, E[0].disp, oe.disp],
        a: 0,
        sk: "reading",
      },
      {
        t: "rd",
        p: passage,
        q: "Đoạn văn luyện cấu trúc ngữ pháp nào?",
        o: [G.name, ...otherGrammars(2).map((g) => g.name)],
        a: 0,
        sk: "reading",
      },
      { t: "tf", q: `“${E[0].disp}” nghĩa là: ${E[0].vi}`, a: true, sk: "reading" },
      {
        t: "mc",
        q: `Cách dùng của “${G.name}”?`,
        o: [G.explain, ...otherGrammars(2).map((g) => g.explain)],
        a: 0,
        sk: "grammar",
      },
    ],
    [translate(0), wordFor(1, "writing"), translate(2), translate(3), wordFor(4, "writing")],
    [
      order(E[0]),
      fill(E[0], "writing"),
      order(E[1]),
      lang === "en"
        ? { t: "tr", q: `Dịch sang tiếng Anh: “${E[1].vi}”`, acc: [E[1].disp, E[1].full], sk: "writing" }
        : {
            t: "mc",
            q: `Câu nào là bản dịch đúng của “${E[1].vi}”?`,
            o: [E[1].disp, ...E[1].alt],
            a: 0,
            sk: "writing",
          },
    ],
  ]

  return lessons.map((questions, i) => ({
    index: i,
    skill: SKILLS[i >> 1],
    focus: i % 2 ? "grammar" : "vocab",
    questions,
  }))
}

/** Bài tổng kết unit: mỗi bài lấy 1 câu, thêm câu ngẫu nhiên cho đủ 10 (giống nút thứ 9 của prototype). */
export const buildUnitTest = (lessons, rand = Math.random) => {
  const per = lessons.map((l) => shuffle(l.questions, rand))
  const extra = shuffle(
    per.flatMap((a) => a.slice(1)),
    rand,
  ).slice(0, Math.max(2, UNIT_TEST_SIZE - per.length))
  return shuffle([...per.map((a) => a[0]), ...extra], rand)
}

/** Gắn kỹ năng của bài vào từng câu để màn kết quả chia điểm theo kỹ năng. */
const tagSkill = (lesson) => lesson.questions.map((q) => ({ ...q, group: lesson.skill }))

/** Lấy lần lượt từng nhóm cho tới khi đủ `count` câu hoặc hết câu. */
const roundRobin = (groups, count) => {
  const left = groups.filter((g) => g.length).map((g) => [...g])
  const out = []
  for (let k = 0; out.length < count && left.some((g) => g.length); k += 1) {
    const g = left[k % left.length]
    if (g.length) out.push(g.pop())
  }
  return out
}

/**
 * Đề thi nhảy unit (jumpIds, 215-thi-nhay-unit.js): 25 câu, mỗi kỹ năng một số câu cố định,
 * trộn đều từ mọi unit bị bỏ qua. `lessonsOf(level, unit)` trả 8 bài của unit đó.
 */
export const buildJumpTest = (skipped, lessonsOf, perSkill, rand = Math.random) => {
  const lessons = skipped.map(({ level, unit }) => lessonsOf(level, unit))
  const picked = perSkill.flatMap((count, sk) =>
    roundRobin(
      shuffle(
        lessons.map((ls) => shuffle([...tagSkill(ls[sk * 2]), ...tagSkill(ls[sk * 2 + 1])], rand)),
        rand,
      ),
      count,
    ),
  )
  return shuffle(picked, rand)
}

/** Đề Challenge (act "challenge"): `count` câu của cả cấp, lấy xoay vòng theo kỹ năng. */
export const buildChallenge = (levelLessons, count, rand = Math.random) => {
  const bySkill = SKILLS.map((skill) =>
    shuffle(
      levelLessons
        .flat()
        .filter((l) => l.skill === skill)
        .flatMap(tagSkill),
      rand,
    ),
  )
  return roundRobin(bySkill, count)
}

/** Từ của một chủ đề. Tiếng Anh không có cột "đọc" (topWords của prototype). */
export const parseTopicWords = (lang, raw) =>
  raw.split(";").map((x) => {
    const p = x.split("|")
    return lang === "en" ? { w: p[0], r: "", m: p[1] } : { w: p[0], r: p[1], m: p[2] }
  })

/** 2 bài của một chủ đề (topicLessons của prototype, `2-chu-de/018-…`). */
export const buildTopicLessons = (lang, words) =>
  [0, 1].map((k) => {
    const i0 = k * 4
    const a = words.slice(i0, i0 + 4)
    const opts = (i, f) => [f(words[i % 8]), f(words[(i + 1) % 8]), f(words[(i + 3) % 8])]
    const tfWord = a[k ? 0 : 1]
    const tfMeaning = k ? words[(i0 + 5) % 8].m : tfWord.m
    return {
      index: k,
      questions: [
        { t: "mc", q: `“${a[0].m}” trong ${LANG_VN[lang]} là?`, o: opts(i0, wordLabel), a: 0, sk: "vocab" },
        { t: "mc", q: `“${wordLabel(a[1])}” nghĩa là gì?`, o: opts(i0 + 1, (x) => x.m), a: 0, sk: "vocab" },
        { t: "match", p: a.map((x) => [x.w, x.m]) },
        { t: "ls", say: a[2].w, o: opts(i0 + 2, (x) => x.w), a: 0 },
        {
          t: "lt",
          say: a[3].w,
          acc: [a[3].w, ...(a[3].r ? [a[3].r] : [])],
          ex: a[3].r ? `Có thể gõ “${a[3].w}” hoặc “${a[3].r}”.` : "",
        },
        { t: "tf", q: `“${wordLabel(tfWord)}” nghĩa là “${tfMeaning}”.`, a: !k, ex: `“${tfWord.w}” = ${tfWord.m}` },
        { t: "sr", say: a[k ? 2 : 0].w },
      ],
    }
  })
