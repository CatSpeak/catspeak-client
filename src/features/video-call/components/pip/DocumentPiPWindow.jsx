import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { toast } from "react-hot-toast"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getCommunityPath } from "@/shared/utils/navigation"
import { getNavigate } from "@/features/video-call/hooks/useNavigateRef"
import { store } from "@store"
import { setPipFallbackMode } from "@/store/slices/videoCallSlice"

/**
 * Manages the native OS Document Picture-in-Picture window.
 * Copies stylesheets to maintain Tailwind/CSS styling and renders children via Portal.
 */
const DocumentPiPWindow = ({ children }) => {
  const [pipWindow, setPipWindow] = useState(null)
  const { returnToCall } = useGlobalVideoCall()
  const { t, language } = useLanguage()
  const tRef = useRef(t)
  const languageRef = useRef(language)

  useEffect(() => {
    tRef.current = t
    languageRef.current = language
  }, [t, language])

  useEffect(() => {
    let activePipWindow = null
    let themeObserver = null
    let isMounted = true
    let openedAt = 0

    const openPiP = async () => {
      try {
        const isDesktopWindowPiP =
          typeof window !== "undefined" &&
          window.catspeakDesktop?.supportsWindowPiP === true
        if (!isDesktopWindowPiP && !("documentPictureInPicture" in window)) {
          return
        }

        // Request a new window or use the one created in the click handler
        let newPipWindow
        if (window.__pipWindowPromise) {
          newPipWindow = await window.__pipWindowPromise
          window.__pipWindowPromise = null // Consume it
          window.__activePipWindow = newPipWindow
        } else if (window.__activePipWindow && !window.__activePipWindow.closed) {
          // StrictMode: reuse the window from the first mount
          newPipWindow = window.__activePipWindow
        } else if (isDesktopWindowPiP) {
          newPipWindow = window.open(
            "about:blank",
            "catspeak-pip",
            "width=400,height=300",
          )
          window.__activePipWindow = newPipWindow
        } else {
          newPipWindow = await window.documentPictureInPicture.requestWindow({
            width: 400,
            height: 300,
          })
          window.__activePipWindow = newPipWindow
        }

        if (!newPipWindow || newPipWindow.closed) {
          // Never leave the user in an invisible PiP state.
          store.dispatch(setPipFallbackMode(true))
          return
        }

        if (!isMounted && !store.getState().videoCall.isPiP) {
          newPipWindow.close()
          window.__activePipWindow = null
          window.__pipWindow = null
          return
        }

        openedAt = Date.now()
        newPipWindow.document.title = document.title || "Catspeak"

        // Copy styles from main document to PiP document using cloneNode.
        // Resolve relative stylesheet hrefs to absolute URLs so they load in about:blank windows.
        const styleElements = document.querySelectorAll(
          'link[rel="stylesheet"], style',
        )
        styleElements.forEach((el) => {
          try {
            const clone = el.cloneNode(true)
            if (el.tagName === "LINK" && el.href) {
              clone.setAttribute("href", el.href)
            }
            newPipWindow.document.head.appendChild(clone)
          } catch (e) {
            console.warn("Failed to copy style element to PiP window:", e)
          }
        })

        // Ensure the PiP document fills the OS popup without scrollbars.
        const resetStyle = newPipWindow.document.createElement("style")
        resetStyle.textContent =
          "html, body { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; }"
        newPipWindow.document.head.appendChild(resetStyle)

        // Copy tailwind dark mode classes or other classes on body/html
        const syncTheme = () => {
          if (!newPipWindow || newPipWindow.closed) return
  
          newPipWindow.document.documentElement.className = document.documentElement.className
          newPipWindow.document.documentElement.style.colorScheme =
            document.documentElement.style.colorScheme
          newPipWindow.document.body.className = document.body.className
          const isDark = document.documentElement.classList.contains("dark")
          newPipWindow.document.body.style.backgroundColor = isDark
            ? "#1A1A1A"
            : "#FFFFFF"
        }
        syncTheme()

        themeObserver = new MutationObserver(syncTheme)
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class", "style"],
        })

        // Listen for user closing the OS window (both pagehide and beforeunload
        // so Electron popup windows and Chrome Document PiP both fire once).
        let closeHandled = false
        const handlePageHide = () => {
          if (!isMounted || closeHandled) return
          closeHandled = true
          // A window that dies right after opening means the browser/WebView
          // refused Document PiP. Do not silently return to the call page —
          // surface the in-app widget and leave /meet if we are still there.
          const livedMs = Date.now() - openedAt
          if (livedMs < 500) {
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
          // If the user manually closes the window from OS (X button), return them to call
          returnToCall()
        }
        newPipWindow.addEventListener("pagehide", handlePageHide)
        newPipWindow.addEventListener("beforeunload", handlePageHide)

        activePipWindow = newPipWindow
        setPipWindow(newPipWindow)
      } catch (err) {
        console.error("Failed to open Document PiP window:", err)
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
      const isPiPActive = store.getState().videoCall.isPiP
      
      if (!isPiPActive) {
        if (window.documentPictureInPicture?.window) {
          window.documentPictureInPicture.window.close()
        } else if (activePipWindow && !activePipWindow.closed) {
          activePipWindow.close()
        }
        window.__activePipWindow = null
        window.__pipWindow = null
      }
    }
  }, [returnToCall])

  if (!pipWindow) return null

  // Render children into the new window's body
  return createPortal(
    <div className="w-full h-full overflow-hidden m-0 p-0 bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white">{children}</div>,
    pipWindow.document.body,
  )
}

export default DocumentPiPWindow
