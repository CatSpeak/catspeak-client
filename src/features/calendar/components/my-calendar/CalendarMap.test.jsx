// @vitest-environment happy-dom
import React, { act, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const leafletState = vi.hoisted(() => ({
  bindPopupHtmls: [],
  mapCalls: [],
  removeCalls: 0,
}))

vi.mock("leaflet", () => ({
  default: {
    map: vi.fn((_node, opts) => {
      leafletState.mapCalls.push(opts)
      return {
        remove: vi.fn(() => {
          leafletState.removeCalls += 1
        }),
        removeLayer: vi.fn(),
        invalidateSize: vi.fn(),
        zoomIn: vi.fn(),
        zoomOut: vi.fn(),
      }
    }),
    tileLayer: vi.fn(() => ({ on: vi.fn(), addTo: vi.fn() })),
    divIcon: vi.fn((opts) => opts),
    marker: vi.fn(() => ({
      addTo: vi.fn(),
      bindPopup: vi.fn((html) => {
        leafletState.bindPopupHtmls.push(html)
      }),
      openPopup: vi.fn(),
    })),
  },
}))

import CalendarDetailPanel from "./CalendarDetailPanel"
import CalendarSidePanelContainer from "./CalendarSidePanelContainer"
import EventVenueMiniMap from "./EventVenueMiniMap"
import FullscreenVenueMapModal from "./FullscreenVenueMapModal"
import { EVENT_TYPE_KEYS } from "../../data/calendarConstants"

let container
let root

const renderNode = (node) => {
  act(() => {
    root.render(<MemoryRouter>{node}</MemoryRouter>)
  })
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  leafletState.bindPopupHtmls = []
  leafletState.mapCalls = []
  leafletState.removeCalls = 0
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

describe("Calendar Venue Mini-Map & FullscreenVenueMapModal", () => {
  it("mounts mini-map for offline event with valid coordinates and escapes HTML in popup", () => {
    renderNode(
      <CalendarDetailPanel
        event={{
          id: "off-map-1",
          eventId: 50,
          eventType: EVENT_TYPE_KEYS.MY_EVENT,
          isOnline: false,
          title: '<img src=x onerror=alert(1)> Meetup',
          location: '<script>alert("xss")</script> Hanoi',
          latitude: 21.0285,
          longitude: 105.8542,
          startTime: "2026-05-06T09:00:00Z",
        }}
        onClose={vi.fn()}
      />,
    )

    expect(container.querySelector('button[aria-label="Mở rộng bản đồ"]')).toBeTruthy()
    expect(leafletState.mapCalls.length).toBeGreaterThanOrEqual(1)
    expect(leafletState.bindPopupHtmls).toHaveLength(1)
    const popupHtml = leafletState.bindPopupHtmls[0]
    expect(popupHtml).not.toContain("<img")
    expect(popupHtml).not.toContain("<script")
    expect(popupHtml).toContain("&lt;img src=x onerror=alert(1)&gt;")
    expect(popupHtml).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;")
  })

  it("does not render mini-map for online events, missing coordinates, or (0, 0)", () => {
    const cases = [
      {
        id: "online-ev",
        eventId: 51,
        isOnline: true,
        latitude: 21.0285,
        longitude: 105.8542,
      },
      {
        id: "no-coords",
        eventId: 52,
        isOnline: false,
        location: "Hanoi",
      },
      {
        id: "zero-coords",
        eventId: 53,
        isOnline: false,
        latitude: 0,
        longitude: 0,
      },
    ]

    for (const ev of cases) {
      renderNode(
        <CalendarDetailPanel
          event={{
            ...ev,
            eventType: EVENT_TYPE_KEYS.MY_EVENT,
            title: "No Map Case",
            startTime: "2026-05-06T09:00:00Z",
          }}
          onClose={vi.fn()}
        />,
      )
      expect(container.querySelector('button[aria-label="Mở rộng bản đồ"]')).toBeNull()
    }
    expect(leafletState.mapCalls).toHaveLength(0)
  })

  it("opens FullscreenVenueMapModal, restores focus on close/Escape, and does not close parent Detail Panel on Escape", () => {
    const onCloseDetail = vi.fn()
    const offlineEvent = {
      id: "off-fs-1",
      eventId: 60,
      eventType: EVENT_TYPE_KEYS.MY_EVENT,
      isOnline: false,
      title: "Fullscreen Map Cafe",
      location: "Ho Chi Minh City",
      latitude: 10.7769,
      longitude: 106.7009,
      startTime: "2026-05-06T09:00:00Z",
    }

    const MapHarness = () => {
      const expandRef = useRef(null)
      const [mapState, setMapState] = useState({ open: false, event: null, coords: null })
      return (
        <>
          <CalendarSidePanelContainer open={true} ariaLabel="Detail" onClose={onCloseDetail}>
            <CalendarDetailPanel
              event={offlineEvent}
              onClose={onCloseDetail}
              onExpandMap={(ev, coords) => setMapState({ open: true, event: ev, coords })}
              expandButtonRef={expandRef}
            />
          </CalendarSidePanelContainer>
          <FullscreenVenueMapModal
            open={mapState.open}
            event={mapState.event}
            coords={mapState.coords}
            onClose={() => setMapState({ open: false, event: null, coords: null })}
            returnFocusRef={expandRef}
          />
        </>
      )
    }

    renderNode(<MapHarness />)
    const expandBtn = container.querySelector('button[aria-label="Mở rộng bản đồ"]')
    expect(expandBtn).toBeTruthy()

    // 1. Open and close via close button
    act(() => expandBtn.click())
    const dialog = document.body.querySelector('[role="dialog"][aria-modal="true"][aria-label="Fullscreen Map Cafe"]')
    expect(dialog).toBeTruthy()

    const closeMapBtn = dialog.querySelector('button[aria-label="Đóng bản đồ toàn màn hình"]')
    act(() => closeMapBtn.click())
    expect(document.body.querySelector('[role="dialog"][aria-label="Fullscreen Map Cafe"]')).toBeNull()
    expect(document.activeElement).toBe(expandBtn)
    expect(onCloseDetail).not.toHaveBeenCalled()

    // 2. Re-open and close via Escape — must NOT close parent Detail Panel
    act(() => expandBtn.click())
    expect(document.body.querySelector('[role="dialog"][aria-label="Fullscreen Map Cafe"]')).toBeTruthy()

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
    })
    expect(document.body.querySelector('[role="dialog"][aria-label="Fullscreen Map Cafe"]')).toBeNull()
    expect(document.activeElement).toBe(expandBtn)
    expect(onCloseDetail).not.toHaveBeenCalled()
  })

  it("does not recreate Leaflet map when EventVenueMiniMap re-renders with a new event object sharing primitive map fields", () => {
    const baseEvent = {
      id: "off-stable-1",
      eventId: 70,
      eventType: EVENT_TYPE_KEYS.MY_EVENT,
      isOnline: false,
      title: "Stable Map Cafe",
      location: "District 3",
      cityName: "Ho Chi Minh City",
      countryName: "Vietnam",
      latitude: 10.78,
      longitude: 106.69,
      isSaved: false,
    }

    renderNode(<EventVenueMiniMap event={baseEvent} isDark={false} onExpand={vi.fn()} />)
    expect(leafletState.mapCalls).toHaveLength(1)
    expect(leafletState.removeCalls).toBe(0)

    renderNode(
      <EventVenueMiniMap
        event={{ ...baseEvent, isSaved: true }}
        isDark={false}
        onExpand={vi.fn()}
      />,
    )
    expect(leafletState.mapCalls).toHaveLength(1)
    expect(leafletState.removeCalls).toBe(0)
  })

  it("traps Tab and Shift+Tab focus cleanly inside FullscreenVenueMapModal", () => {
    renderNode(
      <FullscreenVenueMapModal
        open={true}
        event={{
          id: "off-trap-1",
          eventId: 71,
          title: "Focus Trap Cafe",
          location: "Hanoi",
        }}
        coords={{ lat: 21.0285, lng: 105.8542 }}
        onClose={vi.fn()}
      />,
    )

    const dialog = document.body.querySelector('[role="dialog"][aria-modal="true"]')
    expect(dialog).toBeTruthy()
    const closeBtn = dialog.querySelector('button[aria-label="Đóng bản đồ toàn màn hình"]')
    const zoomInBtn = dialog.querySelector('button[aria-label="Phóng to bản đồ"]')
    expect(document.activeElement).toBe(closeBtn)

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(zoomInBtn)

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(closeBtn)
  })

  it("renders above z-[1300] (z-[1400]) and intercepts Escape in capture phase before window bubble listeners", () => {
    const onClose = vi.fn()
    const bubbleKeyDown = vi.fn()
    window.addEventListener("keydown", bubbleKeyDown)

    try {
      renderNode(
        <FullscreenVenueMapModal
          open={true}
          event={{
            id: "off-esc-capture-1",
            eventId: 80,
            title: "Capture Escape Cafe",
            location: "Da Nang",
          }}
          coords={{ lat: 16.0544, lng: 108.2022 }}
          onClose={onClose}
        />,
      )

      const dialog = document.body.querySelector('[role="dialog"][aria-modal="true"]')
      expect(dialog).toBeTruthy()
      expect(dialog.className).toContain("z-[1400]")

      act(() => {
        dialog.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        )
      })

      expect(onClose).toHaveBeenCalledTimes(1)
      expect(bubbleKeyDown).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener("keydown", bubbleKeyDown)
    }
  })
})
