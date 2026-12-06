export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

export const GEOAPIFY_ATTRIBUTION =
  'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> | &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

/**
 * Resolves the primary raster tile configuration for the current theme.
 * Geoapify is used when `VITE_GEOAPIFY_API_KEY` is configured; otherwise the
 * public OpenStreetMap tiles are used so Leaflet never requests `?apiKey=undefined`.
 */
export function getMapTileConfig({
  isDark = false,
  apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY,
} = {}) {
  const trimmedKey = typeof apiKey === "string" ? apiKey.trim() : ""
  if (!trimmedKey) {
    return {
      provider: "osm",
      url: OSM_TILE_URL,
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }
  }

  const style = isDark ? "dark-matter" : "osm-bright"
  return {
    provider: "geoapify",
    url: `https://maps.geoapify.com/v1/tile/${style}/{z}/{x}/{y}{r}.png?apiKey=${encodeURIComponent(trimmedKey)}`,
    attribution: GEOAPIFY_ATTRIBUTION,
    maxZoom: 20,
  }
}
