// @vitest-environment happy-dom
import { PerspectiveCamera, Scene, SphereGeometry, Vector3 } from "three"
import { expect, it, vi } from "vitest"
import { createBody, paints } from "./body"
import { emotes } from "../../emotes"
import { createPeers } from "./peers"

it("keeps one plain sphere and name tag through avatar changes and removes both on leave", () => {
  const context = { roundRect: vi.fn(), fill: vi.fn(), fillText: vi.fn() }
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context)
  const scene = new Scene()
  const peers = createPeers({ scene, plan: { bounds: [-5, 5, -5, 5] } }, vi.fn())
  const peer = { name: "Player 2" }
  try {
    for (const color of ["blue", "pink"]) {
      peers.receive(peer, [1, 2, 0, 0, 0, 0, color])
      peers.draw(performance.now() + 150, .016, new PerspectiveCamera())
      const [body] = scene.children
      const [head] = body.children
      expect(head.geometry).toBeInstanceOf(SphereGeometry)
      expect(head.material.color.getHexString()).toBe(paints[color].slice(1))
      expect(head.position.y - head.geometry.parameters.radius).toBeGreaterThan(1.46)
      expect(head.position.z).toBe(0)
      const positions = body.geometry.attributes.position
      for (let ring = 0; ring < positions.count; ring += 16) {
        expect(positions.getZ(ring + 4) + positions.getZ(ring + 12)).toBeCloseTo(0)
      }
      peers.gesture(peer)
      peers.draw(performance.now() + 510, .36, new PerspectiveCamera())
      expect(body.morphTargetInfluences[3]).toBeCloseTo(1)
      peers.draw(performance.now() + 870, .36, new PerspectiveCamera())
      expect(body.morphTargetInfluences[3]).toBe(0)
      expect(head.children.map(child => child.type)).toEqual(["Sprite"])
    }
    expect(context.fillText.mock.calls[0][0]).toBe(peer.name)
    peers.receive(peer, null)
    expect(scene.children).toHaveLength(0)
  } finally {
    peers.dispose()
    canvas.mockRestore()
  }
})

it("shares emote textures, animates on draw and expires without a timer loop", () => {
  vi.useFakeTimers()
  const context = { roundRect: vi.fn(), fill: vi.fn(), fillText: vi.fn() }
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context)
  const scene = new Scene()
  const request = vi.fn()
  const peers = createPeers({ scene, plan: { bounds: [-5, 5, -5, 5] } }, request)
  try {
    for (const name of ["A", "B"]) {
      const peer = { name }
      peers.receive(peer, [1, 2, 0, 0, 0, 0, "blue"])
      peers.emote(peer, 1)
    }
    const [first, second] = scene.children.map(body => body.children[0].children[1])
    expect(first.material).toBe(second.material)
    expect(first.visible).toBe(true)
    const camera = new PerspectiveCamera()
    vi.advanceTimersByTime(800)
    peers.draw(performance.now(), .016, camera)
    expect(scene.children[0].morphTargetInfluences[3]).toBeGreaterThan(0)
    expect(scene.children[0].children[0].position.y).toBeLessThan(1.68)
    vi.advanceTimersByTime(900)
    peers.draw(performance.now(), .016, camera)
    expect(scene.children[0].morphTargetInfluences[3]).toBe(0)
    expect(scene.children[0].children[0].position.y).toBe(1.68)
    request.mockClear()
    vi.advanceTimersByTime(799)
    expect(request).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(first.visible).toBe(false)
    expect(request).toHaveBeenCalledTimes(2)
  } finally {
    peers.dispose()
    canvas.mockRestore()
    vi.useRealTimers()
  }
})

it.each([true, false])("plays six distinct motions and returns to the seated pose (remote %s)", remote => {
  vi.useFakeTimers()
  const body = createBody({ remote })
  const head = remote ? { position: new Vector3() } : null
  try {
    for (const color of ["blue", "pink"]) {
      body.select(color)
      const poses = new Set()
      for (const id of emotes.keys()) {
        body.emote(id)
        vi.advanceTimersByTime(450)
        expect(body.pose(0, .016, 1, .05, head)).toBe(true)
        const weights = body.mesh.morphTargetInfluences
        expect(weights.every(Number.isFinite)).toBe(true)
        expect(weights[5]).toBe(1)
        expect(weights[6]).toBe(.05)
        poses.add(weights.join())
        vi.advanceTimersByTime(1200)
        expect(body.pose(0, .016, 1, .05, head)).toBe(false)
        expect(weights.slice(8)).toEqual([0, 0, 0, 0])
      }
      expect(poses.size).toBe(emotes.length)
    }
  } finally {
    body.mesh.geometry.dispose()
    body.mesh.material.dispose()
    vi.useRealTimers()
  }
})

it("skips avatar animation when reduced motion is enabled", () => {
  const media = vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true })
  const body = createBody()
  try {
    for (const id of emotes.keys()) {
      body.emote(id)
      expect(body.pose(0, .016)).toBe(false)
      expect(body.mesh.morphTargetInfluences.every(value => value === 0)).toBe(true)
    }
  } finally {
    body.mesh.geometry.dispose()
    body.mesh.material.dispose()
    media.mockRestore()
  }
})
