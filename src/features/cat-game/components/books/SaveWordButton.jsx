import React from "react"
import { Star } from "lucide-react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"

/** Nút sao lưu hoặc bỏ lưu một từ vào "Từ đã lưu" (`store` là kết quả của useSavedWords). */
const SaveWordButton = ({ item, store }) => {
  const t = useLearnText().books.server.cards
  const on = store.isSaved(item.word)
  return (
    <button
      type="button"
      onClick={() => store.toggle(item)}
      aria-pressed={on}
      aria-label={fmt(on ? t.unsave : t.save, { word: item.word })}
      className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-[var(--g-line)]"
    >
      <Star size={20} className={on ? "fill-amber-400 text-amber-400" : "text-[var(--g-muted)]"} aria-hidden="true" />
    </button>
  )
}

export default SaveWordButton
