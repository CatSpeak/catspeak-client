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
  useMap: () => ({ flyTo: vi.fn() }),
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

vi.mock("@/shared/utils/geocode", () => ({
  geocodeAddress: vi.fn(async () => null),
}))

let mockIsDark = false
vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: mockIsDark }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {} } }),
}))

import MapView, { getMapTileConfig } from "./Mapview"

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

describe("MapView Geoapify tile configuration", () => {
  beforeEach(() => {
    capturedTileLayerProps = null
    tileLayerRenderCount = 0
    mockIsDark = false
    vi.unstubAllEnvs()
  })

  it("uses osm-bright in light mode and dark-matter in dark mode when apiKey is set", () => {
    const light = getMapTileConfig({ isDark: false, apiKey: "test-geo-key" })
    const dark = getMapTileConfig({ isDark: true, apiKey: "test-geo-key" })

    expect(light.url).toBe(
      "https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}{r}.png?apiKey=test-geo-key",
    )
    expect(dark.url).toBe(
      "https://maps.geoapify.com/v1/tile/dark-matter/{z}/{x}/{y}{r}.png?apiKey=test-geo-key",
    )
    expect(light.maxZoom).toBe(20)
    expect(light.attribution).toContain("geoapify.com")
  })

  it("omits tile URL when apiKey is empty so Leaflet never requests apiKey=undefined", () => {
    const empty = getMapTileConfig({ isDark: false, apiKey: "" })
    const whitespace = getMapTileConfig({ isDark: true, apiKey: "   " })

    expect(empty.url).toBeNull()
    expect(whitespace.url).toBeNull()
  })

  it("renders TileLayer with Geoapify URL when VITE_GEOAPIFY_API_KEY is configured", () => {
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

  it("skips TileLayer safely when VITE_GEOAPIFY_API_KEY is unset", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "")

    const mounted = mount(<MapView dayEvents={[]} />)
    expect(tileLayerRenderCount).toBe(0)
    expect(capturedTileLayerProps).toBeNull()
    unmount(mounted)
  })
})
