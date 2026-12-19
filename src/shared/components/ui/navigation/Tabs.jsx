import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useId } from "react"
import { motion, LayoutGroup, useAnimationControls } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import Badge from "@/shared/components/ui/indicators/Badge"
import { M3_MOTION } from "@/shared/constants/motion"
import { useTabAnimation } from "@/shared/hooks/useTabAnimation"

const TabIndicator = motion.div

/**
 * Reusable Tabs component aligned with Material Design 3 (M3) baseline specifications.
 * Supports optional icons, horizontal drag/wheel scroll, inline/stacked layouts, and theme tokens.
 *
 * Guidelines:
 * - Do: Use tabs to group related content, not sequential content. Utilize tabs to
 *   categorize related groups of content into clearly defined sets.
 * - Don't: Don't use tabs to move through sequential content that needs to be read
 *   in a particular order (e.g., Chapter 1, Chapter 2, Chapter 3). Instead, create
 *   hierarchy within the content using techniques like typography style and open space.
 *
 * Variants:
 * - primary: Icon placed above text (stacked by default), 64dp (h-16) height with icon, 48dp (h-12) without icon, 3dp active indicator
 * - secondary (default): Icon placed left of text (inline by default), 48dp (h-12) height with or without icon, 2dp active indicator
 *
 * Baseline Measurements:
 * - Container height (label text only): 48dp (h-12)
 * - Container height (icon and label text, primary): 64dp (h-16)
 * - Container height (icon and label text, secondary): 48dp (h-12)
 * - Icon size: 24dp
 * - Divider height: 1dp (border-b)
 * - Primary active indicator height: 3dp (h-[3px])
 * - Secondary active indicator height: 2dp (h-[2px])
 * - Active indicator shape: 3, 3, 0, 0 (rounded-t-[3px] rounded-b-none)
 * - Active indicator inset (primary): 2dp on each side (left-[2px] right-[2px])
 * - Active indicator minimum length: 24dp (min-w-[24px])
 * - Padding between inline icon and text: 8dp (gap-2)
 * - Padding between inline text and badge: 4dp (gap-1)
 * - Overlap of badge on stacked icon: 6dp (-top-[6px] -right-[6px])
 *
 * @param {Array} tabs - Array of tab objects: { id: string, label: string, icon: ReactComponent, badge?: any, stacked?: boolean }
 * @param {string} activeTab - Currently active tab id
 * @param {function} onChange - Callback when a tab is clicked
 * @param {string} className - Optional extra class name for the tab container
 * @param {string} activeClassName - Optional custom active tab classes
 * @param {string} inactiveClassName - Optional custom inactive tab classes
 * @param {boolean|'responsive'} fullWidth - If true, tabs divide space equally (flex-1). If false, tabs retain content width.
 * @param {string} height - Optional custom container height class (defaults: primary 64dp/h-16 with icon, 48dp/h-12 without; secondary 48dp/h-12)
 * @param {'primary'|'secondary'} [variant='secondary'] - Tab variant (default: "secondary")
 * @param {boolean} [stacked] - Whether to stack icon above label text (defaults to true for primary, false for secondary)
 * @param {number} iconSize - Icon size in dp/px (default: 24)
 * @param {string} [id] - Optional unique identifier to scope Framer Motion layout animations (defaults to useId)
 */
const Tabs = memo(
  ({
    tabs,
    activeTab,
    onChange,
    className = "",
    activeClassName = "text-neutral-900 dark:text-white",
    inactiveClassName = "text-neutral-500 group-hover:text-neutral-800 dark:text-neutral-400 dark:group-hover:text-neutral-100",
    fullWidth = true,
    height,
    variant = "secondary",
    stacked,
    iconSize = 24,
    id,
  }) => {
    const generatedId = useId()
    const layoutGroupId = id || `tabs-${generatedId.replace(/:/g, "")}`
    const { shouldReduceMotion } = useTabAnimation()
    const indicatorStretch = useAnimationControls()
    const indicatorTransition = shouldReduceMotion
      ? { duration: 0 }
      : {
          type: "tween",
          duration: M3_MOTION.standard.spatial.fast.duration,
          ease: M3_MOTION.standard.effects.default.ease,
        }
    const isPrimary = variant === "primary"
    const isStacked = stacked ?? isPrimary
    // Primary: 64dp (h-16) with icon, 48dp (h-12) text-only. Secondary: 48dp (h-12) with or without icon.
    const hasIcons = tabs.some((tab) => Boolean(tab.icon))
    const containerHeight = height || (isPrimary && hasIcons ? "h-16" : "h-12")
    const indicatorPositionClass = isPrimary
      ? "left-[2px] right-[2px] min-w-[24px] h-[3px]"
      : "left-0 right-0 min-w-[24px] h-[2px]"
    const indicatorShapeClass = "rounded-t-[3px] rounded-b-none"
    const widthClass =
      fullWidth === true
        ? "flex-1"
        : fullWidth === "responsive"
          ? "flex-1 sm:flex-none"
          : "flex-none"

    const scrollContainerRef = useRef(null)
    const activeTabRef = useRef(null)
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

    // Refs cho thao tác kéo chuột (Mouse Drag to scroll) trên Laptop/Desktop
    const isMouseDownRef = useRef(false)
    const startXRef = useRef(0)
    const scrollLeftStartRef = useRef(0)
    const hasDraggedRef = useRef(false)

    // Tự động cuộn tab đang chọn vào khung nhìn (khi deep link hoặc đổi tab) chỉ khi thanh tab bị tràn
    useEffect(() => {
      const container = scrollContainerRef.current
      const tab = activeTabRef.current
      if (!container || !tab) return

      // Chỉ cuộn nếu thanh tabs thực sự có overflow chiều ngang
      if (container.scrollWidth > container.clientWidth + 1) {
        const targetScrollLeft =
          tab.offsetLeft - (container.clientWidth - tab.clientWidth) / 2
        container.scrollTo({
          left: Math.max(0, targetScrollLeft),
          behavior: "instant",
        })
      }
    }, [activeTab])

    // ─── Xử lý kéo chuột (Drag to Scroll) trên Laptop/PC ───
    const handleMouseDown = (e) => {
      if (e.button !== 0) return // Chỉ nhận chuột trái
      const el = scrollContainerRef.current
      if (!el) return

      isMouseDownRef.current = true
      hasDraggedRef.current = false
      startXRef.current = e.pageX - el.offsetLeft
      scrollLeftStartRef.current = el.scrollLeft
    }

    const handleMouseMove = (e) => {
      if (!isMouseDownRef.current) return
      const el = scrollContainerRef.current
      if (!el) return

      const currentX = e.pageX - el.offsetLeft
      const distance = currentX - startXRef.current

      // Nếu di chuyển quá 5px thì tính là thao tác kéo
      if (Math.abs(distance) > 5) {
        hasDraggedRef.current = true
      }

      el.scrollLeft = scrollLeftStartRef.current - distance
    }

    const handleMouseUpOrLeave = () => {
      isMouseDownRef.current = false
    }

    // ─── Xử lý cuộn con lăn chuột (Mouse Wheel to Horizontal Scroll) trên Laptop ───
    const handleWheel = (e) => {
      const el = scrollContainerRef.current
      if (!el) return

      // Nếu nội dung dài hơn khung nhìn và người dùng lăn chuột dọc
      if (e.deltaY !== 0 && el.scrollWidth > el.clientWidth) {
        el.scrollLeft += e.deltaY
      }
    }

    const handleTabClick = (tabKey) => {
      // Nếu vừa thực hiện thao tác kéo chuột thì không kích hoạt đổi tab
      if (hasDraggedRef.current) {
        hasDraggedRef.current = false
        return
      }
      onChange(tabKey)
    }

    const scrollTabsBy = (delta) => {
      const el = scrollContainerRef.current
      if (!el) return
      if (typeof el.scrollBy === "function") {
        el.scrollBy({ left: delta, behavior: "instant" })
      } else {
        el.scrollLeft += delta
      }
    }

    return (
      <LayoutGroup id={layoutGroupId}>
        <div className="relative flex items-end w-full min-w-0">
          {canScrollLeft && (
            <button
              type="button"
              aria-label="Scroll tabs left"
              onClick={() => scrollTabsBy(-160)}
              className="absolute left-0 top-1/2 -translate-y-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white/95 text-gray-600 shadow-sm hover:text-[#990011] dark:border-[#3F3F3F] dark:bg-[#1A1A1A]/95 dark:text-gray-300 dark:hover:text-white cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
          )}
          <div
            ref={scrollContainerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            onWheel={handleWheel}
            onScroll={updateScrollState}
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              ...(edgeMask
                ? { maskImage: edgeMask, WebkitMaskImage: edgeMask }
                : {}),
            }}
            className={`w-full min-w-0 ${containerHeight} box-border flex items-end overflow-x-auto select-none touch-pan-x overscroll-x-contain border-b border-border dark:border-[#3F3F3F] scrollbar-none ${
              canScrollLeft ? "pl-7" : ""
            } ${canScrollRight ? "pr-7" : ""} ${className}`}
          >
          {tabs.map((tab) => {
            const tabKey = tab.id ?? tab.value
            const Icon = tab.icon
            const isActive = activeTab === tabKey
            const isTabStacked = tab.stacked ?? isStacked

            return (
              <button
                key={tabKey}
                ref={isActive ? activeTabRef : null}
                type="button"
                onClick={() => handleTabClick(tabKey)}
                className={`h-full ${widthClass} min-w-fit shrink-0 group relative flex items-center justify-center px-2.5 sm:px-4 select-none cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/50 dark:focus-visible:ring-cath-red-1000/50 hover:bg-neutral-500/10 dark:hover:bg-white/5 active:bg-neutral-500/20 dark:active:bg-white/10 ${
                  isActive ? "z-10" : "z-0"
                }`}
              >
                <div
                  className={`relative z-10 h-full flex ${
                    isTabStacked
                      ? "flex-col justify-center items-center gap-1 py-1"
                      : "flex-row items-center gap-2"
                  } text-sm whitespace-nowrap min-w-[24px] ${
                    isActive ? activeClassName : inactiveClassName
                  }`}
                >
                  {/* Icon (24dp default) with optional stacked badge (6dp overlap) */}
                  {Icon && (
                    <div className="relative shrink-0 flex items-center justify-center">
                      <Icon
                        size={tab.iconSize || iconSize}
                        className="shrink-0"
                      />
                      {isTabStacked &&
                        tab.badge &&
                        (React.isValidElement(tab.badge) ? (
                          <div className="absolute -top-[6px] -right-[6px] shrink-0">
                            {tab.badge}
                          </div>
                        ) : (
                          <Badge
                            color={
                              tab.badgeColor || (isActive ? "cath-red" : "gray")
                            }
                            size="sm"
                            className="absolute -top-[6px] -right-[6px] min-w-[16px] h-4 px-1"
                          >
                            {tab.badge}
                          </Badge>
                        ))}
                    </div>
                  )}

                  {/* Inline text & badge container with 4dp gap (8dp for non-badge elements) */}
                  <div
                    className={`flex items-center ${
                      tab.badgeGap ||
                      (React.isValidElement(tab.badge) ? "gap-2" : "gap-1")
                    }`}
                  >
                    <span className="whitespace-nowrap">{tab.label}</span>

                    {/* Inline badge (padding between inline text and badge: 4dp) */}
                    {!isTabStacked &&
                      tab.badge &&
                      (React.isValidElement(tab.badge) ? (
                        tab.badge
                      ) : (
                        <Badge
                          color={
                            tab.badgeColor || (isActive ? "cath-red" : "gray")
                          }
                          className="min-w-[16px] h-4 px-1"
                        >
                          {tab.badge}
                        </Badge>
                      ))}
                  </div>

                  {/* Active Indicator:
                      Primary: height 3dp, inset 2dp on each side
                      Secondary: height 2dp, full width
                      Shape: 3, 3, 0, 0, min-w 24dp
                      Stretches slightly during the slide and settles at its normal width
                  */}
                  {isActive && (
                    <TabIndicator
                      layoutId="activeTabIndicator"
                      initial={false}
                      transition={{ layout: indicatorTransition }}
                      onLayoutAnimationStart={() => {
                        if (shouldReduceMotion) return
                        void indicatorStretch.start({
                          scaleX: [1, 1.15, 1],
                          transition: { ...indicatorTransition, times: [0, 0.45, 1] },
                        })
                      }}
                      className={`absolute bottom-0 ${indicatorPositionClass} pointer-events-none z-10`}
                    >
                      <TabIndicator
                        initial={false}
                        animate={indicatorStretch}
                        className={`h-full w-full ${indicatorShapeClass} bg-cath-red-700 dark:bg-cath-red-1000`}
                      />
                    </TabIndicator>
                  )}
                </div>
              </button>
            )
          })}
          </div>
          {canScrollRight && (
            <button
              type="button"
              aria-label="Scroll tabs right"
              onClick={() => scrollTabsBy(160)}
              className="absolute right-0 top-1/2 -translate-y-1/2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white/95 text-gray-600 shadow-sm hover:text-[#990011] dark:border-[#3F3F3F] dark:bg-[#1A1A1A]/95 dark:text-gray-300 dark:hover:text-white cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
          )}
        </div>
      </LayoutGroup>
    )
  },
)

export { default as TabContent } from "./TabContent"
export default Tabs
