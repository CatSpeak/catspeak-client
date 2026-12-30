import { Box3, CanvasTexture, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace } from "three"
import { extractParticipantAccountId } from "../../../utils/moderationAuth"
import { createBody, paints } from "./body"
import { emotes, emoteDuration } from "../../emotes"

function emoteMaterial(id) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#191829"
  ctx.roundRect(0, 0, 128, 128, 64)
  ctx.fill()
  ctx.font = '84px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillStyle = "white"
  ctx.fillText(emotes[id], 64, 66, 106)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new SpriteMaterial({ map, depthWrite: false })
}

function createPlayer(peer, request) {
  const name = (peer.name || peer.identity).slice(0, 32)
  const id = peer.identity?.trim() && extractParticipantAccountId(peer)
  const accountId = /^\d+$/.test(id) ? Number(id) : 0
  const profileTarget = Number.isSafeInteger(accountId) && accountId > 0
    ? { profile: { accountId, name }, bounds: new Box3() }
    : null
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
  ctx.fillText(name, 256, 55, 476)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const label = new Sprite(new SpriteMaterial({ map, depthWrite: false }))
  label.position.y = .42
  label.scale.set(1.4, .22, 1)
  head.add(label)

  let bubble, timer
  let from, target, pose, start
  return {
    mesh,
    profileTarget,
    gesture: body.gesture,
    emote(id, material) {
      body.emote(id)
      if (!bubble) {
        bubble = new Sprite(material)
        bubble.position.y = .78
        bubble.scale.setScalar(.42)
        head.add(bubble)
      }
      bubble.material = material
      bubble.visible = true
      request()
      clearTimeout(timer)
      timer = setTimeout(() => {
        bubble.visible = false
        request()
      }, emoteDuration)
    },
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
      if (profileTarget) {
        // Track the visible torso and head without raycasting the animated mesh.
        const top = height + head.position.y
        const { bounds } = profileTarget
        if (mesh.visible) {
          bounds.min.set(x - .23, top - .94, z - .23)
          bounds.max.set(x + .23, top + .18, z + .23)
        } else bounds.makeEmpty()
      }
      return body.pose(from === target ? 0 : distance, dt, sit, lift, head) || t < 1 || distance > 0
    },
    dispose() {
      clearTimeout(timer)
      mesh.removeFromParent()
      mesh.traverse(child => { if (child.isMesh) child.geometry.dispose() })
      for (const resource of [head.material, mesh.material, map, label.material]) resource.dispose()
    },
  }
}

export function createPeers(world, request) {
  const materials = new Map()
  const players = new Map()
  const profiles = new Set()
  const [left, right, front, back] = world.plan.bounds
  return {
    profiles,
    emote(peer, id) {
      const player = players.get(peer)
      if (!player) return
      if (!materials.has(id)) materials.set(id, emoteMaterial(id))
      player.emote(id, materials.get(id))
    },
    gesture(peer) {
      if (players.get(peer)?.gesture()) request()
    },
    receive(peer, pose) {
      let player = players.get(peer)
      if (!pose || pose[0] < left || pose[0] > right || pose[1] < front || pose[1] > back) {
        if (!player) return
        player.dispose()
        profiles.delete(player.profileTarget)
        players.delete(peer)
      } else {
        if (!player) {
          player = createPlayer(peer, request)
          players.set(peer, player)
          if (player.profileTarget) profiles.add(player.profileTarget)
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
      profiles.clear()
      for (const material of materials.values()) {
        material.map.dispose()
        material.dispose()
      }
      materials.clear()
    },
  }
}
