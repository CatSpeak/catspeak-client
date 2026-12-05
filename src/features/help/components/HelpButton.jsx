import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * Help icon button — M1 per docs/bug-report-srs.md:37 and designs/bug-report/icon-help.html
 * 48px circle #8B0018 "?" with shadow, fixed bottom-right.
 *
 * Stays above the shared FloatingActionDock via the `--catspeak-fab-bottom` CSS
 * variable and respects the device safe-area inset. Kept at z-30 so page CTAs and
 * action docks stay above it.
 */
export default function HelpButton({ onClick, isActive }) {
  const { t } = useLanguage()
  const tooltip = t.helpBox?.helpTooltip || t.bugReport?.buttonTooltip || "Help"

  return (
    <div
      className="fixed right-3 md:right-6 z-30 transition-[bottom] duration-200"
      style={{
        bottom:
          "calc(var(--catspeak-fab-bottom, 1.25rem) + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={tooltip}
        aria-expanded={isActive}
        aria-haspopup="dialog"
        className="group relative flex h-11 w-11 items-center justify-center rounded-full bg-[#8B0018] text-white shadow-[0_4px_6px_-4px_rgba(0,0,0,0.10),0_10px_15px_-3px_rgba(0,0,0,0.10)] transition hover:brightness-110 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#8B0018]"
      >
        <span className="text-base md:text-[20px] font-bold leading-none">?</span>
        {/* Tooltip on hover */}
        <span className="absolute right-full top-1/2 -translate-y-1/2 mr-3 hidden md:block whitespace-nowrap rounded-lg border border-white/10 bg-gray-900/95 px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-events-none">
          {tooltip}
        </span>
      </button>
    </div>
  )
}