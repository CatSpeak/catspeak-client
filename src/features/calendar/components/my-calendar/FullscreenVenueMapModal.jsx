import React, { useCallback, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { MapPin, Minus, Plus, X } from "lucide-react"
import { formatVenuePopupHtml, VENUE_PIN_SVG_HTML } from "../../utils/calendarDetailUtils"
import { hasValidCoords, resolveSafeVenueText } from "../../utils/discoveryMapUtils"
import { OSM_ATTRIBUTION, OSM_TILE_URL, getMapTileConfig } from "../../utils/mapTiles"

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const FullscreenVenueMapModal = ({
  open,
  event,
  coords,
  isDark = false,
  onClose,
  returnFocusRef,
  t,
}) => {
  const cal = t?.calendar ?? t ?? {}
  const dialogRef = useRef(null)
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const closeBtnRef = useRef(null)

  const hasCoords = Boolean(open && coords && hasValidCoords(coords.lat, coords.lng))
  const lat = hasCoords ? Number(coords.lat) : null
  const lng = hasCoords ? Number(coords.lng) : null
  const popupTitle = event?.title || cal.noTitle || ""
  const title = popupTitle || cal.mapTitle || "Bản đồ"
  const popupAddress = resolveSafeVenueText(event)

  const handleClose = useCallback(() => {
    onClose?.()
    returnFocusRef?.current?.focus?.()
  }, [onClose, returnFocusRef])

  useEffect(() => {
    if (!hasCoords || typeof document === "undefined") return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    closeBtnRef.current?.focus?.()

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation?.()
        handleClose()
        return
      }
      if (e.key === "Tab") {
        const dialogNode = dialogRef.current
        if (!dialogNode) return
        const focusables = [...dialogNode.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
          (el) => el.getAttribute("tabindex") !== "-1" && !el.hasAttribute("disabled"),
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement
        if (e.shiftKey) {
          if (active === first || !dialogNode.contains(active)) {
            e.preventDefault()
            last.focus()
          }
        } else if (active === last || !dialogNode.contains(active)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener("keydown", onKeyDown, true)
    return () => {
      window.removeEventListener("keydown", onKeyDown, true)
      document.body.style.overflow = prevOverflow
    }
  }, [hasCoords, handleClose])

  useEffect(() => {
    if (!hasCoords || typeof window === "undefined" || lat == null || lng == null) return undefined
    const node = containerRef.current
    if (!node || typeof L?.map !== "function") return undefined

    let map = null
    let observer = null
    let raf = null

    try {
      map = L.map(node, {
        center: [lat, lng],
        zoom: 16,
        zoomControl: false,
        attributionControl: true,
        scrollWheelZoom: true,
        fadeAnimation: false,
      })
      mapRef.current = map

      const cfg = getMapTileConfig({
        isDark,
        apiKey: import.meta.env?.VITE_GEOAPIFY_API_KEY,
      })
      let fellBack = cfg.provider === "osm"
      const tileLayer = L.tileLayer?.(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: cfg.maxZoom,
      })

      if (typeof tileLayer?.on === "function") {
        tileLayer.on("tileerror", () => {
          if (fellBack || !map) return
          fellBack = true
          try {
            map.removeLayer?.(tileLayer)
            L.tileLayer?.(OSM_TILE_URL, {
              attribution: OSM_ATTRIBUTION,
              maxZoom: 19,
            })?.addTo?.(map)
          } catch {
            // ignore tile fallback error after unmount
          }
        })
      }
      tileLayer?.addTo?.(map)

      const pinIcon =
        typeof L.divIcon === "function"
          ? L.divIcon({
              className: "catspeak-venue-pin",
              html: VENUE_PIN_SVG_HTML,
              iconSize: [32, 40],
              iconAnchor: [16, 38],
              popupAnchor: [0, -34],
            })
          : undefined

      const marker = L.marker?.([lat, lng], pinIcon ? { icon: pinIcon } : undefined)
      marker?.addTo?.(map)
      marker?.bindPopup?.(formatVenuePopupHtml(popupTitle, popupAddress), {
        className: "catspeak-venue-popup",
      })
      marker?.openPopup?.()
      const popupEl = marker?.getPopup?.()?.getElement?.()
      if (popupEl) {
        popupEl.style.opacity = "1"
        popupEl.style.transition = "none"
      }

      const invalidate = () => {
        try {
          map?.invalidateSize?.()
        } catch {
          // ignore
        }
      }
      raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame(invalidate) : null
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(invalidate)
        observer.observe(node)
      }
    } catch {
      map = null
    }

    return () => {
      if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf)
      observer?.disconnect?.()
      mapRef.current = null
      try {
        map?.remove?.()
      } catch {
        // ignore Leaflet cleanup errors
      }
    }
  }, [hasCoords, lat, lng, isDark, popupTitle, popupAddress])

  if (!hasCoords || typeof document === "undefined") return null

  const closeLabel = cal.workspaceMapClose || "Đóng bản đồ toàn màn hình"
  const zoomInLabel = cal.workspaceMapZoomIn || "Phóng to bản đồ"
  const zoomOutLabel = cal.workspaceMapZoomOut || "Thu nhỏ bản đồ"

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[1400] bg-neutral-100 dark:bg-[#1A1A1A]"
    >
      <div
        ref={containerRef}
        className="h-full w-full z-0 [&_.catspeak-venue-popup]:!opacity-100 [&_.catspeak-venue-popup]:!transition-none [&_.catspeak-venue-popup_.leaflet-popup-content-wrapper]:!rounded-xl [&_.catspeak-venue-popup_.leaflet-popup-content-wrapper]:!bg-white [&_.catspeak-venue-popup_.leaflet-popup-content-wrapper]:!opacity-100 [&_.catspeak-venue-popup_.leaflet-popup-content-wrapper]:!shadow-lg [&_.catspeak-venue-popup_.leaflet-popup-tip]:!bg-white [&_.catspeak-venue-popup_.leaflet-popup-close-button]:!text-zinc-500 [&_.catspeak-venue-popup_.leaflet-popup-close-button]:hover:!text-zinc-900"
      />

      <div className="pointer-events-none absolute left-3 top-3 right-16 z-[1250] flex">
        <div className="pointer-events-auto inline-flex max-w-md items-start gap-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white/95 dark:bg-[#1A1A1A]/95 px-3.5 py-2.5 shadow-lg backdrop-blur-sm">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cath-red-accessible)]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-50">{title}</p>
            {popupAddress && <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-300">{popupAddress}</p>}
          </div>
        </div>
      </div>

      <button
        ref={closeBtnRef}
        type="button"
        onClick={handleClose}
        aria-label={closeLabel}
        title={closeLabel}
        className="absolute right-3 top-3 z-[1250] inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-zinc-200 dark:border-zinc-700 bg-white/95 dark:bg-[#1A1A1A]/95 text-zinc-800 dark:text-zinc-100 shadow-lg backdrop-blur-sm transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="absolute right-3 bottom-8 z-[1250] flex items-center gap-2">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut?.()}
          aria-label={zoomOutLabel}
          title={zoomOutLabel}
          className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white/95 dark:bg-[#1A1A1A]/95 text-zinc-800 dark:text-zinc-100 shadow-lg backdrop-blur-sm transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn?.()}
          aria-label={zoomInLabel}
          title={zoomInLabel}
          className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[var(--cath-primary)] text-white shadow-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body,
  )
}

export default FullscreenVenueMapModal
