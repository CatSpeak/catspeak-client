import React from "react"
import { ChevronLeft } from "lucide-react"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Label from "@/shared/components/ui/Label"
import PageTitle from "@/shared/components/ui/PageTitle"
import { MODE_OPTIONS, ROUND_SIZE } from "./reviewConfig"

/** Màn hình chọn chế độ ôn (giống màn setup Practice của word-atlas). */
const ReviewModePicker = ({ mode, onModeChange, poolSize, lastResult, onStart, onExit }) => (
  <div className="flex flex-col gap-6">
    {/* <div className="flex items-center gap-2">
      <IconButton variant="ghost" onClick={onExit} aria-label="Quay lại sổ từ" title="Quay lại sổ từ">
        <ChevronLeft />
      </IconButton>
      <PageTitle>Ôn tập từ vựng</PageTitle>
    </div> */}

    <div className=" gap-6 md:grid-cols-[1fr_280px]">
      <section className="flex flex-col gap-4">
        <Label as="span">Chế độ</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {MODE_OPTIONS.map(({ value, icon, name, desc }) => {
            const Icon = icon
            const on = mode === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                onClick={() => onModeChange(value)}
                className={`flex flex-col items-start gap-4 rounded-xl border p-4 text-left cursor-pointer bg-white dark:bg-[#1A1A1A] transition-colors ${
                  on
                    ? "border-transparent ring-2 ring-cath-red-700"
                    : "border-border dark:border-darkBorder hover:bg-itemHover dark:hover:bg-[#272727]"
                }`}
              >
                <Icon className={`h-6 w-6 ${on ? "text-cath-red-700 dark:text-red-400" : "text-secondary dark:text-[#AAAAAA]"}`} />
                <div className="flex flex-col">
                  <span className="text-base font-semibold text-[#111827] dark:text-white">{name}</span>
                  <span className="text-sm text-secondary dark:text-[#AAAAAA]">{desc}</span>
                </div>
              </button>
            )
          })}
        </div>

        {/* <p className="text-sm text-gray-500 dark:text-neutral-400">
          {poolSize
            ? `Có ${poolSize} từ trong sổ, mỗi lượt lấy ngẫu nhiên ${Math.min(ROUND_SIZE, poolSize)} từ.`
            : "Chưa có từ nào phù hợp với chế độ này."}
        </p> */}
        <div className="flex justify-end gap-4">
          <PillButton variant="primary" onClick={onStart} disabled={!poolSize} className="self-start">
            Bắt đầu
          </PillButton>
          <PillButton variant="white-black" onClick={onExit} disabled={!poolSize} className="self-start">
            Quay lại
          </PillButton>
        </div>
        
      </section>

      <aside className="flex flex-col gap-4 rounded-2xl border border-border dark:border-darkBorder bg-white dark:bg-[#1A1A1A] p-5">
        <Label as="span">Lượt gần nhất</Label>
        {lastResult ? (
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-gray-500 dark:text-neutral-400">Tốc độ</dt>
              <dd className="text-2xl font-bold text-[#111827] dark:text-white">
                {lastResult.wpm} <small className="text-xs font-medium text-gray-500 dark:text-neutral-400">WPM</small>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-neutral-400">Chính xác</dt>
              <dd className="text-2xl font-bold text-[#111827] dark:text-white">{lastResult.accuracy}%</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-gray-500 dark:text-neutral-400">Chưa có lượt nào.</p>
        )}
        <p className="text-xs text-gray-500 dark:text-neutral-400">
          Ôn gõ phím chỉ luyện chính tả và phản xạ tay, không đổi lịch ôn của từ.
        </p>
      </aside>
    </div>
  </div>
)

export default ReviewModePicker
