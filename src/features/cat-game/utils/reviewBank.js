/**
 * Review Bank (prototype: addReview, activeReview trong 034-mo-khoa-bai-va-level.js; reviewIds trong
 * 054-chon-cau-on.js; phần chấm câu ôn trong 053-phien-lam-bai-va-cham.js).
 * Prototype có kho câu Q với id cố định; client dựng câu từ data mỗi lần, nên một mục ôn giữ bản chụp câu hỏi
 * và id lấy theo nội dung câu để câu sai lần nữa vẫn về cùng một mục.
 */

/** Mục đúng 2 lần liên tiếp thì thành thạo (CFG.masteredAfter). Mỗi lượt ôn 5 mục (CFG.reviewSize). */
export const REVIEW_RULES = Object.freeze({ masteredAfter: 2, size: 5, longGapDays: 7, shortGapDays: 1 })

export const questionId = (q) => JSON.stringify([q.t, q.q ?? "", q.say ?? "", q.p ?? "", q.o ?? "", q.a ?? ""])

/** Câu sai trong bài lộ trình hoặc bài tổng kết thì tạo mục ôn, hoặc làm mục cũ đến hạn lại (BR-011). */
export const addMistake = (bank, q, today) => {
  const id = questionId(q)
  const it = bank[id]
  const next =
    it && !it.m
      ? { ...it, w: it.w + 1, ok: 0, due: today }
      : { q, sk: q.sk, w: 1, ok: 0, due: today, m: false, at: today }
  return { ...bank, [id]: next }
}

/** Chấm một câu trong lượt ôn: đúng thì giãn lịch ôn (1 rồi 7 ngày), đúng đủ 2 lần là thành thạo. */
export const gradeReview = (bank, q, ok, today, addDays) => {
  const id = questionId(q)
  const it = bank[id]
  if (!it || it.m) return bank
  if (!ok) return { ...bank, [id]: { ...it, w: it.w + 1, ok: 0, due: today } }
  const streak = it.ok + 1
  const gap = streak >= 2 ? REVIEW_RULES.longGapDays : REVIEW_RULES.shortGapDays
  return { ...bank, [id]: { ...it, ok: streak, due: addDays(today, gap), m: streak >= REVIEW_RULES.masteredAfter } }
}

/** Các mục chưa thành thạo, kèm id. */
export const activeReview = (bank) =>
  Object.entries(bank)
    .filter(([, it]) => !it.m)
    .map(([id, it]) => ({ id, ...it }))

export const masteredCount = (bank) => Object.values(bank).filter((it) => it.m).length

export const isDue = (it, today) => it.due <= today

/** Số mục cần ôn theo kỹ năng, nhiều nhất trước (Weak areas). */
export const weakAreas = (bank) => {
  const count = {}
  activeReview(bank).forEach((it) => {
    count[it.sk] = (count[it.sk] || 0) + 1
  })
  return Object.entries(count).sort((a, b) => b[1] - a[1])
}

/** Kỹ năng sai nhiều nhất, theo tổng số lần sai (weakest()). */
export const weakestSkill = (bank) => {
  const sum = {}
  activeReview(bank).forEach((it) => {
    sum[it.sk] = (sum[it.sk] || 0) + it.w
  })
  return Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0] || null
}

/**
 * Chọn câu cho một lượt ôn (reviewIds), câu sai nhiều trước:
 * - "review": Review Challenge, ưu tiên mục đến hạn, không có thì lấy mục chưa thành thạo.
 * - "due": chỉ mục đến hạn. "weak": mục của một kỹ năng. "all": mọi mục chưa thành thạo.
 */
export const pickReview = (bank, mode, today, { skill, limit = REVIEW_RULES.size } = {}) => {
  let list = activeReview(bank)
  if (mode === "weak") list = list.filter((it) => it.sk === skill)
  else if (mode === "due" || mode === "review") {
    const due = list.filter((it) => isDue(it, today))
    if (mode === "due" || due.length) list = due
  }
  return [...list]
    .sort((a, b) => b.w - a.w)
    .slice(0, limit)
    .map((it) => it.q)
}
