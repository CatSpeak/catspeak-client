// @vitest-environment happy-dom
import { PerspectiveCamera, Scene, SphereGeometry } from "three"
import { expect, it, vi } from "vitest"
import { paints } from "./body"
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
