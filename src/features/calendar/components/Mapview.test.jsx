// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, expect, it, vi, beforeEach } from "vitest"

let capturedTileLayerProps = null
let tileLayerRenderCount = 0

vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }) => <div data-testid="map-container">{children}</div>,
  TileLayer: (props) => {
    tileLayerRenderCount += 1
    capturedTileLayerProps = props
    return <div data-testid="tile-layer" />
  },
  Marker: ({ children }) => <div data-testid="marker">{children}</div>,
  Popup: ({ children }) => <div data-testid="popup">{children}</div>,
  useMap: () => ({
    flyTo: vi.fn(),
    invalidateSize: vi.fn(),
    getContainer: () => null,
  }),
}))

vi.mock("leaflet/dist/leaflet.css", () => ({}))

vi.mock("leaflet", () => ({
  default: {
    Icon: {
      Default: {
        prototype: {},
        mergeOptions: vi.fn(),
      },
    },
  },
}))

vi.mock("./MapControl", () => ({
  default: () => <div data-testid="map-control" />,
}))

const geocodeMock = vi.hoisted(() => vi.fn(async () => null))
vi.mock("@/shared/utils/geocode", () => ({
  geocodeAddress: geocodeMock,
}))

let mockIsDark = false
vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: mockIsDark }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {} } }),
}))

import MapView, { getMapTileConfig, OSM_TILE_URL } from "./Mapview"

const mount = (element) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(element)
  })
  return { container, root }
}

const unmount = ({ container, root }) => {
  act(() => root.unmount())
  container.remove()
}

const fireTileError = () => {
  act(() => {
    capturedTileLayerProps.eventHandlers.tileerror()
  })
}

describe("MapView tile configuration and fallback", () => {
  beforeEach(() => {
    capturedTileLayerProps = null
    tileLayerRenderCount = 0
    mockIsDark = false
    geocodeMock.mockClear()
    vi.unstubAllEnvs()
  })

  it("uses osm-bright in light mode and dark-matter in dark mode when apiKey is set", () => {
    const light = getMapTileConfig({ isDark: false, apiKey: "test-geo-key" })
    const dark = getMapTileConfig({ isDark: true, apiKey: "test-geo-key" })

    expect(light.provider).toBe("geoapify")
    expect(light.url).toBe(
      "https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}{r}.png?apiKey=test-geo-key",
    )
    expect(dark.url).toBe(
      "https://maps.geoapify.com/v1/tile/dark-matter/{z}/{x}/{y}{r}.png?apiKey=test-geo-key",
    )
    expect(light.maxZoom).toBe(20)
    expect(light.attribution).toContain("geoapify.com")
  })

  it("falls back to OpenStreetMap tiles when apiKey is empty so no apiKey=undefined request is made", () => {
    const empty = getMapTileConfig({ isDark: false, apiKey: "" })
    const whitespace = getMapTileConfig({ isDark: true, apiKey: "   " })

    expect(empty.provider).toBe("osm")
    expect(empty.url).toBe(OSM_TILE_URL)
    expect(whitespace.url).toBe(OSM_TILE_URL)
    expect(empty.attribution).toContain("openstreetmap.org")
  })

  it("renders a Geoapify TileLayer when VITE_GEOAPIFY_API_KEY is configured", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "key-123")
    mockIsDark = true

    const mounted = mount(<MapView dayEvents={[]} />)
    expect(tileLayerRenderCount).toBeGreaterThan(0)
    expect(capturedTileLayerProps.url).toBe(
      "https://maps.geoapify.com/v1/tile/dark-matter/{z}/{x}/{y}{r}.png?apiKey=key-123",
    )
    expect(capturedTileLayerProps.maxZoom).toBe(20)
    expect(capturedTileLayerProps.subdomains).toBeUndefined()
    unmount(mounted)
  })

  it("renders OpenStreetMap TileLayer when VITE_GEOAPIFY_API_KEY is unset", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "")

    const mounted = mount(<MapView dayEvents={[]} />)
    expect(tileLayerRenderCount).toBeGreaterThan(0)
    expect(capturedTileLayerProps.url).toBe(OSM_TILE_URL)
    expect(capturedTileLayerProps.attribution).toContain("openstreetmap.org")
    unmount(mounted)
  })

  it("automatically falls back from Geoapify to OpenStreetMap on tileerror", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "key-123")

    const mounted = mount(<MapView dayEvents={[]} />)
    expect(capturedTileLayerProps.url).toContain("geoapify.com")

    fireTileError()

    expect(capturedTileLayerProps.url).toBe(OSM_TILE_URL)
    unmount(mounted)
  })

  it("shows a graceful fallback overlay with a Google Maps link when OSM also fails", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "key-123")

    const mounted = mount(
      <MapView
        dayEvents={[]}
        focusLocation={{
          id: "focus",
          lat: 10.77,
          lng: 106.7,
          title: "Offline event",
          address: "Hanoi",
        }}
      />,
    )

    fireTileError() // Geoapify → OSM
    fireTileError() // OSM → overlay

    expect(mounted.container.textContent).toContain("Unable to load the map.")
    const link = mounted.container.querySelector("a[href^='https://www.google.com/maps/search/']")
    expect(link).not.toBeNull()
    unmount(mounted)
  })

  it("uses direct ev.lat/ev.lng coordinates without calling the geocoder", async () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "")

    const mounted = mount(
      <MapView
        dayEvents={[
          {
            id: "ev-1",
            title: "Pinned event",
            lat: "10.77",
            lng: "106.7",
            location: "Hanoi",
          },
        ]}
      />,
    )

    await act(async () => {})

    expect(geocodeMock).not.toHaveBeenCalled()
    unmount(mounted)
  })
})
