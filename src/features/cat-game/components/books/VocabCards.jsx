import React, { useState } from "react"
import { ChevronLeft, ChevronRight, Layers } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useSavedWords from "../../hooks/useSavedWords"
import SpeakButton from "../SpeakButton"
import SaveWordButton from "./SaveWordButton"

/**
 * Học từ vựng của một phần giáo trình bằng thẻ (mobile: VocabCardsScreen, prototype "Học N từ bằng thẻ"): mỗi thẻ một
 * từ, có đọc mẫu; bấm thẻ để lật xem nghĩa. "Ẩn nghĩa" để tự nhớ trước khi lật. Hết thẻ thì báo đã xong, cho học lại.
 * Chỉ ôn trong phiên, không lưu gì lên server. Nút sao lưu từ vào "Từ đã lưu" của bộ sách `bookId` (useSavedWords).
 * `label` thay chữ của nút mở, ví dụ khi ôn chính danh sách từ đã lưu.
 */
const VocabCards = ({ lang, title, words, bookId, label }) => {
  const t = useLearnText().books.server.cards
  const store = useSavedWords(bookId)
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [hideMeaning, setHideMeaning] = useState(true)
  const [revealed, setRevealed] = useState(false)
  const card = words[index]
  const goTo = (n) => {
    setIndex(n)
    setRevealed(false)
  }
  const close = () => {
    setOpen(false)
    goTo(0)
  }
  const shown = revealed || !hideMeaning

  return (
    <>
      <button type="button" className="g-btn w-full" onClick={() => setOpen(true)}>
        <Layers size={18} aria-hidden="true" />
        {label || fmt(t.open, { n: words.length })}
      </button>
      {open && (
        <Modal
          open
          onClose={close}
          title={title}
          className="cs-game max-w-sm rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
          bodyClassName="px-5 pb-5"
          fullScreenOnMobile={false}
        >
          {card ? (
            <div className="flex flex-col gap-3">
              <p className="text-center text-xs text-[var(--g-muted)] tabular-nums">
                {fmt(t.progress, { n: index + 1, total: words.length })}
              </p>
              <button
                type="button"
                onClick={() => setRevealed((r) => !r)}
                aria-label={shown ? card.word : fmt(t.flip, { word: card.word })}
                className="flex min-h-44 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[var(--g-line)] bg-[var(--g-chip)] p-4 text-center hover:border-[var(--g-red)]"
              >
                <span className="g-display text-3xl font-extrabold" lang={lang}>
                  {card.word}
                </span>
                {card.reading && (
                  <span className="text-sm text-[var(--g-muted)]" lang={lang}>
                    {card.reading}
                  </span>
                )}
                <span className="mt-2 text-base">{shown ? card.meaningVi : t.tapToFlip}</span>
              </button>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={hideMeaning} onChange={(e) => setHideMeaning(e.target.checked)} />
                  {t.hideMeaning}
                </label>
                <span className="flex items-center gap-1">
                  <SaveWordButton item={card} store={store} />
                  <SpeakButton text={card.word} lang={lang} />
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="g-btn is-ghost" onClick={() => goTo(index - 1)} disabled={index === 0}>
                  <ChevronLeft size={18} aria-hidden="true" />
                  {t.prev}
                </button>
                <button type="button" className="g-btn" onClick={() => goTo(index + 1)} data-autofocus>
                  {t.next}
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 text-center">
              <p className="g-display text-2xl font-extrabold">{fmt(t.done, { n: words.length })}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="g-btn is-ghost" onClick={() => goTo(0)}>
                  {t.again}
                </button>
                <button type="button" className="g-btn" onClick={close} data-autofocus>
                  {t.close}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}

export default VocabCards
