/**
 * Đổi câu hỏi của server (ExerciseDto, CatLearnService.MapExerciseWithoutAnswer) sang dạng câu hỏi của FE
 * (utils/curriculum.js) để dùng lại các component trong components/exercises, và đổi câu trả lời theo chiều ngược lại
 * (CatLearnService.EvaluateExercise). Server không gửi đáp án trước; đáp án đúng chỉ có sau khi chấm.
 *
 *   multiple_choice, listen_select, fill_blank, fill → mc / fill   { optionId }
 *   true_false                                       → tf          { value }
 *   word_order                                       → order       { tokenIds }
 *   speak_repeat, speak_answer                       → sr          { transcript }  (server chấm 0–100)
 *
 * Chưa làm: listen_type (chỉ có file nghe `promptAudioUrl` ở CDN ngoài, chưa có trong CSP) và stroke_writing.
 * Hai dạng này bị bỏ khỏi bài; seed hiện chưa sinh ra chúng. `tokens` của word_order giả định là [{ id, text }]
 * như `options`, vì seed chưa có câu nào để đối chiếu.
 */
const CHOICE = { multiple_choice: "mc", listen_select: "mc", fill_blank: "fill", fill: "fill" }

const listOf = (value) => (Array.isArray(value) ? value : [])

/** Câu hỏi của FE, hoặc null nếu dạng này chưa làm được. `id` là exerciseId để gửi câu trả lời. */
export const toQuestion = (dto) => {
  const base = { id: dto.exerciseId, sk: dto.skill, q: dto.prompt, server: true }
  if (CHOICE[dto.type]) {
    const options = listOf(dto.options)
    if (!options.length) return null
    return { ...base, t: CHOICE[dto.type], o: options.map((o) => o.text), ids: options.map((o) => o.id) }
  }
  if (dto.type === "true_false") return { ...base, t: "tf" }
  if (dto.type === "word_order") {
    const tokens = listOf(dto.tokens)
    if (!tokens.length) return null
    return { ...base, t: "order", words: tokens.map((x) => x.text), tokenIds: tokens.map((x) => x.id) }
  }
  if ((dto.type === "speak_repeat" || dto.type === "speak_answer") && dto.targetText) {
    return { ...base, t: "sr", say: dto.targetText }
  }
  return null
}

/** Câu trả lời gửi lên server, từ câu trả lời của component (xem utils/grade.js). */
export const toAnswer = (item, answer) => {
  const { q } = item
  switch (q.t) {
    case "tf":
      return { value: answer.sel }
    case "order":
      return { tokenIds: (answer.picked || []).map((k) => item.tokenIds[k]) }
    case "sr":
      return { transcript: answer.text || "" }
    default:
      return { optionId: q.ids[answer.sel] }
  }
}

/**
 * Kết quả chấm của server ({ correct, correctAnswer, explanationVi, score }) theo dạng gradeItem trả về.
 * `reveal` bổ sung vào câu hỏi những gì chỉ biết sau khi chấm (đáp án đúng để tô màu, lời giải thích).
 */
export const toGraded = (item, result) => {
  const { q } = item
  const key = result.correctAnswer || {}
  const reveal = result.explanationVi ? { ex: result.explanationVi } : {}
  const graded = { ok: Boolean(result.correct), reveal }
  if (q.t === "tf") return { ...graded, answer: Boolean(key.value), reveal: { ...reveal, a: Boolean(key.value) } }
  if (q.t === "sr") return { ...graded, answer: q.say, score: (result.score ?? 0) / 100 }
  if (q.t === "order") return { ...graded, answer: key.display || "" }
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
