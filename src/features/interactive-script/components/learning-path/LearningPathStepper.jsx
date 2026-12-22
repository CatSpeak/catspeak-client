import React from "react"
import { Check, Headphones, Layers, PenLine, Type } from "lucide-react"
import { LEARNING_PATH_MODES } from "../../utils/learningPath"

const MODE_ICON = {
  [LEARNING_PATH_MODES.FLASHCARD]: Layers,
  [LEARNING_PATH_MODES.COPY_WORD]: Type,
  [LEARNING_PATH_MODES.COPY_SENTENCE]: PenLine,
  [LEARNING_PATH_MODES.DICTATION]: Headphones,
}

/**
 * Chuỗi bước của lộ trình học: mỗi bước là 1 nút tròn có icon chế độ, nối với nhau bằng 1 đường,
 * tên bước nằm dưới. Đã xong: nút đỏ đặc + dấu tích, đường nối đỏ; đang làm: viền đỏ + nền đỏ nhạt;
 * sắp tới: nút xám.
 *
 * @param {{ key: string|number, mode: string, label: string }[]} steps
 * @param {number} current  chỉ số bước đang làm; -1 khi chưa bắt đầu, = steps.length khi đã làm hết
 */
const LearningPathStepper = ({ steps, current }) => (
  <ol aria-label="Các bước học" className="flex w-full items-start">
    {steps.map((step, i) => {
      const done = i < current
      const active = i === current
      const Icon = done ? Check : MODE_ICON[step.mode] || Layers
      const isLast = i === steps.length - 1
      return (
        <li
          key={step.key}
          aria-current={active ? "step" : undefined}
          className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5"
        >
          {!isLast && (
            <span
              aria-hidden="true"
              className={`absolute left-1/2 top-[18px] h-0.5 w-full -translate-y-1/2 transition-colors duration-300 ease-out ${
                done ? "bg-[#990011] dark:bg-red-400" : "bg-slate-200 dark:bg-[#2F2F2F]"
              }`}
            />
          )}
          <span
            aria-hidden="true"
            className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 ease-out ${
              done
                ? "bg-[#990011] text-white dark:bg-red-400 dark:text-[#1A1A1A]"
                : active
                  ? "bg-[#FBEAEC] text-[#990011] ring-2 ring-[#990011] dark:bg-[#3A1A1E] dark:text-red-300 dark:ring-red-400"
                  : "bg-slate-100 text-gray-500 dark:bg-[#262626] dark:text-neutral-500"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={done ? 2.5 : 2} />
          </span>
          <span
            className={`w-full truncate px-1 text-center text-xs leading-tight ${
              active
                ? "font-semibold text-[#111827] dark:text-white"
                : done
                  ? "text-[#990011] dark:text-red-300"
                  : "text-gray-500 dark:text-neutral-400"
            }`}
          >
            {step.label}
            <span className="sr-only">{done ? " (đã xong)" : active ? " (đang làm)" : ""}</span>
          </span>
        </li>
      )
    })}
  </ol>
)

export default LearningPathStepper
