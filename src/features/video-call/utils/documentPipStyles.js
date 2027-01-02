/**
 * Theme and stylesheet synchronization helpers for native Document Picture-in-Picture windows.
 * Called immediately upon requestWindow() resolution so the floating window opens
 * already themed and styled without a white flash.
 */

const DARK_BG = "#1A1A1A"
const LIGHT_BG = "#FFFFFF"

/**
 * Sync light/dark classes, colorScheme, and body surface styles from the main document
 * into the Document PiP window.
 *
 * @param {Window|null|undefined} pipWin
 */
export const syncDocumentPipTheme = (pipWin) => {
  if (!pipWin || pipWin.closed) return
  const pipDoc = pipWin.document
  if (!pipDoc?.documentElement || !pipDoc?.body) return

  const mainRoot = document.documentElement
  pipDoc.documentElement.className = mainRoot.className
  pipDoc.documentElement.style.colorScheme = mainRoot.style.colorScheme
  pipDoc.body.className = document.body.className

  const isDark = mainRoot.classList.contains("dark")
  pipDoc.documentElement.style.height = "100%"
  pipDoc.body.style.backgroundColor = isDark ? DARK_BG : LIGHT_BG
  pipDoc.body.style.height = "100%"
  pipDoc.body.style.margin = "0"
  pipDoc.body.style.padding = "0"
  pipDoc.body.style.overflow = "hidden"
}

/**
 * Apply theme and copy stylesheets from the main document into the Document PiP window.
 * Idempotent across repeated calls for the same window.
 *
 * @param {Window|null|undefined} pipWin
 */
export const prepareDocumentPipWindow = (pipWin) => {
  if (!pipWin || pipWin.closed) return
  const pipDoc = pipWin.document
  if (!pipDoc?.documentElement) return

  syncDocumentPipTheme(pipWin)
  pipDoc.title = document.title || "Catspeak"

  if (pipDoc.documentElement.dataset?.catspeakStylesInjected === "1") {
    return
  }

  if (pipDoc.head) {
    const styleElements = document.querySelectorAll(
      'link[rel="stylesheet"], style',
    )
    styleElements.forEach((el) => {
      try {
        const clone = el.cloneNode(true)
        if (el.tagName === "LINK" && el.href) {
          clone.setAttribute("href", el.href)
        }
        pipDoc.head.appendChild(clone)
      } catch {
        /* ignore stylesheet clone errors */
      }
    })
  }

  try {
    if (
      document.adoptedStyleSheets &&
      document.adoptedStyleSheets.length > 0 &&
      "adoptedStyleSheets" in pipDoc
    ) {
      pipDoc.adoptedStyleSheets = [...document.adoptedStyleSheets]
    }
  } catch {
    /* ignore adoptedStyleSheets sharing errors across documents */
  }

  if (pipDoc.documentElement.dataset) {
    pipDoc.documentElement.dataset.catspeakStylesInjected = "1"
  }
}
