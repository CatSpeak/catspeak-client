import React, { useEffect, useMemo, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { Maximize2, Minus, Plus } from "lucide-react"
import {
  formatVenuePopupHtml,
  getValidVenueCoordinates,
  VENUE_PIN_SVG_HTML,
} from "../../utils/calendarDetailUtils"
import { resolveSafeVenueText } from "../../utils/discoveryMapUtils"
import { OSM_ATTRIBUTION, OSM_TILE_URL, getMapTileConfig } from "../../utils/mapTiles"

const EventVenueMiniMap = ({ event, isDark = false, onExpand, expandButtonRef, t }) => {
  const cal = t?.calendar ?? t ?? {}
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const coords = useMemo(() => getValidVenueCoordinates(event), [event])
  const lat = coords?.lat ?? null
  const lng = coords?.lng ?? null
  const popupTitle = event?.title || cal.noTitle || ""
  const popupAddress = resolveSafeVenueText(event)

  useEffect(() => {
    if (typeof window === "undefined" || lat == null || lng == null) return undefined
    const node = containerRef.current
    if (!node || typeof L?.map !== "function") return undefined

    let map = null
    let tileLayer = null
    let observer = null
    let raf = null

    try {
      map = L.map(node, {
        center: [lat, lng],
        zoom: 15,
        zoomControl: false,
        attributionControl: true,
        scrollWheelZoom: false,
      })
      mapRef.current = map

      const cfg = getMapTileConfig({
        isDark,
        apiKey: import.meta.env?.VITE_GEOAPIFY_API_KEY,
      })
      let fellBack = cfg.provider === "osm"
      tileLayer = L.tileLayer?.(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: cfg.maxZoom,
      })

      if (typeof tileLayer?.on === "function") {
        tileLayer.on("tileerror", () => {
          if (fellBack || !map) return
          fellBack = true
          try {
            map.removeLayer?.(tileLayer)
            const osmLayer = L.tileLayer?.(OSM_TILE_URL, {
              attribution: OSM_ATTRIBUTION,
              maxZoom: 19,
            })
            osmLayer?.addTo?.(map)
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
      marker?.bindPopup?.(formatVenuePopupHtml(popupTitle, popupAddress))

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
  }, [lat, lng, isDark, popupTitle, popupAddress])

  if (!coords) return null

  const expandLabel = cal.workspaceMapExpand || "Mở rộng bản đồ"
  const zoomInLabel = cal.workspaceMapZoomIn || "Phóng to bản đồ"
  const zoomOutLabel = cal.workspaceMapZoomOut || "Thu nhỏ bản đồ"

  return (
    <div className="relative isolate h-[180px] sm:h-[200px] w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-neutral-100 dark:bg-[#1A1A1A]">
      <div ref={containerRef} className="h-full w-full z-0" />

      <button
        ref={expandButtonRef}
        type="button"
        onClick={() => onExpand?.(event, coords)}
        aria-label={expandLabel}
        title={expandLabel}
        className="absolute right-2.5 top-2.5 z-[450] inline-flex h-11 w-11 min-h-[44px] min-w-[44px] sm:h-10 sm:w-10 sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-full border border-zinc-200 dark:border-zinc-700 bg-white/95 dark:bg-[#1A1A1A]/95 text-zinc-700 dark:text-zinc-200 shadow-md backdrop-blur-sm transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
      >
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="absolute bottom-7 right-2.5 z-[450] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut?.()}
          aria-label={zoomOutLabel}
          title={zoomOutLabel}
          className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] sm:h-9 sm:w-9 sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white/95 dark:bg-[#1A1A1A]/95 text-zinc-700 dark:text-zinc-200 shadow-md backdrop-blur-sm transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn?.()}
          aria-label={zoomInLabel}
          title={zoomInLabel}
          className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] sm:h-9 sm:w-9 sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg bg-[var(--cath-primary)] text-white shadow-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export default EventVenueMiniMap
