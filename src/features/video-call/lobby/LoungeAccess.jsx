import { Cat, LayoutGrid } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { lobbyCopy } from "./copy"

export function LoungeToggle({ active, busy, onToggle }) {
  const { language } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const Icon = active ? LayoutGrid : Cat
  return (
    <button
      type="button"
      disabled={busy}
      title={busy ? copy.busy : copy.title}
      onClick={onToggle}
      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-[#981434] px-2.5 text-sm font-semibold text-white hover:bg-rose-900 disabled:opacity-60 sm:gap-2 sm:px-4 dark:bg-rose-800 dark:hover:bg-rose-700"
    >
      <Icon size={18} aria-hidden="true" />
      {active ? copy.grid : "3D"}
    </button>
  )
}
