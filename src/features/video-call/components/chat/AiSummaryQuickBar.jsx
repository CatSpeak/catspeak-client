import React, { useState } from "react"
import {
  BookOpen,
  Bot,
  CheckSquare,
  Clock,
  FileText,
  Plus,
  Settings2,
} from "lucide-react"

const SUMMARY_CHIPS = [
  {
    mode: "catch_up",
    icon: FileText,
    labelKey: "chipCatchUp",
    fallback: "Tóm tắt từ đầu",
  },
  {
    mode: "recent_15m",
    icon: Clock,
    labelKey: "chipRecent15m",
    fallback: "15 phút gần nhất",
  },
  {
    mode: "action_items",
    icon: CheckSquare,
    labelKey: "chipActionItems",
    fallback: "Quyết định & Việc cần làm",
  },
  {
    mode: "language_recap",
    icon: BookOpen,
    labelKey: "chipLanguageRecap",
    fallback: "Từ vựng & câu hay",
  },
]

const AiSummaryQuickBar = ({
  connectedExternalAgents = [],
  disabled = false,
  onTriggerSummary,
  onOpenAgentModal,
  t = {},
}) => {
  const [selectedIdentity, setSelectedIdentity] = useState(null)
  const copy = t?.rooms?.videoCall?.externalAiAgent || {}

  const activeAgent =
    connectedExternalAgents.find((a) => a.agentIdentity === selectedIdentity) ||
    connectedExternalAgents[0] ||
    null

  if (!activeAgent) {
    return (
      <div className="shrink-0 border-t border-border dark:border-[#3F3F3F] bg-neutral-50/90 dark:bg-[#1E1E1E] px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-[#AAAAAA] min-w-0">
          <Bot size={14} className="shrink-0 text-[#990011] dark:text-red-400" />
          <span className="truncate">
            {copy.quickBarEmptyHint ||
              "Thêm AI Agent riêng để nghe & tóm tắt cuộc họp"}
          </span>
        </div>
        <button
          type="button"
          data-testid="open-add-agent-cta"
          onClick={() => onOpenAgentModal?.()}
          className="inline-flex items-center gap-1 rounded-full border border-[#990011]/40 dark:border-red-400/40 bg-red-50/80 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/60 px-2.5 py-1 text-xs font-semibold text-[#990011] dark:text-red-300 shrink-0 transition-colors cursor-pointer"
        >
          <Plus size={12} />
          <span>{copy.addAgentShort || "Thêm AI Agent"}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="shrink-0 border-t border-border dark:border-[#3F3F3F] bg-neutral-50/90 dark:bg-[#1E1E1E] px-3 py-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-600 dark:text-[#AAAAAA] min-w-0">
          <Bot size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          {connectedExternalAgents.length > 1 ? (
            <select
              aria-label={copy.selectAgentLabel || "Chọn AI Agent"}
              value={activeAgent.agentIdentity}
              onChange={(e) => setSelectedIdentity(e.target.value)}
              className="rounded-md border border-neutral-300 dark:border-[#3F3F3F] bg-white dark:bg-[#272727] px-1.5 py-0.5 text-[11px] font-semibold text-neutral-800 dark:text-white"
            >
              {connectedExternalAgents.map((a) => (
                <option key={a.agentIdentity} value={a.agentIdentity}>
                  {a.agentName}
                </option>
              ))}
            </select>
          ) : (
            <span className="truncate">{activeAgent.agentName}</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenAgentModal?.()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:text-[#AAAAAA] dark:hover:text-white shrink-0 cursor-pointer"
        >
          <Settings2 size={12} />
          <span>{copy.manageAgentsShort || "Quản lý"}</span>
        </button>
      </div>

      <div
        role="group"
        aria-label={t?.ariaQuickSummaryBar || copy.ariaQuickSummaryBar || "Quick summary actions"}
        className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SUMMARY_CHIPS.map((chip) => (
          <button
            key={chip.mode}
            type="button"
            data-summary-mode={chip.mode}
            disabled={disabled}
            onClick={() => onTriggerSummary?.(chip.mode, activeAgent)}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 dark:border-[#3F3F3F] bg-white dark:bg-[#272727] hover:border-[#990011]/50 dark:hover:border-red-400/50 hover:bg-red-50/50 dark:hover:bg-[#322224] min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-100 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {React.createElement(chip.icon, {
              size: 14,
              className: "shrink-0",
              "aria-hidden": "true",
            })}
            <span>{copy[chip.labelKey] || chip.fallback}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default AiSummaryQuickBar
