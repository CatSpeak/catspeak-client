import { expect, it } from "vitest"
import { actionFor, bindings, cm360, mouseRadians, rebind } from "./settings"

it("applies the requested angle per count independently of batching or DPI", () => {
  const counts = [8, 11, -5, 19]
  const total = counts.reduce((sum, n) => sum + mouseRadians(n, 1.25), 0)
  expect(total).toBeCloseTo(33 * 1.25 * .022 * Math.PI / 180, 12)
  expect(total).toBeCloseTo(mouseRadians(33, 1.25), 12)
  expect(cm360(800, 1)).toBeCloseTo(51.954545, 5)
  expect(cm360(1600, .5)).toBe(cm360(800, 1))
})

it("swaps conflicting keys and reserves browser modifiers and Escape", () => {
  for (const code of ["ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight", "Escape"]) {
    expect(actionFor(bindings, code)).toBeUndefined()
    expect(rebind(bindings, "forward", code)).toBe(bindings)
  }
  const swapped = rebind(bindings, "interact", "KeyS")
  expect(actionFor(swapped, "KeyS")).toBe("interact")
  expect(actionFor(swapped, "KeyF")).toBe("backstep")
})
