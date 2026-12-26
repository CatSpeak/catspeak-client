import React, { useEffect, useState } from "react"
import { FlaskConical, RotateCcw, X } from "lucide-react"
import {
  DEFAULT_ROOM_MOCK_STATE,
  hasActiveRoomMock,
} from "@/features/video-call/utils/roomMockData"

const ChipGroup = ({ label, options, value, onChange }) => (
  <div className="flex flex-col gap-1">
    <span className="text-[11px] font-medium text-secondary dark:text-[#AAAAAA]">
      {label}
    </span>
    <div className="flex flex-wrap gap-1">
      {options.map((opt) => {
        const active = value === opt.value
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              active
                ? "bg-cath-red-700 text-white dark:bg-red-600"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-[#272727] dark:text-neutral-200 dark:hover:bg-[#3A3A3A]"
            }`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  </div>
)

/**
 * Dev-only floating switcher for previewing room UI states without real peers.
 */
const RoomMockPreviewBar = ({ mockState, onChange }) => {
  const [open, setOpen] = useState(false)
  const isActive = hasActiveRoomMock(mockState)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [open])

  const update = (patch) => onChange({ ...mockState, ...patch })

  return (
    <div className="fixed bottom-20 left-3 z-[1500] flex flex-col items-start gap-2">
      {open && (
        <div
          role="dialog"
          aria-label="Mock Room UI States"
          className="w-64 rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-3 shadow-xl text-foreground dark:text-white flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <FlaskConical size={14} className="text-cath-red-700 dark:text-red-400" />
              Mock Room States
            </span>
            <div className="flex items-center gap-1">
              {isActive && (
                <button
                  type="button"
                  onClick={() => onChange(DEFAULT_ROOM_MOCK_STATE)}
                  title="Reset all"
                  aria-label="Reset all mock states"
                  className="p-1 rounded-full text-secondary hover:bg-neutral-100 dark:text-[#AAAAAA] dark:hover:bg-[#272727] cursor-pointer"
                >
                  <RotateCcw size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close"
                aria-label="Close mock panel"
                className="p-1 rounded-full text-secondary hover:bg-neutral-100 dark:text-[#AAAAAA] dark:hover:bg-[#272727] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <ChipGroup
            label="Participants"
            value={mockState.participants}
            onChange={(participants) => update({ participants })}
            options={[
              { value: "off", label: "Real" },
              { value: "few", label: "4" },
              { value: "many", label: "12" },
            ]}
          />

          <ChipGroup
            label="Header (title / badges / timer)"
            value={mockState.header}
            onChange={(header) => update({ header })}
            options={[
              { value: "real", label: "Real" },
              { value: "full", label: "Full" },
              { value: "urgent", label: "< 1m" },
            ]}
          />

          <ChipGroup
            label="External AI Agents"
            value={mockState.aiAgents}
            onChange={(aiAgents) => update({ aiAgents })}
            options={[
              { value: 0, label: "0" },
              { value: 1, label: "1" },
              { value: 2, label: "2" },
            ]}
          />

          <div className="grid grid-cols-2 gap-2">
            <ChipGroup
              label="Screen share"
              value={mockState.screenShare}
              onChange={(screenShare) => update({ screenShare })}
              options={[
                { value: false, label: "Off" },
                { value: true, label: "On" },
              ]}
            />
            <ChipGroup
              label="Chat"
              value={mockState.chat}
              onChange={(chat) => update({ chat })}
              options={[
                { value: false, label: "Real" },
                { value: true, label: "Mock" },
              ]}
            />
          </div>

          <ChipGroup
            label="Participant restrictions"
            value={mockState.restrictions}
            onChange={(restrictions) => update({ restrictions })}
            options={[
              { value: false, label: "Off" },
              { value: true, label: "On" },
            ]}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-md transition-colors cursor-pointer ${
          isActive
            ? "border-cath-red-700 bg-cath-red-700 text-white dark:border-red-500 dark:bg-red-600"
            : "border-border bg-white text-foreground hover:bg-neutral-50 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-white dark:hover:bg-[#272727]"
        }`}
      >
        <FlaskConical size={13} />
        <span>Mock UI</span>
      </button>
    </div>
  )
}

export default RoomMockPreviewBar
