import { Box3, CanvasTexture, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace } from "three"
import { extractParticipantAccountId } from "../../../utils/moderationAuth"
import { createBody, paints } from "./body"
import { emotes, emoteDuration } from "../../emotes"

const POSE_EPSILON = 1e-3
const MAX_VISIBLE_LABELS = 15

let sharedHeadGeometry = null

function getHeadGeometry() {
  if (!sharedHeadGeometry) {
    sharedHeadGeometry = new SphereGeometry(.17, 16, 12)
  }
  return sharedHeadGeometry
}

function isSamePose(target, values) {
  for (let i = 0; i < 6; i++) {
    const delta = i === 2
      ? Math.atan2(Math.sin(target[i] - values[i]), Math.cos(target[i] - values[i]))
      : target[i] - values[i]
    if (Math.abs(delta) >= POSE_EPSILON) return false
  }
  return true
}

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
  const head = new Mesh(getHeadGeometry(), new MeshBasicMaterial())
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
  let avatar = null
  let from, target, pose, start
  return {
    mesh,
    label,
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
      const nextAvatar = values[6]
      if (target && nextAvatar === avatar && isSamePose(target, values)) {
        return false
      }
      avatar = nextAvatar
      body.select(nextAvatar)
      head.material.color.set(paints[nextAvatar])
      target = values.slice(0, 6)
      from = pose ?? target
      start = performance.now()
      return true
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
      // Shared body & head geometries are pooled across all remote avatars — never dispose them here.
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
      if (
        !pose ||
        pose[0] < left || pose[0] > right ||
        pose[1] < front || pose[1] > back ||
        (world.plan.inside && !world.plan.inside(pose[0], pose[1]))
      ) {
        if (!player) return
        player.dispose()
        profiles.delete(player.profileTarget)
        players.delete(peer)
        request()
        return
      }
      let created = false
      if (!player) {
        player = createPlayer(peer, request)
        players.set(peer, player)
        if (player.profileTarget) profiles.add(player.profileTarget)
        world.scene.add(player.mesh)
        created = true
      }
      const changed = player.move(pose)
      if (created || changed) request()
    },
    draw(now, dt, camera) {
      let needsFrame = false
      for (const player of players.values()) {
        if (player.draw(now, dt, camera)) needsFrame = true
      }
      if (players.size <= MAX_VISIBLE_LABELS) {
        for (const player of players.values()) {
          player.label.visible = true
        }
      } else {
        const ranked = []
        for (const player of players.values()) {
          ranked.push({
            player,
            distSq: player.mesh.position.distanceToSquared(camera.position),
          })
        }
        ranked.sort((a, b) => a.distSq - b.distSq)
        for (let i = 0; i < ranked.length; i++) {
          ranked[i].player.label.visible = i < MAX_VISIBLE_LABELS
        }
      }
      if (needsFrame) request()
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
