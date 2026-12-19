import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Lock } from "lucide-react"

const ClassDetailTabs = ({ tabs, activeTab, onChange, onLockedSelect }) => {
  const scrollContainerRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current
    if (!el) return
    const maxScrollLeft = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 1)
  }, [])

  const edgeMask = useMemo(() => {
    if (!canScrollLeft && !canScrollRight) return undefined
    const leftStop = canScrollLeft ? "transparent 0, black 24px" : "black 0"
    const rightStop = canScrollRight
      ? "black calc(100% - 24px), transparent 100%"
      : "black 100%"
    return `linear-gradient(to right, ${leftStop}, ${rightStop})`
  }, [canScrollLeft, canScrollRight])

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return
    updateScrollState()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(el)
    return () => observer.disconnect()
  }, [updateScrollState, tabs])

  const scrollByAmount = (delta) => {
    const el = scrollContainerRef.current
    if (!el) return
    if (typeof el.scrollBy === "function") {
      el.scrollBy({ left: delta, behavior: "smooth" })
    } else {
      el.scrollLeft += delta
    }
  }

  return (
    <div className="relative flex items-center border-b border-border dark:border-[#3F3F3F] min-w-0">
      {canScrollLeft && (
        <button
          type="button"
          aria-label="Scroll tabs left"
          onClick={() => scrollByAmount(-160)}
          className="absolute left-0 bottom-1.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white/95 text-gray-600 shadow-sm transition-colors hover:text-[#990011] dark:border-[#3F3F3F] dark:bg-[#1A1A1A]/95 dark:text-gray-300 dark:hover:text-white cursor-pointer"
        >
          <ChevronLeft size={15} />
        </button>
      )}

      <div
        ref={scrollContainerRef}
        role="tablist"
        onScroll={updateScrollState}
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          ...(edgeMask
            ? { maskImage: edgeMask, WebkitMaskImage: edgeMask }
            : {}),
        }}
        className={`flex min-w-0 flex-1 pb-px gap-4 sm:gap-8 text-xs sm:text-sm font-bold text-gray-500 dark:text-gray-400 overflow-x-auto whitespace-nowrap scrollbar-none ${
          canScrollLeft ? "pl-8" : ""
        } ${canScrollRight ? "pr-8" : ""}`}
      >
        {tabs.map(({ value, label, locked = false }) => {
          const isActive = activeTab === value

          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => (locked ? onLockedSelect?.(value) : onChange(value))}
              className={`shrink-0 pb-3 px-0.5 transition-all relative flex items-center gap-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-red-400 cursor-pointer ${
                isActive
                  ? "text-[#990011] dark:text-[#FF6B6B] after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-full after:bg-[#990011] dark:after:bg-[#FF6B6B]"
                  : "hover:text-gray-700 dark:hover:text-gray-200"
              }`}
            >
              {locked && (
                <Lock
                  size={12}
                  className="shrink-0 text-gray-400 dark:text-gray-500"
                />
              )}
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {canScrollRight && (
        <button
          type="button"
          aria-label="Scroll tabs right"
          onClick={() => scrollByAmount(160)}
          className="absolute right-0 bottom-1.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white/95 text-gray-600 shadow-sm transition-colors hover:text-[#990011] dark:border-[#3F3F3F] dark:bg-[#1A1A1A]/95 dark:text-gray-300 dark:hover:text-white cursor-pointer"
        >
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  )
}

export default ClassDetailTabs
