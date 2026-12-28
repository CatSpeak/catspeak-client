/** Thời lượng hoặc số mục của một phần, để hiện ở danh sách đề và phòng chờ. */
export const sectionSummary = (sec, items, ex, fmt) => {
  if (sec.type === "write") return fmt(ex.writeTasks, { count: items.length })
  if (sec.type === "speak") return fmt(ex.speakPrompts, { count: items.length })
  const time = sec.time ? fmt(ex.minutes, { count: Math.round(sec.time / 60) }) : ex.byAudio
  return `${fmt(ex.questions, { count: items.length })} · ${time}`
}
