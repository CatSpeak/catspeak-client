import React, { useState, useEffect, useRef, useCallback } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png"
import markerIcon from "leaflet/dist/images/marker-icon.png"
import markerShadow from "leaflet/dist/images/marker-shadow.png"
import { MapPinOff } from "lucide-react"
import MapControl from "./MapControl"
import { geocodeAddress } from "@/shared/utils/geocode"
import { useTheme } from "@/shared/context/ThemeContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  extractCoordsFromMapUrl,
  googleMapsSearchUrl,
  isGoogleMapsUrl,
  isUrl,
  normalizeUrl,
} from "@/shared/utils/locationLink"
import {
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  getMapTileConfig,
} from "../utils/mapTiles"

// Preserve the historical public exports of this module for callers/tests.
/* eslint-disable react-refresh/only-export-components */
export { OSM_ATTRIBUTION, OSM_TILE_URL, getMapTileConfig }

/* eslint-disable react-hooks/set-state-in-effect -- Leaflet is an external map
   system: marker/focus state is synchronised from its geocoder results. */

// Bundle Leaflet marker icons locally — never depend on a runtime CDN.
delete L.Icon.Default.prototype._getIconUrl

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

const DEFAULT_POS = [10.8385, 106.6764]

// Cache geocode theo địa chỉ
const geocodeCache = {}

const getMapEventKey = (ev) => ev?.occurrenceId ?? ev?.eventId ?? ev?.id

function MapFlyTo({ center }) {
  const map = useMap()

  useEffect(() => {
    if (center) {
      map.flyTo(center, 15, {
        animate: true,
        duration: 1.2,
      })
    }
  }, [center, map])

  return null
}

/**
 * Keeps Leaflet's internal size in sync with its container. Mobile tabs and
 * modals mount the map while it is hidden/clipped, so `invalidateSize` must run
 * on mount, on every resize, and whenever the `visible` flag flips back on.
 */
function MapInvalidateSize({ visible = true }) {
  const map = useMap()

  useEffect(() => {
    if (!visible) return

    const invalidate = () => {
      if (map && typeof map.invalidateSize === "function") {
        map.invalidateSize()
      }
    }

    invalidate()

    const raf =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(invalidate)
        : null

    let observer = null
    const node =
      map && typeof map.getContainer === "function" ? map.getContainer() : null

    if (node && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(invalidate)
      observer.observe(node)
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", invalidate)
    }

    return () => {
      if (raf && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(raf)
      }
      if (observer) observer.disconnect()
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", invalidate)
      }
    }
  }, [map, visible])

  return null
}

export default function MapView({
  dayEvents = [],
  selectedEvent = null,
  focusLocation = null,
  compact = false,
  heightClass = "",
  visible = true,
}) {
  const { isDark } = useTheme()
  const { t } = useLanguage()
  const cal = t.calendar || {}
  const [markers, setMarkers] = useState([])
  const [activeCenter, setActiveCenter] = useState(DEFAULT_POS)
  const [flyTrigger, setFlyTrigger] = useState(0)
  const autoFocusedRef = useRef(false)

  const primaryConfig = getMapTileConfig({ isDark })
  const [useOsm, setUseOsm] = useState(primaryConfig.provider === "osm")
  const [tileFailed, setTileFailed] = useState(false)

  const activeTileConfig = useOsm
    ? { url: OSM_TILE_URL, attribution: OSM_ATTRIBUTION, maxZoom: 19 }
    : primaryConfig

  const handleTileError = useCallback(() => {
    if (!useOsm && primaryConfig.provider === "geoapify") {
      setUseOsm(true)
      return
    }
    setTileFailed(true)
  }, [useOsm, primaryConfig.provider])

  useEffect(() => {
    let cancelled = false

    async function loadMarkers() {
      const result = []

      for (const ev of dayEvents) {
        // Kiểm tra cancelled ngay đầu mỗi vòng lặp
        if (cancelled) break

        if (ev.isOnline) continue

        const baseLocation = (ev.location || ev.address || "").trim()
        const locationIsUrl = isUrl(baseLocation)

        const parts = []
        if (baseLocation && !locationIsUrl) parts.push(baseLocation)
        if (ev.cityName && ev.cityName.trim()) parts.push(ev.cityName.trim())
        if (ev.countryName && ev.countryName.trim())
          parts.push(ev.countryName.trim())

        const address = parts.join(", ")

        // Direct coordinates provided by the API skip geocoding entirely.
        const directLat = ev.lat != null && ev.lat !== "" ? Number(ev.lat) : NaN
        const directLngSource = ev.lng ?? ev.lon
        const directLng =
          directLngSource != null && directLngSource !== ""
            ? Number(directLngSource)
            : NaN

        let coords =
          Number.isFinite(directLat) && Number.isFinite(directLng)
            ? { lat: directLat, lng: directLng }
            : null

        // A map URL can carry its own coordinates; never send that URL to Geoapify.
        if (!coords && locationIsUrl) {
          coords = extractCoordsFromMapUrl(baseLocation)
        }

        if (!coords && address.trim()) {
          const cacheKey = address.toLowerCase().trim()
          coords = geocodeCache[cacheKey]

          if (coords === undefined) {
            try {
              coords = await geocodeAddress(address)
              geocodeCache[cacheKey] = coords ?? null
            } catch (err) {
              console.error("Geocode failed:", err)
              geocodeCache[cacheKey] = null
              coords = null
            }
          }
        }

        if (cancelled) break
        if (!coords) continue

        // Check for exact coordinate overlaps to offset markers slightly
        const overlapCount = result.filter(
          (m) => m.lat === coords.lat && m.lng === coords.lng,
        ).length

        let lat = coords.lat
        let lng = coords.lng

        if (overlapCount > 0) {
          // Add a tiny offset (~5-10 meters) so markers don't perfectly overlap
          const offsetLat = (Math.random() - 0.5) * 0.00015
          const offsetLng = (Math.random() - 0.5) * 0.00015
          lat += offsetLat
          lng += offsetLng
        }

        result.push({
          id: getMapEventKey(ev),
          title: ev.title,
          address: address || (locationIsUrl ? "" : baseLocation),
          locationUrl: locationIsUrl ? normalizeUrl(baseLocation) : null,
          isGoogleMaps: isGoogleMapsUrl(baseLocation),
          lat,
          lng,
          originalLat: coords.lat,
          originalLng: coords.lng,
        })
      }

      if (!cancelled) {
        setMarkers(result)
      }
    }

    if (dayEvents.length) {
      loadMarkers()
    } else {
      setMarkers([])
    }

    return () => {
      cancelled = true
    }
  }, [dayEvents])

  useEffect(() => {
    autoFocusedRef.current = false
  }, [dayEvents])

  useEffect(() => {
    // An explicit focus (from an address click) takes priority.
    if (
      focusLocation &&
      focusLocation.lat != null &&
      focusLocation.lng != null
    ) {
      setActiveCenter([focusLocation.lat, focusLocation.lng])
      setFlyTrigger((prev) => prev + 1)
      return
    }

    if (!selectedEvent) {
      return
    }

    const selectedId = getMapEventKey(selectedEvent)

    const marker = markers.find((m) => String(m.id) === String(selectedId))

    if (marker) {
      setActiveCenter([marker.lat, marker.lng])
      setFlyTrigger((prev) => prev + 1)
    }
  }, [selectedEvent, markers, focusLocation])

  useEffect(() => {
    if (selectedEvent || focusLocation) return
    if (markers.length === 0 || autoFocusedRef.current) return

    autoFocusedRef.current = true
    setActiveCenter([markers[0].lat, markers[0].lng])
    setFlyTrigger((prev) => prev + 1)
  }, [markers, selectedEvent, focusLocation])

  const fallbackQuery =
    focusLocation && focusLocation.lat != null && focusLocation.lng != null
      ? `${focusLocation.lat},${focusLocation.lng}`
      : markers[0]?.address || ""
  const fallbackHref = fallbackQuery.trim()
    ? googleMapsSearchUrl(fallbackQuery)
    : ""

  const height = heightClass || (compact ? "h-[220px]" : "h-[360px] md:h-[420px]")

  return (
    <div
      className={`relative w-full ${height} overflow-hidden bg-neutral-100 dark:bg-[#1A1A1A]`}
    >
      <MapContainer
        center={activeCenter}
        zoom={15}
        zoomControl={false}
        scrollWheelZoom
        className="w-full h-full"
      >
        {!tileFailed && (
          <TileLayer
            key={activeTileConfig.url}
            attribution={activeTileConfig.attribution}
            url={activeTileConfig.url}
            maxZoom={activeTileConfig.maxZoom}
            eventHandlers={{ tileerror: handleTileError }}
          />
        )}

        {markers.map((marker) => (
          <Marker key={marker.id} position={[marker.lat, marker.lng]}>
            <Popup>
              <div className="min-w-[220px] text-gray-900">
                <div className="font-semibold">{marker.title}</div>

                {marker.address && (
                  <div className="text-sm text-gray-600 mt-1">
                    {marker.address}
                  </div>
                )}

                {marker.locationUrl && (
                  <a
                    href={marker.locationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm font-medium text-[#990011] hover:underline"
                  >
                    {marker.isGoogleMaps
                      ? cal.openMaps || "Mở Google Maps"
                      : cal.openThisLink || "Mở liên kết này"}
                  </a>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {focusLocation &&
          focusLocation.lat != null &&
          focusLocation.lng != null &&
          !markers.some(
            (m) => String(m.id) === String(focusLocation.id),
          ) && (
            <Marker position={[focusLocation.lat, focusLocation.lng]}>
              <Popup>
                <div className="min-w-[220px] text-gray-900">
                  <div className="font-semibold">{focusLocation.title}</div>

                  <div className="text-sm text-gray-600 mt-1">
                    {focusLocation.address}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

        <MapFlyTo center={activeCenter} key={flyTrigger} />
        <MapInvalidateSize visible={visible} />
        <MapControl />
      </MapContainer>

      {tileFailed && (
        <div className="absolute inset-0 z-[1000] flex flex-col items-center justify-center gap-3 bg-neutral-100 dark:bg-[#1A1A1A] p-6 text-center">
          <MapPinOff className="w-8 h-8 text-gray-400 dark:text-neutral-500" />
          <p className="text-sm font-medium text-gray-700 dark:text-neutral-200">
            {cal.mapUnavailable || "Unable to load the map."}
          </p>
          {fallbackHref && (
            <a
              href={fallbackHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-full bg-[#990011] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7a000e] transition-colors"
            >
              {cal.openMaps || "Mở Google Maps"}
            </a>
          )}
        </div>
      )}
    </div>
  )
}
