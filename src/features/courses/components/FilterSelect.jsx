import React, { useState } from "react"
import { ChevronDown } from "lucide-react"
import Popover from "@/shared/components/ui/Popover"
import MenuItem, { MenuList } from "@/shared/components/ui/MenuItem"

/**
 * Single-choice filter dropdown used by the Teacher Profile filters.
 *
 * A native <select> renders the browser's own arrow next to the custom
 * ChevronDown icon, so this component uses the shared Popover + MenuList
 * primitives instead. The trigger is a real button exposing listbox semantics.
 */
const FilterSelect = ({
  value,
  onChange,
  options = [],
  ariaLabel,
  placeholder = "—",
  placement = "bottom-left",
  compact = false,
  className = "",
  menuClassName = "w-56",
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const selected = options.find((option) => option.value === value)

  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      placement={placement}
      estimatedWidth={224}
      estimatedHeight={options.length * 48 + 16}
      className={className}
      triggerClassName={compact ? "inline-flex" : "w-full"}
      trigger={
        <button
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          className={
            compact
              ? "inline-flex h-8 max-w-[220px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-[#990011] dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-gray-200 dark:hover:bg-[#2A2A2A]"
              : "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 pl-3 pr-3 text-left text-xs font-bold text-slate-700 transition hover:bg-slate-100/70 focus:outline-none focus:ring-1 focus:ring-[#990011] dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-white dark:hover:bg-[#2A2A2A]"
          }
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronDown
            size={14}
            className={`shrink-0 text-slate-400 transition-transform dark:text-gray-500 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      }
      content={(close) => (
        <MenuList role="listbox" aria-label={ariaLabel} className={menuClassName}>
          {options.map((option, index) => (
            <MenuItem
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              isSelected={option.value === value}
              isFirst={index === 0}
              isLast={index === options.length - 1}
              label={option.label}
              onClick={() => {
                onChange?.(option.value)
                close()
              }}
            />
          ))}
        </MenuList>
      )}
    />
  )
}

export default FilterSelect
