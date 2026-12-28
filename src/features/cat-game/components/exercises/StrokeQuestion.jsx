import React from "react"
import { useGetCharStrokesQuery } from "../../api/catGameApi"
import useLearnText from "../../hooks/useLearnText"
import StrokeBoard from "../writing/StrokeBoard"
import ServerErrorCard from "../ServerErrorCard"
import LoadState from "../LoadState"
import { TEXT_MUTED, TEXT_STRONG } from "../ui"

/**
 * stroke (stroke_writing của server): viết một chữ theo thứ tự nét trên bảng của trang Viết chữ (Xem nét → Tô theo
 * mẫu → Viết nhớ). Viết xong ở bước Viết nhớ mới có câu trả lời `{ mistakes }`; server chấm đúng khi sai tối đa 2 nét.
 * Chữ không có dữ liệu nét (404) thì báo, và câu này không trả lời được.
 */
const StrokeQuestion = ({ item, lang, onAnswer, checked }) => {
  const { q } = item
  const t = useLearnText().writing.server
  const strokes = useGetCharStrokesQuery({ char: q.char, variant: q.variant })
  const onDone = (step, mistakes) => {
    if (step === "recall" && !checked) onAnswer({ mistakes })
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {q.q && <p className={`self-stretch text-lg font-semibold ${TEXT_STRONG}`}>{q.q}</p>}
      <span className={`text-5xl leading-none ${TEXT_STRONG}`} lang={lang}>
        {q.char}
      </span>
      {strokes.isError ? (
        strokes.error?.status === 404 ? (
          <p className={`py-8 text-center text-sm ${TEXT_MUTED}`}>{t.noStrokes}</p>
        ) : (
          <ServerErrorCard error={strokes.error} onRetry={strokes.refetch} />
        )
      ) : !strokes.data ? (
        <LoadState />
      ) : (
        <StrokeBoard
          key={q.char}
          char={q.char}
          gridSize={strokes.data.gridSize}
          outlines={strokes.data.outlines}
          medians={strokes.data.medians}
          onDone={onDone}
        />
      )}
    </div>
  )
}

export default StrokeQuestion
