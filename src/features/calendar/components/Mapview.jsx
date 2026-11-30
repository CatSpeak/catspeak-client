import React, { useState, useEffect, useRef } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import MapControl from "./MapControl"
import { geocodeAddress } from "@/shared/utils/geocode"
import { useTheme } from "@/shared/context/ThemeContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  extractCoordsFromMapUrl,
  isGoogleMapsUrl,
  isUrl,
  normalizeUrl,
} from "@/shared/utils/locationLink"

// Fix Leaflet default marker icon
delete L.Icon.Default.prototype._getIconUrl

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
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

export default function MapView({
  dayEvents = [],
  selectedEvent = null,
  focusLocation = null,
}) {
  const { isDark } = useTheme()
  const { t } = useLanguage()
  const cal = t.calendar || {}
  const [markers, setMarkers] = useState([])
  const [activeCenter, setActiveCenter] = useState(DEFAULT_POS)
  const [flyTrigger, setFlyTrigger] = useState(0)
  const autoFocusedRef = useRef(false)

  const tileUrl = isDark
    ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
    : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"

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

        // A map URL can carry its own coordinates; never send that URL to Geoapify.
        let coords = locationIsUrl
          ? extractCoordsFromMapUrl(baseLocation)
          : null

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

  return (
    <div className="relative w-full h-[360px] md:h-[420px] overflow-hidden">
      <MapContainer
        center={activeCenter}
        zoom={15}
        zoomControl={false}
        scrollWheelZoom
        className="w-full h-full"
      >
        <TileLayer
          key={tileUrl}
          attribution="&copy; OpenStreetMap contributors &copy; CARTO"
          url={tileUrl}
          subdomains="abcd"
        />

        {markers.map((marker) => (
          <Marker key={marker.id} position={[marker.lat, marker.lng]}>
            <Popup>
              <div className="min-w-[220px]">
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
                <div className="min-w-[220px]">
                  <div className="font-semibold">{focusLocation.title}</div>

                  <div className="text-sm text-gray-600 mt-1">
                    {focusLocation.address}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

        <MapFlyTo center={activeCenter} key={flyTrigger} />
        <MapControl />
      </MapContainer>
    </div>
  )
}
