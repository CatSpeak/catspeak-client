import React from "react"
import Checkbox from "@/shared/components/ui/inputs/Checkbox"
import LearnStateBadge from "../vocabulary-notebook/LearnStateBadge"

const LINK_BTN =
  "text-sm font-semibold text-cath-red-700 dark:text-red-400 hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline"

/** Bảng chọn từ để ôn: lượt ôn gồm đúng các từ đã chọn, phải chọn ít nhất 1 từ mới bắt đầu được. */
const ReviewWordPicker = ({ words, selectedIds, onToggle, onSelectAll, onClear }) => {
  const selectedCount = words.filter((w) => selectedIds.has(w.id)).length

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border dark:border-darkBorder bg-white dark:bg-[#1A1A1A] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#111827] dark:text-white">Chọn từ để ôn</h2>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500 dark:text-neutral-400">
            Đã chọn {selectedCount}/{words.length}
          </span>
          <button
            type="button"
            className={LINK_BTN}
            onClick={onSelectAll}
            disabled={!words.length || selectedCount === words.length}
          >
            Chọn tất cả
          </button>
          <button type="button" className={LINK_BTN} onClick={onClear} disabled={!selectedCount}>
            Bỏ chọn
          </button>
        </div>
      </div>

      <p className="text-sm text-gray-500 dark:text-neutral-400">
        {selectedCount
          ? `Lượt ôn gồm ${selectedCount} từ đã chọn.`
          : "Chọn ít nhất 1 từ để bắt đầu ôn tập."}
      </p>

      {words.length ? (
        <ul className="max-h-80 overflow-y-auto divide-y divide-border dark:divide-darkBorder rounded-xl border border-border dark:border-darkBorder">
          {words.map((w) => {
            const checked = selectedIds.has(w.id)
            return (
              <li key={w.id} className="flex items-center gap-3 px-3 py-2">
                <Checkbox
                  checked={checked}
                  onChange={() => onToggle(w.id)}
                  aria-label={`Chọn "${w.word}"`}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onToggle(w.id)}
                  className="flex min-w-0 flex-1 items-baseline gap-2 text-left cursor-pointer"
                >
                  <span className="shrink-0 font-semibold text-[#111827] dark:text-white">{w.word}</span>
                  {w.pos && <span className="shrink-0 text-xs italic text-gray-500 dark:text-neutral-400">{w.pos}</span>}
                  <span className="truncate text-sm text-gray-600 dark:text-neutral-300">{w.meaning}</span>
                </button>
                <LearnStateBadge state={w.learnState} />
                {w.scriptName && (
                  <span className="hidden shrink-0 text-xs text-gray-400 dark:text-neutral-500 sm:inline">
                    {w.scriptName}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-gray-500 dark:text-neutral-400">Chưa có từ nào phù hợp với chế độ này.</p>
      )}
    </section>
  )
}

export default ReviewWordPicker
