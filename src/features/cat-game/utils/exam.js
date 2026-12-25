/**
 * Logic của phòng thi thử. Port từ prototype `5-luyen-de/chung/076-phong-thi-thu.js`
 * (xBuild, xLab, xPts, xReport, xAudioRun). Chỉ chạy trong phiên, không lưu và không gọi API.
 *
 * Câu trả lời lưu theo id câu: số (chỉ số đáp án) hoặc chuỗi (điền từ, bài viết).
 */

/** Phần chấm được tự động. */
export const isObjective = (sec) => sec.type === "listen" || sec.type === "read"

const fill = (s, a, b) =>
  String(s || "")
    .replace(/\{a\}/g, a ?? "")
    .replace(/\{b\}/g, b ?? "")

/**
 * Các câu của từng phần thi, đã đánh số. Đề có `numCont` đánh số liên tục qua các phần (TOEIC, HSK);
 * đề khác bắt đầu lại từ 1 ở mỗi phần.
 */
export const buildExam = (exam) => {
  let n = 0
  return exam.secs.map((sec, si) => {
    if (!exam.numCont) n = 0
    const items = []
    if (sec.type === "write") {
      ;(sec.parts || []).forEach((p, pi) => items.push({ id: `${sec.id}.${pi}`, n: pi + 1, si, pi, w: p.w, p }))
    } else if (sec.type === "speak") {
      ;(sec.sp || []).forEach((sp, i) => items.push({ id: `${sec.id}.${i}`, n: i + 1, si, pi: 0, sp }))
    } else {
      ;(sec.parts || []).forEach((p, pi) =>
        (p.blocks || []).forEach((b, bi) =>
          b.qs.forEach((q, qi) => {
            n += 1
            items.push({ id: `${sec.id}.${pi}.${bi}.${qi}`, n, si, pi, bi, qi, q, b, p })
          }),
        ),
      )
    }
    return { sec, items }
  })
}

/** Thay {a}–{b} bằng số câu đầu và cuối của phần hoặc khối. */
export const fillRange = (text, items) => fill(text, items[0]?.n, items[items.length - 1]?.n)

/** Số lựa chọn của một câu khách quan (0 với câu điền). */
export const optionCount = (item) => {
  const { q } = item
  if (q.t === "gap") return 0
  if (q.t === "tf") return 2
  if (q.t === "tfng") return 3
  if (q.t === "sel") return item.b.opts.length
  return (q.o || []).length
}

/** Nhãn của lựa chọn thứ k, theo kiểu phiếu trả lời của từng kỳ thi (xLab). */
export const optionLabel = (exam, item, k) => {
  const { q } = item
  if (q.t === "tf") return ["√", "×"][k]
  if (q.t === "tfng") return ["TRUE", "FALSE", "NOT GIVEN"][k]
  if (q.t === "sel") return item.b.ol[k]
  if (exam.sheet === "jlpt") return String(k + 1)
  return "ABCDEFGH"[k]
}

const normGap = (v) =>
  String(v)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.。]$/, "")

export const hasAnswer = (v) => v !== undefined && v !== null && v !== ""

/** Câu đúng hay sai (xPts với các dạng có trong bộ đề tự soạn). */
export const isCorrect = (item, v) => {
  const { q } = item
  if (!hasAnswer(v)) return false
  if (q.t === "gap") return q.a.map((x) => String(x).toLowerCase()).includes(normGap(v))
  return Number(v) === q.a
}

/** Đáp án đúng để hiện khi xem lại. */
export const correctText = (exam, item) => {
  const { q } = item
  if (q.t === "gap") return q.a[0]
  const label = optionLabel(exam, item, q.a)
  if (q.t === "tf" || q.t === "tfng") return label
  if (q.t === "sel") return `${label}. ${item.b.opts[q.a]}`
  return `${label}. ${q.o[q.a]}`
}

/** Câu trả lời của thí sinh để hiện khi xem lại. */
export const answerText = (exam, item, v) => {
  if (!hasAnswer(v)) return ""
  const { q } = item
  if (q.t === "gap") return String(v)
  const label = optionLabel(exam, item, Number(v))
  if (q.t === "tf" || q.t === "tfng") return label
  if (q.t === "sel") return `${label}. ${item.b.opts[Number(v)]}`
  return `${label}. ${q.o[Number(v)]}`
}

/** Đếm từ của bài viết: tiếng Anh theo từ, tiếng Trung/Nhật theo chữ (xWc). */
export const countExamWords = (text, lang) =>
  lang === "en"
    ? (
        String(text || "")
          .trim()
          .match(/[A-Za-z0-9'’-]+/g) || []
      ).length
    : String(text || "").replace(/\s/g, "").length

const IELTS_LISTENING = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [32, 7.5],
  [30, 7],
  [26, 6.5],
  [23, 6],
  [18, 5.5],
  [16, 5],
  [13, 4.5],
  [10, 4],
  [8, 3.5],
  [6, 3],
  [4, 2.5],
  [2, 2],
  [1, 1],
  [0, 0],
]
const IELTS_READING = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [33, 7.5],
  [30, 7],
  [27, 6.5],
  [23, 6],
  [19, 5.5],
  [15, 5],
  [13, 4.5],
  [10, 4],
  [8, 3.5],
  [6, 3],
  [4, 2.5],
  [2, 2],
  [1, 1],
  [0, 0],
]
const band = (ok, n, table) => {
  const raw = Math.round((ok / Math.max(1, n)) * 40)
  return table.find(([min]) => raw >= min)[1]
}

/**
 * Bảng điểm sau khi nộp. `selected` là chỉ số các phần đã thi.
 * Trả về { sections: [{ sec, ok, n, items }], rows: [{ name, value, max }], total?, max?, pass? }.
 * Quy đổi theo đúng prototype: IELTS ra band (bảng 40 câu), TOEIC ra 5–495 mỗi kỹ năng,
 * HSK/JLPT theo `exam.pass` (điểm phần, điểm sàn, tổng điểm đỗ). Phần viết và nói không chấm.
 */
export const buildReport = (exam, built, selected, answers) => {
  const cat = {}
  const sections = selected.map((si) => {
    const { sec, items } = built[si]
    if (!isObjective(sec)) return { sec, si, graded: false, items }
    let ok = 0
    items.forEach((item) => {
      const good = isCorrect(item, answers[item.id])
      if (good) ok += 1
      const key = item.p.sc || sec.sc
      cat[key] = cat[key] || { ok: 0, n: 0 }
      cat[key].ok += good ? 1 : 0
      cat[key].n += 1
    })
    return { sec, si, graded: true, ok, n: items.length, items }
  })

  const full = selected.length === exam.secs.length
  const report = { sections, rows: [], full }

  if (exam.id === "ielts") {
    const b = {}
    if (cat.L) b.L = band(cat.L.ok, cat.L.n, IELTS_LISTENING)
    if (cat.R) b.R = band(cat.R.ok, cat.R.n, IELTS_READING)
    report.rows = [
      ["Listening", b.L],
      ["Reading", b.R],
    ]
      .filter(([, v]) => v !== undefined)
      .map(([name, v]) => ({ name, value: v.toFixed(1), max: "9.0" }))
  } else if (exam.id === "toeic") {
    const scaled = (c) => (c ? Math.max(5, Math.min(495, 5 + Math.round((c.ok / c.n) * 98) * 5)) : null)
    const l = scaled(cat.L)
    const r = scaled(cat.R)
    report.rows = [
      ["Listening", l],
      ["Reading", r],
    ]
      .filter(([, v]) => v !== null)
      .map(([name, value]) => ({ name, value, max: 495 }))
    report.total = (l || 0) + (r || 0)
    report.max = 990
  } else if (exam.pass) {
    let total = 0
    let ok = true
    report.rows = exam.pass.parts
      .filter(([key]) => cat[key])
      .map(([key, name, max, min]) => {
        const value = Math.round((cat[key].ok / cat[key].n) * max)
        total += value
        if (value < min) ok = false
        return { name, value, max, min }
      })
    report.total = total
    report.max = exam.pass.max
    report.passTotal = exam.pass.tot
    report.pass = full ? ok && total >= exam.pass.tot : null
  }
  return report
}

const NUMBER_CALL = { en: (n) => `Number ${n}.`, ja: (n) => `${n}ばん。`, zh: (n) => `第${n}题。` }
const SPOKEN_OPTION = { en: ["A", "B", "C", "D"], ja: ["いち", "に", "さん", "よん"], zh: ["A", "B", "C", "D"] }

/**
 * Kịch bản đọc của một phần nghe: danh sách bước { text, pause (ms sau khi đọc), qid }.
 * Theo xAudioRun: lời dẫn của phần, đoạn hội thoại (lặp `rep` lần), số câu, câu hỏi và lựa chọn đọc to.
 */
export const listeningScript = (exam, part, partItems) => {
  const lang = exam.lang
  const rep = exam.rep || 1
  const steps = []
  const say = (text, qid, pause = 0) =>
    steps.push({ text: lang === "zh" ? String(text).replace(/\s+/g, "") : text, qid, pause })
  if (part.dir) say(fillRange(part.dir, partItems), null, (part.prev || 0) * 1000)
  ;(part.blocks || []).forEach((block, bi) => {
    const items = partItems.filter((it) => it.bi === bi)
    if (block.au) {
      const first = items[0]
      if (block.ask)
        say(
          lang === "en"
            ? `Questions ${first.n} to ${items[items.length - 1].n} refer to the following ${part.n === "Part 3" ? "conversation" : "talk"}.`
            : NUMBER_CALL[lang](first.n),
          first.id,
        )
      for (let r = 0; r < rep; r += 1)
        block.au.forEach(([, t], i) => say(t, first.id, i === block.au.length - 1 && r < rep - 1 ? 1200 : 0))
      if (block.ask) items.forEach((it) => say(`${it.n}. ${it.q.q}`, it.id, 5000))
      else if (steps.length) steps[steps.length - 1].pause += 3000
      return
    }
    items.forEach((it) => {
      const { q } = it
      say(NUMBER_CALL[lang](it.n), it.id)
      if (q.pre) say(q.pre, it.id)
      for (let r = 0; r < rep; r += 1) {
        ;(q.au || []).forEach(([, t]) => say(t, it.id))
        if (q.qa) say(q.qa, it.id)
        if (q.t === "spk") q.o.forEach((o, k) => say(`${SPOKEN_OPTION[lang][k]}. ${o}`, it.id))
        if (r < rep - 1) steps[steps.length - 1].pause += 1500
      }
      steps[steps.length - 1].pause += q.t === "spk" ? 3500 : 4500
    })
  })
  return steps
}

/** Lời thoại của một phần nghe, để hiện ở chế độ luyện tập. */
export const transcriptLines = (exam, part) => {
  const lines = []
  ;(part.blocks || []).forEach((b) => {
    ;(b.au || []).forEach(([who, t]) => lines.push([who, t]))
    b.qs.forEach((q) => {
      if (q.pre) lines.push(["N", q.pre])
      ;(q.au || []).forEach((a) => lines.push(a))
      if (q.t === "spk") q.o.forEach((o, i) => lines.push(["N", `${SPOKEN_OPTION[exam.lang][i]}. ${o}`]))
    })
  })
  return lines
}

export const SPEAKER_NAMES = { N: "Narrator", M: "Man", W: "Woman", X: "Examiner" }
