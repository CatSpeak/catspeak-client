import React from "react"
import { RotateCcw } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"

/** Kết quả cuối lượt: WPM, độ chính xác, số câu đã bỏ qua. */
const ReviewSummary = ({ result, saveStats, onBack, onAgain }) => (
  <section className="w-full max-w-xl mx-auto flex flex-col items-center gap-5 rounded-2xl border border-border dark:border-darkBorder bg-white dark:bg-[#1A1A1A] px-6 py-10 text-center">
    <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-neutral-400">
      Hoàn thành lượt ôn
    </span>
    
    <p className="text-6xl font-bold text-[#111827] dark:text-white">
      {result.wpm} <small className="text-lg font-medium text-gray-500 dark:text-neutral-400">WPM</small>
    </p>
    
    <p className="text-base text-gray-600 dark:text-neutral-300">
      Chính xác {result.accuracy}% · {result.items} câu
      {result.skipped > 0 && ` · bỏ qua ${result.skipped} câu`}
    </p>

    {/* Kết quả đã vào lịch ôn chưa (POST /vocabulary-state/review) */}
    {saveStats?.failed > 0 ? (
      <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
        Chưa lưu được {saveStats.failed} kết quả, lịch ôn của các từ đó chưa được cập nhật.
      </p>
    ) : saveStats?.saved > 0 ? (
      <p className="text-sm text-gray-500 dark:text-neutral-400">
        Đã lưu kết quả {saveStats.saved} từ vào lịch ôn.
      </p>
    ) : null}
    
    <div className="flex flex-wrap items-center justify-center gap-3">
      <PillButton variant="secondary" onClick={onBack}>
        Chọn chế độ khác
      </PillButton>
      
      <PillButton variant="primary" onClick={onAgain} startIcon={<RotateCcw />} autoFocus>
        Ôn lượt nữa
      </PillButton>
    </div>
  </section>
)

export default ReviewSummary
