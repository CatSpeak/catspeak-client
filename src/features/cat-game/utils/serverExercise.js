/**
 * Đổi câu hỏi của server (ExerciseDto, CatLearnService.MapExerciseWithoutAnswer) sang dạng câu hỏi của FE
 * (utils/curriculum.js) để dùng lại các component trong components/exercises, và đổi câu trả lời theo chiều ngược lại
 * (CatLearnService.EvaluateExercise). Server không gửi đáp án trước; đáp án đúng chỉ có sau khi chấm.
 *
 *   multiple_choice, fill_blank, fill, pinyin_kana   → mc / fill   { optionId }
 *   listen_select                                    → ls          { optionId }    (nghe `targetText`)
 *   read_answer                                      → rd          { optionId }    (đọc `passage`)
 *   true_false                                       → tf          { value }
 *   matching                                         → match       { pairs: [[leftId, rightId]] }
 *   word_order                                       → order       { tokenIds }
 *   listen_type                                      → lt          { text }
 *   speak_repeat, speak_answer                       → sr          { transcript } hoặc { skipped: true }
 *   stroke_writing                                   → stroke      { strokesCorrect, mistakes }
 *
 * Câu nghe đọc `targetText` bằng giọng của trình duyệt, như mobile làm khi không có file: file `promptAudioUrl` ở CDN
 * ngoài chưa có trong CSP. Câu nghe không có `targetText` thì không nghe được nên bị bỏ khỏi bài, như câu thiếu
 * lựa chọn. Câu nói chỉ có ở server mới được bỏ qua (khi không dùng được micro): server không trừ Tim.
 */
const CHOICE = { multiple_choice: "mc", fill_blank: "fill", fill: "fill", pinyin_kana: "mc", read_answer: "rd" }

const listOf = (value) => (Array.isArray(value) ? value : [])

/** Câu chọn đáp án: `o` là chữ để hiện, `ids` là id gửi lên server, cùng thứ tự. */
const choice = (base, t, options) =>
  options.length ? { ...base, t, o: options.map((o) => o.text), ids: options.map((o) => o.id) } : null

/** Câu hỏi của FE, hoặc null nếu thiếu dữ liệu để hiện. `id` là exerciseId để gửi câu trả lời. */
export const toQuestion = (dto) => {
  const base = { id: dto.exerciseId, sk: dto.skill, q: dto.prompt, server: true }
  const options = listOf(dto.options)
  switch (dto.type) {
    case "listen_select":
      return dto.targetText ? choice({ ...base, say: dto.targetText }, "ls", options) : null
    case "true_false":
      return { ...base, t: "tf" }
    case "matching": {
      const left = listOf(dto.pairs?.left)
      const right = listOf(dto.pairs?.right)
      if (!left.length || left.length !== right.length) return null
      // `p[i]` = [chữ trái thứ i, chữ phải thứ i]; nối trái l với phải r là `pairs[l] = r`, như câu nối của FE.
      return { ...base, t: "match", p: left.map((l, i) => [l.text, right[i].text]), left, right }
    }
    case "word_order": {
      const tokens = listOf(dto.tokens)
      if (!tokens.length) return null
      return { ...base, t: "order", words: tokens.map((x) => x.text), tokenIds: tokens.map((x) => x.id) }
    }
    case "listen_type":
      return dto.targetText ? { ...base, t: "lt", say: dto.targetText } : null
    case "speak_repeat":
    case "speak_answer":
      return { ...base, t: "sr", say: dto.targetText || "" }
    case "stroke_writing":
      return dto.strokeChar?.char
        ? { ...base, t: "stroke", char: dto.strokeChar.char, variant: dto.strokeChar.variant || "simplified" }
        : null
    default:
      return CHOICE[dto.type] ? choice({ ...base, p: dto.passage || undefined }, CHOICE[dto.type], options) : null
  }
}

/** Câu trả lời gửi lên server, từ câu trả lời của component (xem utils/grade.js). */
export const toAnswer = (item, answer) => {
  const { q } = item
  if (answer.skipped) return { skipped: true }
  switch (q.t) {
    case "tf":
      return { value: answer.sel }
    case "match":
      return { pairs: Object.entries(answer.pairs || {}).map(([l, r]) => [q.left[l].id, q.right[r].id]) }
    case "order":
      return { tokenIds: (answer.picked || []).map((k) => item.tokenIds[k]) }
    case "lt":
      return { text: String(answer.text || "").trim() }
    case "sr":
      return { transcript: answer.text || "" }
    case "stroke":
      return { strokesCorrect: true, mistakes: answer.mistakes }
    default:
      return { optionId: q.ids[answer.sel] }
  }
}

/** Đáp án đúng của câu nối ({ pairs: [[leftId, rightId]] }) theo chỉ số: { chỉ số trái: chỉ số phải }. */
const pairIndexes = (q, pairs) => {
  const leftAt = new Map(q.left.map((x, i) => [x.id, i]))
  const rightAt = new Map(q.right.map((x, i) => [x.id, i]))
  return Object.fromEntries(listOf(pairs).map(([l, r]) => [leftAt.get(l), rightAt.get(r)]))
}

/**
 * Kết quả chấm của server ({ correct, skipped, correctAnswer, explanationVi, score }) theo dạng gradeItem trả về.
 * Câu nói bị bỏ qua có `skipped`: không đúng không sai, server không trừ Tim và không tính vào tổng số câu.
 * `reveal` bổ sung vào câu hỏi những gì chỉ biết sau khi chấm (đáp án đúng để tô màu, lời giải thích).
 */
export const toGraded = (item, result) => {
  const { q } = item
  const key = result.correctAnswer || {}
  const reveal = result.explanationVi ? { ex: result.explanationVi } : {}
  const graded = { ok: Boolean(result.correct), reveal }
  if (result.skipped) return { ...graded, skipped: true, answer: q.say || key.display || "" }
  if (q.t === "tf") return { ...graded, answer: Boolean(key.value), reveal: { ...reveal, a: Boolean(key.value) } }
  if (q.t === "sr") return { ...graded, answer: q.say || key.display || "", score: (result.score ?? 0) / 100 }
  if (q.t === "match")
    return { ...graded, answer: key.display || "", reveal: { ...reveal, k: pairIndexes(q, key.pairs) } }
  if (q.t === "order" || q.t === "lt" || q.t === "stroke") return { ...graded, answer: key.display || key.text || "" }
  const a = q.ids.indexOf(key.optionId)
  return { ...graded, answer: key.display || q.o[a] || "", reveal: { ...reveal, a } }
}

/**
 * Bài chỉ chấm khi nộp (Challenge, Review Challenge): ghép kết quả server (AnswerResultDto[]) vào nhật ký câu đã làm
 * theo exerciseId, để màn kết quả hiện đúng sai và đáp án. `labels` là chữ Đúng / Sai cho câu true_false.
 */
export const mergeSubmitted = (log, answers, labels) => {
  const byId = new Map((answers || []).map((a) => [a.exerciseId, a]))
  const display = (k = {}) => k.display ?? (typeof k.value === "boolean" ? (k.value ? labels.true : labels.false) : "")
  return log.map((entry) => {
    const r = byId.get(entry.id)
    return r ? { ...entry, pending: false, ok: Boolean(r.correct), correct: display(r.correctAnswer) } : entry
  })
}
