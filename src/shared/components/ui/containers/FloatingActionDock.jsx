import React, { useEffect, useRef } from "react"
import { useSidebar } from "@/shared/context/SidebarContext"
import useStickyFabOffset from "@/shared/hooks/useStickyFabOffset"

/**
 * Shared reusable FloatingActionDock component.
 * Automatically aligns with the dashboard layout and offsets from the desktop sidebar.
 * While mounted it lifts the global Help "?" FAB (--catspeak-fab-bottom) above
 * the dock so the two never overlap on mobile or tight layouts.
 *
 * @param {React.ReactNode} children - Direct children inside the dock.
 * @param {React.ReactNode} leftContent - Optional left-aligned content.
 * @param {React.ReactNode} rightContent - Optional right-aligned content.
 * @param {string} className - Optional outer wrapper styling overrides.
 * @param {string} innerClassName - Optional inner container styling overrides.
 */
const FloatingActionDock = ({
  children,
  leftContent,
  rightContent,
  className = "",
  innerClassName = "",
  ...props
}) => {
  const { isDesktopExpanded } = useSidebar()
  const dockRef = useRef(null)
  const sidebarOffset = isDesktopExpanded ? "lg:left-[352px]" : "lg:left-[72px]"

  useStickyFabOffset(dockRef, true)

  useEffect(() => {
    const root = document.documentElement
    if (!root) return undefined
    root.style.setProperty("--catspeak-fab-bottom", "7rem")
    return () => root.style.removeProperty("--catspeak-fab-bottom")
  }, [])

  return (
    <div
      ref={dockRef}
      className={`fixed right-0 z-40 px-4 sm:px-6 pointer-events-none transition-all duration-200 left-0 ${sidebarOffset} ${className}`}
      style={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
      {...props}
    >
      <div
        className={`w-full pointer-events-auto bg-white/95 dark:bg-[#1A1A1A]/95 backdrop-blur-md border border-border dark:border-[#3F3F3F] rounded-xl p-4 flex items-center justify-between ${innerClassName}`}
      >
        {children ? (
          children
        ) : (
          <>
            <div>{leftContent || <div />}</div>
            <div>{rightContent}</div>
          </>
        )}
      </div>
    </div>
  )
}

export default FloatingActionDock