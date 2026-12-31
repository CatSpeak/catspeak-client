import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { toast } from "react-hot-toast"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getCommunityPath } from "@/shared/utils/navigation"
import { getNavigate } from "@/features/video-call/hooks/useNavigateRef"
import {
  prepareDocumentPipWindow,
  syncDocumentPipTheme,
} from "@/features/video-call/utils/documentPipStyles"
import { store } from "@store"
import { setPiP, setPipFallbackMode } from "@/store/slices/videoCallSlice"

/**
 * Manages the native OS Document Picture-in-Picture window.
 * Copies stylesheets to maintain Tailwind/CSS styling and renders children via Portal.
 */
const DocumentPiPWindow = ({ children }) => {
  const [pipWindow, setPipWindow] = useState(null)
  const { returnToCall, exitPiP, dismissShareAutoPiP } = useGlobalVideoCall()
  const { t, language } = useLanguage()
  const tRef = useRef(t)
  const languageRef = useRef(language)
  const actionsRef = useRef({ returnToCall, exitPiP, dismissShareAutoPiP })

  useEffect(() => {
    tRef.current = t
    languageRef.current = language
  }, [t, language])

  useEffect(() => {
    actionsRef.current = { returnToCall, exitPiP, dismissShareAutoPiP }
  }, [returnToCall, exitPiP, dismissShareAutoPiP])

  useEffect(() => {
    let activePipWindow = null
    let themeObserver = null
    let isMounted = true
    let openedAt = 0

    const openPiP = async () => {
      try {
        if (!("documentPictureInPicture" in window)) return

        // Request a new window or use the one created in the click handler
        let newPipWindow
        if (window.__pipWindowPromise) {
          newPipWindow = await window.__pipWindowPromise
          window.__pipWindowPromise = null // Consume it
          window.__activePipWindow = newPipWindow
        } else if (window.__activePipWindow) {
          // StrictMode: reuse the window from the first mount
          newPipWindow = window.__activePipWindow
        } else {
          newPipWindow = await window.documentPictureInPicture.requestWindow({
            width: 400,
            height: 300,
          })
          window.__activePipWindow = newPipWindow
        }

        if (!newPipWindow || newPipWindow.closed) {
          // Never leave the user in an invisible PiP state.
          window.__activePipWindow = null
          window.__pipWindow = null
          store.dispatch(setPipFallbackMode(true))
          return
        }

        if (!isMounted && !store.getState().videoCall?.isPiP) {
          newPipWindow.close()
          window.__activePipWindow = null
          window.__pipWindow = null
          return
        }

        openedAt = Date.now()

        prepareDocumentPipWindow(newPipWindow)

        themeObserver = new MutationObserver(() => {
          syncDocumentPipTheme(newPipWindow)
        })
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class", "style"],
        })

        // Listen for user closing the OS window
        const handlePageHide = () => {
          if (!isMounted) return
          const trigger = store.getState().videoCall?.pipTrigger ?? "manual"
          const livedMs = Date.now() - openedAt
          if (livedMs < 500) {
            if (trigger === "auto-tab" || trigger === "auto-share") {
              // WHY (2026-12-31 / ADR-0025): Browser-rejected auto-PiP resets silently
              // without forcing the in-app fallback, navigating off /meet/, or toasting.
              store.dispatch(setPiP(false))
              window.__activePipWindow = null
              window.__pipWindow = null
              return
            }
            // A manual window that dies right after opening means the browser/WebView
            // refused Document PiP. Surface the in-app widget and leave /meet.
            store.dispatch(setPipFallbackMode(true))
            window.__activePipWindow = null
            window.__pipWindow = null
            const navigate = getNavigate()
            if (navigate && window.location.pathname.includes("/meet/")) {
              navigate(getCommunityPath(languageRef.current))
            }
            toast.success(
              tRef.current?.rooms?.videoCall?.pipFallback ||
                "Picture-in-Picture is blocked by your browser — showing the in-app mini player instead.",
              { icon: "🪟", duration: 5000 },
            )
            return
          }

          if (trigger === "auto-share") {
            actionsRef.current.dismissShareAutoPiP?.()
          }
          if (
            window.location.pathname.includes("/meet/") &&
            typeof actionsRef.current.exitPiP === "function"
          ) {
            actionsRef.current.exitPiP()
          } else {
            actionsRef.current.returnToCall?.()
          }
        }
        newPipWindow.addEventListener("pagehide", handlePageHide)

        activePipWindow = newPipWindow
        setPipWindow(newPipWindow)
      } catch (err) {
        console.error("Failed to open Document PiP window:", err)
        window.__activePipWindow = null
        window.__pipWindow = null
        // Document PiP blocked/failed → switch to the in-app floating widget.
        store.dispatch(setPipFallbackMode(true))
      }
    }

    openPiP()

    return () => {
      isMounted = false
      themeObserver?.disconnect()

      // Check current Redux state to see if we actually want to exit PiP
      // This prevents React 18 StrictMode from instantly closing the window on remount
      const isPiPActive = store.getState().videoCall?.isPiP

      if (!isPiPActive) {
        if (window.documentPictureInPicture?.window) {
          window.documentPictureInPicture.window.close()
        } else if (activePipWindow) {
          activePipWindow.close()
        }
        window.__activePipWindow = null
        window.__pipWindow = null
      }
    }
  }, [])

  if (!pipWindow) return null

  // Render children into the new window's body
  return createPortal(
    <div className="w-full h-full overflow-hidden m-0 p-0 bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white">{children}</div>,
    pipWindow.document.body,
  )
}

export default DocumentPiPWindow
