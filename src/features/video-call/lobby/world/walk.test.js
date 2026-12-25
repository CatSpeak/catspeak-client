import { describe, expect, it } from "vitest"
import { advance, canStand, jumpHeight, movementScale } from "./walk"
import { createPlan, depth, halfOpening } from "./loungePlan"
import { obstacles, studioPlan } from "./plan"

describe("First-person lounge", () => {
  it("lands on the floor and gives crouch priority over sprint", () => {
    expect(jumpHeight(0)).toBe(0)
    expect(jumpHeight(.35)).toBeCloseTo(.59, 2)
    expect(jumpHeight(.7)).toBe(0)
    expect(movementScale(false, true)).toBe(1.65)
    expect(movementScale(false, false)).toBe(1)
    expect(movementScale(true, true)).toBe(movementScale(true, false))
  })

  it("keeps a full-length aisle clear and blocks the exterior and the furniture", () => {
    for (const [x, z] of obstacles) expect(canStand(studioPlan, x, z)).toBe(false)
    for (let z = -10; z <= 10; z++) expect(canStand(studioPlan, 0, z)).toBe(true)
    const p = { x: 0, z: 3.25 }
    for (let i = 0; i < 200; i++) advance(studioPlan, p, 0, 0, 1, .1)
    expect(p.z).toBeGreaterThan(-10.16)
    expect(p.z).toBeLessThan(-10)
  })

  it("moves relative to the camera and normalizes diagonals", () => {
    const p = { x: 0, z: 0 }
    advance(studioPlan, p, Math.PI / 2, 0, 1, .1)
    expect(p.x).toBeCloseTo(-.1)
    expect(p.z).toBeCloseTo(0)
    advance(studioPlan, p, 0, 1, 1, .1)
    expect(Math.hypot(p.x + .1, p.z)).toBeCloseTo(.1)
  })

  it("slides along the reading table instead of crossing it", () => {
    const p = { x: 5.05, z: -4 }
    advance(studioPlan, p, 0, 1, 1, .1)
    expect(p.x).toBe(5.05)
    expect(p.z).toBeLessThan(-4)
  })
})

it("blocks both ends of angled furniture and leaves space along its sides", () => {
  const plan = { bounds: [-5, 5, -5, 5], obstacles: [[0, 0, 2, .4, Math.PI / 4]] }
  expect(canStand(plan, 1.3, -1.3)).toBe(false)
  expect(canStand(plan, -1.3, 1.3)).toBe(false)
  expect(canStand(plan, 1, 1)).toBe(true)
  expect(canStand(plan, -1, -1)).toBe(true)
})

it.each([2, 3, 5, 6])("spaces %i openings uniformly and closes the wall between them", count => {
  const plan = createPlan(["learningResources", "exploreCourses", "aiTutor", "workspace", "community", "catSpeak"].slice(0, count))
  for (const room of plan.rooms) {
    expect(room.outline[0].x).toBeCloseTo(-halfOpening)
    expect(room.outline.at(-1).x).toBeCloseTo(halfOpening)
    const a = room.yaw + Math.PI / count
    expect(canStand(plan, -plan.hubRadius * Math.sin(a), -plan.hubRadius * Math.cos(a))).toBe(false)
    expect(canStand(plan, ...room.at(0, 0))).toBe(true)
    expect(plan.step * 180 / Math.PI).toBeCloseTo(360 / count)
  }
  expect(canStand(plan, ...plan.rooms[0].at(0, -depth - 3.8))).toBe(false)
})

it("keeps diagonal strides smooth along a rotated desk", () => {
  const angle = .38
  const plan = { bounds: [-6, 6, -6, 6], obstacles: [[0, 0, 3, .5, angle]] }
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const p = { x: .761 * s, z: .761 * c }
  for (let i = 1; i <= 24; i++) {
    advance(plan, p, angle, 1, 1, .1)
    expect(p.x * c - p.z * s).toBeCloseTo(i * Math.SQRT1_2 * .1)
    expect(p.x * s + p.z * c).toBeCloseTo(.761)
  }
})
