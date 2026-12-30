// @vitest-environment happy-dom
import { PerspectiveCamera, Scene, SphereGeometry, Vector3 } from "three"
import { expect, it, vi } from "vitest"
import { createBody, paints } from "./body"
import { emotes } from "../../emotes"
import { createPeers } from "./peers"

function mockCanvasContext() {
  const context = { roundRect: vi.fn(), fill: vi.fn(), fillText: vi.fn() }
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context)
  return { context, restore: () => spy.mockRestore() }
}

it("keeps one plain sphere and name tag through avatar changes and removes both on leave", () => {
  const { context, restore } = mockCanvasContext()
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
    restore()
  }
})

it("shares singleton blue/pink body geometries and padded bounding spheres across remote avatars without disposing them", () => {
  const { restore } = mockCanvasContext()
  const localBody = createBody({ remote: false })
  const remoteA = createBody({ remote: true })
  const remoteB = createBody({ remote: true })

  expect(localBody.mesh.frustumCulled).toBe(false)
  expect(remoteA.mesh.frustumCulled).toBe(true)
  expect(remoteB.mesh.frustumCulled).toBe(true)
  expect(remoteA.mesh.geometry).toBe(remoteB.mesh.geometry)
  expect(remoteA.mesh.geometry).not.toBe(localBody.mesh.geometry)
  expect(remoteA.mesh.geometry.boundingSphere.radius).toBeGreaterThanOrEqual(2.2)

  const blueGeo = remoteA.mesh.geometry
  const blueDispose = vi.spyOn(blueGeo, "dispose")
  remoteA.select("pink")
  const pinkGeo = remoteA.mesh.geometry
  const pinkDispose = vi.spyOn(pinkGeo, "dispose")
  expect(pinkGeo).not.toBe(blueGeo)
  expect(pinkGeo.boundingSphere.radius).toBeGreaterThanOrEqual(2.2)
  expect(blueDispose).not.toHaveBeenCalled()

  remoteB.select("pink")
  expect(remoteB.mesh.geometry).toBe(pinkGeo)
  remoteA.select("blue")
  expect(remoteA.mesh.geometry).toBe(blueGeo)
  expect(pinkDispose).not.toHaveBeenCalled()

  // Verify peers.js shares head geometry and never disposes shared body or head geometry on peer leave
  const scene = new Scene()
  const peers = createPeers({ scene, plan: { bounds: [-20, 20, -20, 20] } }, vi.fn())
  const p1 = { identity: "p1", name: "One" }
  const p2 = { identity: "p2", name: "Two" }
  try {
    peers.receive(p1, [1, 2, 0, 0, 0, 0, "blue"])
    peers.receive(p2, [3, 4, 0, 0, 0, 0, "blue"])
    const [mesh1, mesh2] = scene.children
    const head1 = mesh1.children[0]
    const head2 = mesh2.children[0]
    expect(head1.geometry).toBe(head2.geometry)
    expect(head1.geometry.parameters).toMatchObject({ radius: .17, widthSegments: 16, heightSegments: 12 })

    const headDispose = vi.spyOn(head1.geometry, "dispose")
    const matDispose = vi.spyOn(mesh1.material, "dispose")
    peers.receive(p1, null)
    expect(blueDispose).not.toHaveBeenCalled()
    expect(headDispose).not.toHaveBeenCalled()
    expect(matDispose).toHaveBeenCalledOnce()
  } finally {
    peers.dispose()
    localBody.mesh.geometry.dispose()
    localBody.mesh.material.dispose()
    remoteA.mesh.material.dispose()
    remoteB.mesh.material.dispose()
    restore()
  }
})

it("avoids idle GPU frame requests when identical poses arrive within epsilon", () => {
  const { restore } = mockCanvasContext()
  const scene = new Scene()
  const request = vi.fn()
  const peers = createPeers({ scene, plan: { bounds: [-10, 10, -10, 10] } }, request)
  const peer = { identity: "idle-peer", name: "Idle" }
  try {
    peers.receive(peer, [1, 2, 0.5, 0, 0, 0, "blue"])
    expect(request).toHaveBeenCalledTimes(1)

    // Exact duplicate and sub-epsilon jitter should not schedule a frame
    peers.receive(peer, [1, 2, 0.5, 0, 0, 0, "blue"])
    peers.receive(peer, [1.0004, 1.9995, 0.5004, 0, 0, 0, "blue"])
    expect(request).toHaveBeenCalledTimes(1)

    // Meaningful move or avatar switch schedules a frame
    peers.receive(peer, [1.05, 2, 0.5, 0, 0, 0, "blue"])
    expect(request).toHaveBeenCalledTimes(2)
    peers.receive(peer, [1.05, 2, 0.5, 0, 0, 0, "pink"])
    expect(request).toHaveBeenCalledTimes(3)
  } finally {
    peers.dispose()
    restore()
  }
})

it("rejects poses outside world.plan.inside and caps visible nametags to 15 nearest avatars", () => {
  const { restore } = mockCanvasContext()
  const scene = new Scene()
  const request = vi.fn()
  const plan = {
    bounds: [-40, 40, -40, 40],
    inside: (x, z) => Math.hypot(x, z) <= 30,
  }
  const peers = createPeers({ scene, plan }, request)
  const camera = new PerspectiveCamera()
  camera.position.set(0, 1.68, 0)

  try {
    // Reject out-of-floor spoofed pose
    const spoofed = { identity: "spoofed", name: "WallHacker" }
    peers.receive(spoofed, [35, 0, 0, 0, 0, 0, "blue"])
    expect(scene.children).toHaveLength(0)

    // Spawn 20 valid peers at distances 2..21m from camera
    const list = []
    for (let i = 1; i <= 20; i++) {
      const p = { identity: `p-${i}`, name: `Player ${i}` }
      list.push(p)
      peers.receive(p, [i + 1, 0, 0, 0, 0, 0, "blue"])
    }
    expect(scene.children).toHaveLength(20)

    peers.draw(performance.now() + 200, .016, camera)
    const labelsByIndex = scene.children.map(mesh => mesh.children[0].children[0].visible)
    expect(labelsByIndex.filter(Boolean)).toHaveLength(15)
    // First 15 (closest: x=2..16) are visible; last 5 (x=17..21) are hidden
    expect(labelsByIndex.slice(0, 15).every(Boolean)).toBe(true)
    expect(labelsByIndex.slice(15).every(v => !v)).toBe(true)

    // Dropping below 15 restores visibility for all remaining peers
    for (let i = 0; i < 6; i++) peers.receive(list[i], null)
    peers.draw(performance.now() + 400, .016, camera)
    expect(scene.children).toHaveLength(14)
    expect(scene.children.every(mesh => mesh.children[0].children[0].visible)).toBe(true)
  } finally {
    peers.dispose()
    restore()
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
