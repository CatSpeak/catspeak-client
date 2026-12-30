import { PerspectiveCamera, WebGLRenderer } from "three"
import { connectPresence } from "../../presence"
import { connectLobbyChat } from "../../nearby-chat/chat"
import { createPeers } from "../avatar/peers"
import { nearby } from "./nearby"
import { createBody } from "../avatar/body"
import { defaults, actionFor, hasShortcutModifier, mouseRadians } from "../../settings"
import { advance, canStand, jumpHeight, movementScale } from "./walk"

const walkingSpeed = 4 // metres per second
const direction = {
  forward: [0, 1], backstep: [0, -1], left: [-1, 0], right: [1, 0],
}

export function explore(canvas, open, fail, label, visit, status, onPlayers) {
  const touch = window.matchMedia("(pointer: coarse)").matches
  const renderer = new WebGLRenderer({ canvas, antialias: !touch })
  const maxRatio = Math.min(window.devicePixelRatio, touch ? 1 : 1.4)
  renderer.setPixelRatio(maxRatio)
  let slowFrames = 0
  let world = null
  let peers
  let chat
  let announced = false
  const presence = visit.room && connectPresence(
    visit.room, (peer, pose) => {
      if (announced) peers.receive(peer, pose)
    }, status, peer => peers?.gesture(peer), (peer, id) => peers?.emote(peer, id), onPlayers,
  )
  if (presence) visit.presence = presence
  const feet = { x: 0, z: 0 }
  const { mesh: body, pose, select, gesture, emote: playEmote } = createBody()
  const camera = new PerspectiveCamera(64, 1, .08, 280)
  camera.rotation.order = "YXZ"
  const keys = new Set()
  const sprintKeys = new Set()
  let jumpStart = null
  let entryLift = 0
  let descending = false
  const events = new AbortController()
  const { signal } = events
  let settings = defaults
  let paused = false
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  const stand = { name: "stand", parts: [] }
  let seat = null
  let target = null
  const locked = () => document.pointerLockElement === canvas
  let frame = 0
  let last = 0
  let drag = null
  let stick = [0, 0]

  function request() {
    if (world && !frame && !document.hidden && canvas.clientWidth) {
      frame = requestAnimationFrame(draw)
    }
  }

  function draw(now) {
    frame = 0
    if (!canvas.clientWidth || document.hidden) return
    const elapsed = now - last
    const dt = elapsed > 100 ? 1 / 60 : Math.min(.05, elapsed / 1000)
    const distance = dt * walkingSpeed * movementScale(sprintKeys.size > 0)
    last = now
    let [sideways, forward] = stick
    keys.forEach(key => {
      sideways += direction[key][0]
      forward += direction[key][1]
    })
    const pos = feet
    const startX = pos.x
    const startZ = pos.z
    if (!seat && (sideways || forward)) {
      // Only sample continuous motion. Idle gaps and tab switches aren't slow frames.
      slowFrames = elapsed > (touch ? 36 : 22) && elapsed < 200 ? slowFrames + 1 : 0
      if (slowFrames === 30 && renderer.getPixelRatio() > .75) {
        renderer.setPixelRatio(Math.max(.75, renderer.getPixelRatio() - .2))
        slowFrames = 0
      }
      advance(world.plan, pos, camera.rotation.y, sideways, forward, distance)
      request()
    }
    const moved = Math.hypot(pos.x - startX, pos.z - startZ)
    let sit = 0
    let x = pos.x
    let z = pos.z
    if (seat) {
      const step = reduced.matches ? 1 : dt / .34
      seat.progress = Math.max(0, Math.min(1, seat.progress + (seat.leaving ? -step : step)))
      sit = seat.progress ** 2 * (3 - 2 * seat.progress)
      x += (seat.x - x) * sit
      z += (seat.z - z) * sit
      camera.rotation.y = seat.yaw + seat.turn * (1 - sit)
      if (seat.leaving && !sit) {
        seat = null
      } else if (seat.leaving || sit < 1) request()
    }
    const lift = seat ? (seat.height - .58) * sit : 0
    if (pose(moved, dt, sit, lift)) request()
    let height = 0
    if (jumpStart !== null) {
      const elapsed = (now - jumpStart) / 1000
      height = jumpHeight(elapsed)
      if (elapsed <= 0 || height > 0) request()
      else jumpStart = null
    }
    body.position.set(x, height, z)
    body.rotation.y = seat ? seat.facing + seat.turn * (1 - sit) : camera.rotation.y
    // An elevated first look ends on movement. Keep avatar and network poses grounded.
    if (entryLift && (moved || jumpStart !== null || seat || descending)) {
      descending = true
      entryLift = reduced.matches ? 0 : Math.max(0, entryLift - dt * 2.4)
      if (entryLift) request()
    }
    camera.position.set(x, height + 1.68 + entryLift - sit * .15 + lift, z)
    camera.updateMatrixWorld()
    world.updateVisibility?.(camera)
    world.clock?.update(request)
    peers?.draw(now, dt, camera)
    const next = paused ? null : seat ? stand : nearby(world, camera, peers?.profiles)
    if (next !== target) {
      target = next
      world.highlight(target?.profile ? null : target)
      label(target?.profile ?? target?.name ?? null)
    }
    const yaw = body.rotation.y
    announced = true
    presence?.update([visit.scene, x, z, Math.atan2(Math.sin(yaw), Math.cos(yaw)), height, sit, lift, settings.avatar])
    renderer.render(world.scene, camera)
  }

  function stop() {
    slowFrames = 0
    keys.clear()
    sprintKeys.clear()
    jumpStart = null
    stick = [0, 0]
    drag = null
    cancelAnimationFrame(frame)
    frame = 0
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return stop()
    const size = renderer.getPixelRatio()
    if (canvas.width !== Math.floor(w * size) || canvas.height !== Math.floor(h * size)) {
      renderer.setSize(w, h, false)
    }
    camera.aspect = w / h
    camera.fov = Math.min(105, settings.fov + Math.max(0, 1 - camera.aspect) * 24)
    camera.updateProjectionMatrix()
    request()
  }

  function interact(action = target?.profile ?? target?.name) {
    if (paused || !target || action !== (target.profile ?? target.name)) return
    if (target.profile && !peers.profiles.has(target)) return
    const choice = target
    stop()
    if (choice.seat || seat) {
      if (seat) seat.leaving = true
      else {
        const delta = camera.rotation.y - choice.seat.yaw
        seat = { ...choice.seat, facing: choice.seat.yaw, progress: 0, turn: Math.atan2(Math.sin(delta), Math.cos(delta)) }
      }
      request()
      return
    }
    open(action)
  }

  function handleClick() {
    if (gesture()) presence?.gesture()
    request()
  }

  function look(dx, dy) {
    if (seat) seat.yaw -= dx
    camera.rotation.y -= dx
    camera.rotation.x = Math.min(1.2, Math.max(-1.56, camera.rotation.x - dy))
    request()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  canvas.addEventListener("keydown", event => {
    if (!world || paused || hasShortcutModifier(event)) return
    const action = actionFor(settings.bindings, event.code)
    // The React overlay owns these shortcuts, including Tab focus navigation.
    if (!action || action === "emote" || action === "nearby") return
    event.preventDefault()
    if (event.repeat) return
    if (seat && action !== "interact") return
    if (action === "sprint") sprintKeys.add(event.code)
    if (action === "jump" && jumpStart === null) jumpStart = performance.now()
    if (action === "interact") return interact()
    if (Object.hasOwn(direction, action)) keys.add(action)
    request()
  }, { signal })
  canvas.addEventListener("keyup", event => {
    const action = actionFor(settings.bindings, event.code)
    keys.delete(action)
    sprintKeys.delete(event.code)
  }, { signal })
  canvas.addEventListener("blur", stop, { signal })
  window.addEventListener("blur", stop, { signal })
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : request(), { signal })
  canvas.addEventListener("webglcontextlost", fail, { signal })
  canvas.addEventListener("mousemove", e => {
    if (!paused && (locked() || drag?.moved)) {
      look(mouseRadians(e.movementX, settings.sensitivity), mouseRadians(e.movementY, settings.sensitivity))
    }
  }, { signal })
  canvas.addEventListener("pointerdown", e => {
    if (!world || paused || drag || e.button !== 0) return
    if (locked()) {
      e.preventDefault()
      return handleClick(e)
    }
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
  }, { signal })
  canvas.addEventListener("pointermove", e => {
    if (locked() || drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    drag.moved = true
    drag.x = e.clientX
    drag.y = e.clientY
    if (e.pointerType !== "mouse") look(dx * .0045, dy * .0045)
  }, { signal })
  canvas.addEventListener("lostpointercapture", e => {
    if (drag?.id === e.pointerId) drag = null
  }, { signal })
  canvas.addEventListener("pointerup", e => {
    if (!drag || drag.id !== e.pointerId || drag.moved) return
    if (locked() || paused) return
    handleClick(e)
  }, { signal })

  function unload() {
    stop()
    if (!world) return
    visit.poses[visit.scene] = { ...feet, yaw: camera.rotation.y, pitch: camera.rotation.x }
    announced = false
    peers?.dispose()
    world.scene.remove(body)
    world.dispose()
    world = null
    seat = null
    target = null
  }

  return {
    presence: presence ?? null,
    show(id, build, options) {
      const wasSameScene = Boolean(world) && visit.scene === id
      const seated = visit.scene === id ? seat : null
      unload()
      label(null)
      world = build(options)
      if (presence) {
        peers = createPeers(world, request)
        chat ??= connectLobbyChat(visit.room)
      }
      visit.scene = id
      world.scene.add(body)
      const [x, z] = world.plan.spawn
      const pose = visit.poses[id]
      const saved = pose && canStand(world.plan, pose.x, pose.z) ? pose : null
      entryLift = saved ? 0 : (world.plan.entryLift ?? 0)
      descending = false
      if (saved) seat = seated
      Object.assign(feet, { x: saved?.x ?? x, z: saved?.z ?? z })
      camera.position.set(feet.x, 1.68, feet.z)
      camera.rotation.set(saved?.pitch ?? world.plan.pitch ?? -.015, saved?.yaw ?? world.plan.yaw ?? 0, 0)
      camera.updateMatrixWorld()
      resize()
      if (wasSameScene) presence?.resync()
      return chat
    },
    configure(values, suspended) {
      select(values.avatar)
      settings = values
      paused = suspended
      if (paused) stop()
      resize()
    },
    emote(id) {
      playEmote(id)
      presence?.emote(id)
      request()
    },
    resync() {
      presence?.resync()
    },
    setSuspended(flag) {
      presence?.setSuspended(flag)
    },
    onPeerChange(cb) {
      return presence ? presence.onPeerChange(cb) : () => {}
    },
    getSameSceneCount() {
      return presence ? presence.getSameSceneCount() : 0
    },
    interact,
    steer(x, y) {
      if (!world || paused || seat) return
      stick = [x, y]
      request()
    },
    dispose() {
      unload()
      chat?.dispose()
      presence?.dispose()
      if (presence && visit.presence === presence) visit.presence = null
      events.abort()
      observer.disconnect()
      body.geometry.dispose()
      body.material.dispose()
      renderer.dispose()
    },
  }
}
