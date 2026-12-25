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

it("swaps conflicting keys, supports modifier keys and reserves Escape", () => {
  expect(actionFor(bindings, "AltRight")).toBeUndefined()
  expect(actionFor(bindings, "AltLeft")).toBeUndefined()
  expect(actionFor(bindings, "ControlLeft")).toBe("crouch")
  expect(actionFor(bindings, "ControlRight")).toBe("crouch")
  const swapped = rebind(bindings, "crouch", "KeyS")
  expect(actionFor(swapped, "KeyS")).toBe("crouch")
  expect(actionFor(swapped, "ControlLeft")).toBe("backstep")
  expect(actionFor(swapped, "ControlRight")).toBeUndefined()
  expect(rebind(swapped, "forward", "Escape")).toBe(swapped)
})
