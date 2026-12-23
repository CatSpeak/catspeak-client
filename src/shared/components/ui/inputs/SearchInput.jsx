import React, { useRef } from "react"
import { Search, X, Loader2 } from "lucide-react"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { useLanguage } from "@/shared/context/LanguageContext"

const SearchInput = ({
  value,
  onChange,
  onSearch,
  onClear,
  isLoading = false,
  placeholder = "Search...",
  animatePlaceholder = false,
  searchLabel = "Search",
  clearLabel,
  className = "",
  inputClassName = "",
  buttonClassName = "",
  focusBorder = true,
  onKeyDown,
  onFocus,
  onBlur,
  inputRef,
  ariaExpanded,
  ariaControls,
  "aria-label": ariaLabel,
  role,
  id,
  disabled = false,
}) => {
  const { t } = useLanguage()
  const resolvedClearLabel =
    clearLabel || t?.common?.clearSearch || "Clear search"
  const localRef = useRef(null)
  const resolvedRef = inputRef || localRef

  const hasCustomHeight = className
    .split(" ")
    .some((c) => c.startsWith("h-") || c.startsWith("!h-"))
  const heightClass = hasCustomHeight ? "" : "h-14"

  const handleContainerClick = (e) => {
    if (e.target.tagName !== "BUTTON" && !e.target.closest("button")) {
      resolvedRef.current?.focus()
    }
  }

  const input = (
    <input
      ref={resolvedRef}
      id={id}
      role={role}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      aria-label={ariaLabel}
      type="text"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      disabled={disabled}
      onKeyDown={(e) => {
        if (onKeyDown) {
          onKeyDown(e)
        }
        if (!e.defaultPrevented && e.key === "Enter" && onSearch) {
          onSearch()
        }
      }}
      className={`flex-1 min-w-0 h-full pl-5 pr-2 text-sm md:text-base truncate bg-transparent text-gray-900 dark:text-white focus:outline-none ${
        animatePlaceholder
          ? "placeholder:text-transparent dark:placeholder:text-transparent"
          : "placeholder:text-gray-400 dark:placeholder:text-[#AAAAAA]"
      } ${inputClassName}`}
    />
  )

  return (
    <div
      onClick={handleContainerClick}
      className={`group relative flex items-center w-full min-w-0 bg-white dark:bg-[#1A1A1A] text-gray-900 dark:text-white border border-border dark:border-[#3F3F3F] rounded-full transition-colors cursor-text ${
        focusBorder ? "focus-within:border-cath-red-700" : ""
      } ${heightClass} ${className}`}
    >
      {animatePlaceholder ? (
        <div className="relative flex h-full min-w-0 flex-1">
          {input}
          {!value && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-5 right-2 flex items-center text-sm text-gray-400 dark:text-[#AAAAAA] md:text-base"
            >
              <div className="grid w-full overflow-hidden">
                <AnimatePresence initial={false}>
                  <Motion.span
                    key={placeholder}
                    className="col-start-1 row-start-1 min-w-0 truncate"
                    initial={{ y: "100%" }}
                    animate={{ y: "0%" }}
                    exit={{ y: "-100%" }}
                    transition={{ y: M3_MOTION.standard.spatial.fast }}
                  >
                    {placeholder}
                  </Motion.span>
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      ) : input}

      {isLoading ? (
        <div className="mr-4 shrink-0 flex items-center justify-center text-neutral-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : onClear && value ? (
        <IconButton
          onClick={(e) => {
            e?.stopPropagation()
            onClear()
          }}
          variant="ghost"
          size="sm"
          className="mr-1 shrink-0"
          innerClassName={buttonClassName}
          aria-label={resolvedClearLabel}
        >
          <X className="w-5 h-5 text-gray-500 hover:text-gray-700 dark:text-[#AAAAAA] dark:hover:text-white" />
        </IconButton>
      ) : (
        <IconButton
          onClick={(e) => {
            e?.stopPropagation()
            onSearch?.()
          }}
          variant="ghost"
          size="sm"
          className="mr-1 shrink-0"
          innerClassName={buttonClassName}
          aria-label={searchLabel}
        >
          <Search className="w-5 h-5 text-gray-500 dark:text-[#AAAAAA]" />
        </IconButton>
      )}
    </div>
  )
}

export default SearchInput
