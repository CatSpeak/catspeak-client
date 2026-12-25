import { CanvasTexture, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace } from "three"
import { createBody, paints } from "./body"

function createPlayer(peer) {
  const body = createBody({ remote: true })
  const { mesh } = body
  const head = new Mesh(new SphereGeometry(.17, 24, 16), new MeshBasicMaterial())
  mesh.add(head)
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 80
  const ctx = canvas.getContext("2d")
  ctx.font = "bold 42px sans-serif"
  ctx.textAlign = "center"
  ctx.fillStyle = "#191829"
  ctx.roundRect(0, 0, 512, 80, 32)
  ctx.fill()
  ctx.fillStyle = "white"
  ctx.fillText((peer.name || peer.identity).slice(0, 32), 256, 55, 476)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const label = new Sprite(new SpriteMaterial({ map, depthWrite: false }))
  label.position.y = .42
  label.scale.set(1.4, .22, 1)
  head.add(label)

  let from, target, pose, start
  return {
    mesh,
    gesture: body.gesture,
    move(values) {
      body.select(values[6])
      head.material.color.set(paints[values[6]])
      target = values.slice(0, 6)
      from = pose ?? target
      start = performance.now()
    },
    draw(now, dt, camera) {
      const t = Math.max(0, Math.min(1, (now - start) / 120))
      pose = target.map((v, i) => {
        const delta = v - from[i]
        return from[i] + t * (i === 2 ? Math.atan2(Math.sin(delta), Math.cos(delta)) : delta)
      })
      const [x, z, yaw, height, sit, lift] = pose
      const distance = Math.hypot(mesh.position.x - x, mesh.position.z - z)
      mesh.position.set(x, height, z)
      mesh.rotation.y = yaw
      mesh.visible = Math.hypot(camera.position.x - x, camera.position.z - z) > .45
      head.position.set(0, 1.68 - sit * .15 + lift, .055 * sit)
      return body.pose(from === target ? 0 : distance, dt, sit, lift) || t < 1 || distance > 0
    },
    dispose() {
      mesh.removeFromParent()
      mesh.traverse(child => { if (child.isMesh) child.geometry.dispose() })
      for (const resource of [head.material, mesh.material, map, label.material]) resource.dispose()
    },
  }
}

export function createPeers(world, request) {
  const players = new Map()
  const [left, right, front, back] = world.plan.bounds
  return {
    gesture(peer) {
      if (players.get(peer)?.gesture()) request()
    },
    receive(peer, pose) {
      let player = players.get(peer)
      if (!pose || pose[0] < left || pose[0] > right || pose[1] < front || pose[1] > back) {
        if (!player) return
        player.dispose()
        players.delete(peer)
      } else {
        if (!player) {
          player = createPlayer(peer)
          players.set(peer, player)
          world.scene.add(player.mesh)
        }
        player.move(pose)
      }
      request()
    },
    draw(now, dt, camera) {
      for (const player of players.values()) if (player.draw(now, dt, camera)) request()
    },
    dispose() {
      for (const player of players.values()) player.dispose()
      players.clear()
    },
  }
}
