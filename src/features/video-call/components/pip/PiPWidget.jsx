import React, { useEffect, useMemo, useSyncExternalStore } from "react"
import { useDispatch, useSelector } from "react-redux"
import { useMaybeRoomContext } from "@livekit/components-react"
import { motion as Motion, AnimatePresence } from "framer-motion"

import { usePiPDrag } from "@/features/video-call/hooks/usePiPDrag"
import { useGlobalVideoCall } from "@/features/video-call/context/videoCallContext"
import {
  getLocation,
  subscribeLocation,
} from "@/features/video-call/hooks/useNavigateRef"
import { useLanguage } from "@/shared/context/LanguageContext"
import { setPipFallbackMode } from "@/store/slices/videoCallSlice"

import PiPWidgetContent from "./PiPWidgetContent"
import DocumentPiPWindow from "./DocumentPiPWindow"

class PiPErrorBoundary extends React.Component {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch(error, errorInfo) {
    console.error("PiP Error:", error, errorInfo)
  }
  render() {
    if (this.state.hasError) return null
    return this.props.children
  }
}

/**
 * Main PiP routing component.
 * Decides whether to render the new Document Picture-in-Picture window
 * or fallback to the in-website floating widget if unsupported.
 */
const PiPWidget = () => {
  const dispatch = useDispatch()
  const { isInCall, isPiP, pipFallbackMode } = useSelector((s) => s.videoCall)
  const { isCallReady } = useGlobalVideoCall()
  const lkRoom = useMaybeRoomContext()
  const shouldRender = isInCall && isPiP && isCallReady && Boolean(lkRoom)

  // ISS-85: reset the fallback flag whenever PiP is turned off
  useEffect(() => {
    if (!isPiP) dispatch(setPipFallbackMode(false))
  }, [isPiP, dispatch])

  // Check if browser supports modern Document PiP API or Electron window PiP
  const isDocumentPiPSupported = useMemo(() => {
    return (
      typeof window !== "undefined" &&
      (window.catspeakDesktop?.supportsWindowPiP === true ||
        "documentPictureInPicture" in window)
    )
  }, [])

  const currentPathname = useSyncExternalStore(
    subscribeLocation,
    () =>
      getLocation()?.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : ""),
    () => "",
  )

  if (!shouldRender) return null

  return (
    <PiPErrorBoundary>
      {isDocumentPiPSupported && !pipFallbackMode ? (
        <>
          <DocumentPiPWindow>
            <PiPWidgetContent isNativeWindow={true} />
          </DocumentPiPWindow>
          {!currentPathname.includes("/meet/") && <ReturnToRoomBanner />}
        </>
      ) : (
        <FallbackPiPWidget />
      )}
    </PiPErrorBoundary>
  )
}

/**
 * RC-10: the Document PiP window owns the call UI, leaving the main tab with no
 * obvious way back. Show a persistent banner in the main-tab DOM that returns
 * the user to the full room (and closes the floating window via returnToCall).
 */
const ReturnToRoomBanner = () => {
  const { returnToCall } = useGlobalVideoCall()
  const { t } = useLanguage()
  const label =
    t?.rooms?.videoCall?.pipReturnBanner ||
    "Bạn đang xem phòng trong cửa sổ nổi."
  const action = t?.rooms?.videoCall?.pipReturnToRoom || "Quay lại phòng"

  return (
    <div
      role="status"
      className="fixed left-1/2 top-3 z-[9997] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-white/95 px-4 py-2 text-sm text-gray-700 shadow-lg backdrop-blur dark:border-[#3F3F3F] dark:bg-[#1A1A1A]/95 dark:text-white"
    >
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={() => returnToCall?.()}
        className="shrink-0 rounded-full bg-[#990011] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#80000e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/50"
      >
        {action}
      </button>
    </div>
  )
}

/**
 * The original floating PiP widget used as a fallback for unsupported browsers.
 * Draggable, snaps to viewport corners.
 */
const FallbackPiPWidget = () => {
  const { position, constraintsRef, handleDragEnd } = usePiPDrag(true)

  return (
    <>
      {/* Drag boundary */}
      <div
        ref={constraintsRef}
        style={{
          position: "fixed",
          inset: "20px",
          pointerEvents: "none",
          zIndex: 9998,
        }}
      />

      <AnimatePresence>
        <Motion.div
          className="fixed z-[9999] w-[calc(100vw-40px)] max-w-[400px] flex flex-col rounded-[24px] overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.28),0_2px_8px_rgba(0,0,0,0.12)] bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] text-foreground dark:text-white cursor-grab active:cursor-grabbing select-none touch-none group"
          key="pip-widget"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1, x: position.x, y: position.y }}
          exit={{ opacity: 0, scale: 0.5 }}
          transition={{ type: "spring", stiffness: 350, damping: 30 }}
          drag
          dragConstraints={constraintsRef}
          dragElastic={0.1}
          dragMomentum={false}
          onDragEnd={handleDragEnd}
          style={{ position: "fixed", top: 0, left: 0 }}
        >
          <PiPWidgetContent isNativeWindow={false} />
        </Motion.div>
      </AnimatePresence>
    </>
  )
}

export default PiPWidget
