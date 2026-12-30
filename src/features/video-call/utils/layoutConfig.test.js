// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  AUTO_SPEAKER_DWELL_MS,
  DEFAULT_MAX_TILES,
  DESKTOP_SIDEBAR_BREAKPOINT_PX,
  LARGE_ROOM_THRESHOLD,
  LAYOUT_MODES,
  LAYOUT_SETTINGS_STORAGE_KEY,
  LAYOUT_SETTINGS_VERSION,
  MAX_MAX_TILES,
  MIN_MAX_TILES,
  MOBILE_PORTRAIT_BREAKPOINT_PX,
  MOBILE_PORTRAIT_MAX_TILES,
  MOBILE_STRIP_BREAKPOINT_PX,
  clampMaxTiles,
  getDefaultLayoutMode,
  parseLayoutSettings,
  readLayoutSettingsFromStorage,
  resolveEffectiveLayoutMode,
  resolveRoomSizeTierCaps,
  serializeLayoutSettings,
  writeLayoutSettingsToStorage,
} from "./layoutConfig.js"

describe("layoutConfig", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it("exports expected layout constants", () => {
    expect(LAYOUT_SETTINGS_STORAGE_KEY).toBe("catspeak_video_layout_settings")
    expect(LAYOUT_SETTINGS_VERSION).toBe(2)
    expect(MIN_MAX_TILES).toBe(4)
    expect(MAX_MAX_TILES).toBe(16)
    expect(DEFAULT_MAX_TILES).toBe(9)
    expect(MOBILE_PORTRAIT_MAX_TILES).toBe(4)
    expect(MOBILE_PORTRAIT_BREAKPOINT_PX).toBe(640)
    expect(MOBILE_STRIP_BREAKPOINT_PX).toBe(768)
    expect(DESKTOP_SIDEBAR_BREAKPOINT_PX).toBe(1280)
    expect(LARGE_ROOM_THRESHOLD).toBe(25)
    expect(AUTO_SPEAKER_DWELL_MS).toBe(4000)
    expect(LAYOUT_MODES).toEqual(["auto", "grid", "spotlight", "sidebar"])
    expect(Object.isFrozen(LAYOUT_MODES)).toBe(true)
  })

  it("getDefaultLayoutMode respects layoutAutoDefault flag", () => {
    expect(getDefaultLayoutMode()).toBe("auto")
    expect(getDefaultLayoutMode(null)).toBe("auto")
    expect(getDefaultLayoutMode({ layoutAutoDefault: true })).toBe("auto")
    expect(getDefaultLayoutMode({ layoutAutoDefault: false })).toBe("grid")
    expect(getDefaultLayoutMode({ layout_auto_default: false })).toBe("grid")
  })

  it("clampMaxTiles clamps finite positive numbers to [4, 16] and falls back to 9", () => {
    expect(clampMaxTiles(1)).toBe(4)
    expect(clampMaxTiles(4)).toBe(4)
    expect(clampMaxTiles(7.6)).toBe(8)
    expect(clampMaxTiles(16)).toBe(16)
    expect(clampMaxTiles(42)).toBe(16)
    expect(clampMaxTiles("12")).toBe(12)
    expect(clampMaxTiles(0)).toBe(9)
    expect(clampMaxTiles(-3)).toBe(9)
    expect(clampMaxTiles(Number.NaN)).toBe(9)
    expect(clampMaxTiles(Number.POSITIVE_INFINITY)).toBe(9)
    expect(clampMaxTiles(null)).toBe(9)
    expect(clampMaxTiles(undefined)).toBe(9)
    expect(clampMaxTiles("")).toBe(9)
    expect(clampMaxTiles("abc")).toBe(9)
    expect(clampMaxTiles(true)).toBe(9)
  })

  it("parseLayoutSettings handles null, corrupt JSON, v1->v2 migration, and v2 preservation", () => {
    expect(parseLayoutSettings(null)).toEqual({
      version: 2,
      layoutMode: "auto",
      maxTiles: 9,
      hideEmptyTiles: false,
    })
    expect(parseLayoutSettings(undefined, { layoutAutoDefault: false })).toEqual({
      version: 2,
      layoutMode: "grid",
      maxTiles: 9,
      hideEmptyTiles: false,
    })
    expect(parseLayoutSettings("{not-valid-json")).toEqual({
      version: 2,
      layoutMode: "auto",
      maxTiles: 9,
      hideEmptyTiles: false,
    })
    expect(parseLayoutSettings("[1, 2, 3]")).toEqual({
      version: 2,
      layoutMode: "auto",
      maxTiles: 9,
      hideEmptyTiles: false,
    })

    // v1 migration: "grid" -> getDefaultLayoutMode(mediaFlags)
    expect(
      parseLayoutSettings(
        JSON.stringify({
          layoutMode: "grid",
          maxTiles: 20,
          hideEmptyTiles: true,
        }),
        { layoutAutoDefault: true },
      ),
    ).toEqual({
      version: 2,
      layoutMode: "auto",
      maxTiles: 16,
      hideEmptyTiles: true,
    })
    expect(
      parseLayoutSettings(
        {
          version: 1,
          layoutMode: "grid",
          maxTiles: 2,
          hideEmptyTiles: false,
        },
        { layoutAutoDefault: false },
      ),
    ).toEqual({
      version: 2,
      layoutMode: "grid",
      maxTiles: 4,
      hideEmptyTiles: false,
    })
    expect(
      parseLayoutSettings({
        version: 1,
        layoutMode: "sidebar",
        maxTiles: 10,
        hideEmptyTiles: true,
      }),
    ).toEqual({
      version: 2,
      layoutMode: "sidebar",
      maxTiles: 10,
      hideEmptyTiles: true,
    })
    expect(
      parseLayoutSettings({
        version: 1,
        layoutMode: "spotlight",
        maxTiles: "bad",
      }),
    ).toEqual({
      version: 2,
      layoutMode: "spotlight",
      maxTiles: 9,
      hideEmptyTiles: false,
    })

    // v2 preservation: explicit "grid" stays "grid" even when layoutAutoDefault is true
    expect(
      parseLayoutSettings(
        JSON.stringify({
          version: 2,
          layoutMode: "grid",
          maxTiles: 12,
          hideEmptyTiles: true,
        }),
        { layoutAutoDefault: true },
      ),
    ).toEqual({
      version: 2,
      layoutMode: "grid",
      maxTiles: 12,
      hideEmptyTiles: true,
    })
  })

  it("serializeLayoutSettings normalizes fields into v2 JSON", () => {
    const json = serializeLayoutSettings({
      layoutMode: "invalid",
      maxTiles: 99,
      hideEmptyTiles: 1,
    })
    expect(JSON.parse(json)).toEqual({
      version: 2,
      layoutMode: "auto",
      maxTiles: 16,
      hideEmptyTiles: true,
    })
  })

  it("readLayoutSettingsFromStorage reads without writing back, and writeLayoutSettingsToStorage persists v2", () => {
    localStorage.setItem(
      LAYOUT_SETTINGS_STORAGE_KEY,
      JSON.stringify({ version: 1, layoutMode: "grid", maxTiles: 6 }),
    )
    const setItemSpy = vi.spyOn(localStorage, "setItem")

    const read = readLayoutSettingsFromStorage({ layoutAutoDefault: true })
    expect(read).toEqual({
      version: 2,
      layoutMode: "auto",
      maxTiles: 6,
      hideEmptyTiles: false,
    })
    expect(setItemSpy).not.toHaveBeenCalled()

    writeLayoutSettingsToStorage({
      layoutMode: "grid",
      maxTiles: 14,
      hideEmptyTiles: true,
    })
    expect(setItemSpy).toHaveBeenCalledTimes(1)
    expect(
      JSON.parse(localStorage.getItem(LAYOUT_SETTINGS_STORAGE_KEY)),
    ).toEqual({
      version: 2,
      layoutMode: "grid",
      maxTiles: 14,
      hideEmptyTiles: true,
    })
  })

  it("resolveRoomSizeTierCaps returns 3-tier camera caps by room size and egress profile", () => {
    expect(resolveRoomSizeTierCaps(0, "full")).toBe(6)
    expect(resolveRoomSizeTierCaps(Number.NaN, "standard")).toBe(2)
    expect(resolveRoomSizeTierCaps(12, "full")).toBe(6)
    expect(resolveRoomSizeTierCaps(12, "STANDARD")).toBe(2)

    expect(resolveRoomSizeTierCaps(13, "full")).toBe(4)
    expect(resolveRoomSizeTierCaps(25, "full")).toBe(4)
    expect(resolveRoomSizeTierCaps(13, "standard")).toBe(2)
    expect(resolveRoomSizeTierCaps(25, "standard")).toBe(2)

    expect(resolveRoomSizeTierCaps(26, "full")).toBe(2)
    expect(resolveRoomSizeTierCaps(60, "full")).toBe(2)
    expect(resolveRoomSizeTierCaps(26, "standard")).toBe(1)
    expect(resolveRoomSizeTierCaps(60, "standard")).toBe(1)
  })

  it("resolveEffectiveLayoutMode resolves modes without hijacking explicit grid", () => {
    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "grid",
        totalItems: 30,
        hasScreenShare: true,
        isGameActive: true,
      }),
    ).toBe("spotlight")

    // Explicit "grid" is NEVER hijacked by screen share, 2-person call, or >25 room
    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "grid",
        totalItems: 30,
        hasScreenShare: true,
        isGameActive: false,
      }),
    ).toBe("grid")
    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "grid",
        totalItems: 2,
        hasScreenShare: false,
        isGameActive: false,
      }),
    ).toBe("grid")

    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "spotlight",
        totalItems: 8,
        hasScreenShare: false,
        isGameActive: false,
      }),
    ).toBe("pip")

    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "sidebar",
        totalItems: 8,
        hasScreenShare: false,
        isGameActive: false,
      }),
    ).toBe("spotlight")

    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "auto",
        totalItems: 6,
        hasScreenShare: true,
        isGameActive: false,
      }),
    ).toBe("spotlight")
    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "auto",
        totalItems: 2,
        hasScreenShare: false,
        isGameActive: false,
      }),
    ).toBe("pip")
    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "auto",
        totalItems: 26,
        hasScreenShare: false,
        isGameActive: false,
      }),
    ).toBe("spotlight")
    expect(
      resolveEffectiveLayoutMode({
        layoutMode: "auto",
        totalItems: 25,
        hasScreenShare: false,
        isGameActive: false,
      }),
    ).toBe("grid")
  })
})
