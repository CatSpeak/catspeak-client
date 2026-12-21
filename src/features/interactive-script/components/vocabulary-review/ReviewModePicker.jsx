import React from "react"
import { ChevronLeft } from "lucide-react"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import PageTitle from "@/shared/components/ui/PageTitle"
import { MODE_OPTIONS } from "./reviewConfig"

/** Màn hình chọn chế độ ôn (giống màn setup Practice của word-atlas). */
const ReviewModePicker = ({ mode, onModeChange, poolSize, wordPicker, onStart, onExit }) => (
  <div className="flex flex-col gap-6">
    {/* <div className="flex items-center gap-2">
      <IconButton variant="ghost" onClick={onExit} aria-label="Quay lại sổ từ" title="Quay lại sổ từ">
        <ChevronLeft />
      </IconButton>
      <PageTitle>Ôn tập từ vựng</PageTitle>
    </div> */}

    <div className=" gap-6 md:grid-cols-[1fr_280px]">
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-[#111827] dark:text-white">Chế độ</h2>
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
        {wordPicker}

        <div className="flex justify-end gap-4">
          <PillButton variant="primary" onClick={onStart} disabled={!poolSize} className="self-start">
            Bắt đầu
          </PillButton>
          <PillButton variant="white-black" onClick={onExit} className="self-start">
            Quay lại
          </PillButton>
        </div>
        
      </section>

    </div>
  </div>
)

export default ReviewModePicker
