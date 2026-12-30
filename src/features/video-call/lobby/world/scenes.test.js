// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { lobbyCopy } from "../copy"
import { actions, scenes } from "../registry"
import { defaults } from "../settings"
import { createVisit } from "../visit"
import { dockRooms } from "../directory"
import { ringRadius, routeTo } from "./lobby/loungeShell"
import { createBody } from "./avatar/body"
import { createPlan } from "./lobby/loungePlan"
import { nearby } from "./core/nearby"
import { Box3, PerspectiveCamera, Vector3 } from "three"
import { RoomEvent } from "livekit-client"
import { EventEmitter } from "events"
import { poseTopic } from "../presence"
import { advance, canStand } from "./core/walk"
import { explore } from "./core/explore"

const render = vi.hoisted(() => vi.fn())
vi.mock("three", async original => ({
  ...await original(),
  WebGLRenderer: class {
    setPixelRatio(value) { this.ratio = value }
    getPixelRatio() { return this.ratio }
    setSize() {}
    render = render
    dispose() {}
  },
}))

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    clearRect: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), createLinearGradient: () => ({ addColorStop: vi.fn() }),
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), fill: vi.fn(), stroke: vi.fn(), roundRect: vi.fn(),
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  render.mockClear()
})

const copy = lobbyCopy.en
const rooms = dockRooms({ currentLang: "zh" })
it.each(Object.keys(scenes))("keeps %s walkable and within the mobile geometry budget", async id => {
  const { build } = await scenes[id]()
  const world = build({ copy, rooms })
  const { plan, stations, scene } = world
  expect(canStand(plan, ...plan.spawn)).toBe(true)
  for (const [x, z] of plan.obstacles) expect(canStand(plan, x, z)).toBe(false)
  expect(stations.filter(group => group.seat)).toHaveLength({
    lobby: 12, classroom: 24, studio: 36, catSpeakRoom: 8,
    resourcesRoom: 8, coursesRoom: 8, aiTutorRoom: 3, workspaceRoom: 14, communityRoom: 9,
  }[id])
  for (const group of stations) {
    expect(group.bounds.isEmpty()).toBe(false)
    expect(group.name === "sit" || Object.hasOwn(actions, group.name) || Object.hasOwn(scenes, group.name)).toBe(true)
  }
  const meshes = scene.children.filter(child => child.isMesh)
  if (id === "lobby") {
    expect(scene.children.some(object => object.isLight || object.castShadow || object.receiveShadow)).toBe(false)
    expect(meshes.every(mesh => mesh.material.isMeshBasicMaterial)).toBe(true)
    expect(meshes.every(mesh => mesh.geometry.attributes.color?.array.every(Number.isFinite) ?? true)).toBe(true)
    expect(meshes.some(mesh => mesh.material.transparent && mesh.renderOrder === 1)).toBe(true)
  }
  const triangles = meshes.reduce((sum, mesh) =>
    sum + (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3 * (mesh.count ?? 1), 0)
  expect(meshes.length + 1).toBeLessThanOrEqual(40)
  const body = createBody()
  for (const avatar of ["blue", "pink"]) {
    body.select(avatar)
    body.pose(.1, .05)
    expect(triangles + body.mesh.geometry.index.count / 3).toBeLessThanOrEqual(50000)
  }
  body.mesh.geometry.dispose()
  body.mesh.material.dispose()
  const stars = scene.children.find(child => child.isPoints)
  const disposeStars = stars ? vi.spyOn(stars, "dispose") : null
  const dispose = vi.spyOn(meshes.at(-1).geometry, "dispose")
  world.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  if (disposeStars) expect(disposeStars).toHaveBeenCalledOnce()
})

it.each([true, false])("preserves limb thickness while sitting and raising hands (remote %s)", remote => {
  const body = createBody({ remote })
  const { mesh } = body
  for (const color of ["blue", "pink"]) {
    body.select(color)
    const positions = mesh.geometry.attributes.position
    body.gesture()
    for (let step = 0; step <= 8; step++) {
      body.pose(0, step ? .09 : 0, step / 8)
      // Opposite points on each ring should stay close to their rest diameter.
      for (let i = 0; i < positions.count; i += 16) {
        const diameter = positions.getZ(i + 4) - positions.getZ(i + 12)
        if (diameter < .05) continue
        const front = mesh.getVertexPosition(i + 4, new Vector3())
        const back = mesh.getVertexPosition(i + 12, new Vector3())
        expect(front.distanceTo(back) / diameter).toBeGreaterThan(.9)
      }
    }
  }
  mesh.geometry.dispose()
  mesh.material.dispose()
})

it.each(["zh", "en"])("walks every %s path from spawn, through the arch and back", async currentLang => {
  const { build } = await scenes.lobby()
  const world = build({ copy, rooms: dockRooms({ currentLang }) })
  const { plan } = world
  for (const room of plan.rooms) {
    const path = routeTo(room)
    expect(path.getPoint(0).length()).toBeCloseTo(ringRadius)
    const end = path.getPoint(1)
    expect(Math.hypot(end.x, end.z)).toBeCloseTo(plan.distance - room.halfDepth)
    const points = [
      plan.spawn, ...Array.from({ length: 33 }, (_, i) => {
        const angle = (room.yaw + Math.PI) * i / 32
        return [ringRadius * Math.sin(angle), ringRadius * Math.cos(angle)]
      }), ...path.getPoints(50).map(p => [p.x, p.z]), room.at(0, -1.84),
    ]
    const pos = { x: plan.spawn[0], z: plan.spawn[1] }
    for (const [x, z] of [...points, ...points.slice().reverse()]) {
      const dx = x - pos.x
      const dz = z - pos.z
      const distance = Math.hypot(dx, dz)
      const steps = Math.ceil(distance / .14)
      for (let i = 0; i < steps; i++) advance(plan, pos, 0, dx / distance, -dz / distance, distance / steps)
      expect(pos.x, room.key).toBeCloseTo(x)
      expect(pos.z, room.key).toBeCloseTo(z)
    }
    for (const side of [-1, 1]) {
      expect(canStand(plan, ...room.at(side * (room.width + .15), 0))).toBe(false)
    }
    for (const p of room.outline) expect(canStand(plan, ...room.at(p.x, p.y))).toBe(false)
  }
  const names = world.stations.map(group => group.name)
  expect(names).toEqual(expect.arrayContaining([
    "catSpeak", "catSpeakRoom", "resourcesRoom", "coursesRoom", "workspaceRoom", "communityRoom",
    "courses", "sit",
  ]))
  expect(names.includes("globalNews")).toBe(false)
  expect(names.includes("aiTutorRoom")).toBe(currentLang === "zh")
  world.dispose()
})

it("offers each dock action only beside its furniture and uses the dock translations", async () => {
  const { build } = await scenes.lobby()
  const nav = Object.fromEntries(rooms.map(key => [key, `dock-${key}`]))
  const world = build({ copy, rooms, nav })
  const targets = {
    community: ["communityRoom", .03],
    catSpeak: ["catSpeakRoom", .03],
    aiTutor: ["aiTutorRoom", .03],
    exploreCourses: ["coursesRoom", .03],
    learningResources: ["resourcesRoom", .03],
    workspace: ["workspaceRoom", .03],
  }
  for (const room of world.plan.rooms) {
    expect(HTMLCanvasElement.prototype.getContext().fillText).toHaveBeenCalledWith(nav[room.key], 256, expect.any(Number), 490)
    const [expected, y] = targets[room.key]
    const v = room.center
    const [x, z] = room.at(0, v)
    expect(canStand(world.plan, x, z), room.key).toBe(true)
    const camera = new PerspectiveCamera()
    camera.position.set(x, 1.68, z)
    const [ax, az] = room.at(0, v)
    camera.lookAt(ax, y, az)
    expect(nearby(world, camera)?.name, room.key).toBe(expected)
    camera.lookAt(x, 4, z)
    expect(nearby(world, camera), room.key).toBeNull()
    if (room.key === "catSpeak") {
      // Only the teleporter is interactable inside the Cat Speak pod; globe and wall panels are decorative.
      const [gx, gz] = room.at(0, v - 1.2)
      expect(canStand(world.plan, gx, gz)).toBe(true)
      camera.position.set(gx, 1.68, gz)
      const [tx, tz] = room.at(0, v - 3.13)
      camera.lookAt(tx, 1.62, tz)
      expect(nearby(world, camera)).toBeNull()
    }
    if (room.key === "community") {
      for (const side of [-1, 1]) expect(canStand(world.plan, ...room.at(side * 1.41, v + .12))).toBe(true)
    }
  }
  world.dispose()
})

it("exposes return teleporters and key routes across the five new dedicated rooms", async () => {
  const checks = [
    ["resourcesRoom", [
      ["lobby", -16.5, 0, -16.5, .03, 0],
      ["resources", 9.1, 0, 10.65, .6, 0],
      ["desk", -7.5, -5.2, -7.5, 1.4, -6.85],
      ["cards", 7.5, -5.2, 7.5, 1.4, -6.85],
    ]],
    ["coursesRoom", [
      ["lobby", -13.5, 0, -13.5, .03, 0],
      ["courses", 8.2, 0, 10.45, 1.8, 0],
      ["cards", 1.2, 0, 2.6, .8, 0],
      ["classes", 2.4, -6.3, 2.4, 1.6, -8.0],
      ["teachers", 2.4, 6.3, 2.4, 1.6, 8.0],
    ]],
    ["aiTutorRoom", [
      ["lobby", -10.65, 0, -10.65, .03, 0],
      ["cards", -1.9, 0, 0, 1.3, 0],
      ["levelAssessment", -4.0, -6.4, -4.8, 1.6, -7.9],
      ["learningPath", 3.8, -6.6, 4.6, 1.6, -8.0],
      ["speakingRoom", 4.5, 6.6, 4.6, 1.4, 8.0],
      ["vocabularyNotebook", -4.3, 6.7, -4.8, .85, 7.9],
    ]],
    ["workspaceRoom", [
      ["lobby", -18.5, 0, -18.5, .03, 0],
      ["dashboard", 13.4, 0, 15.4, 1.8, 0],
      ["myRooms", -11.4, -4.75, -11.4, 1.2, -6.52],
      ["vocabularyGalaxy", -7.6, 4.75, -7.6, 1.2, 6.52],
      ["trustScore", 11.4, 4.75, 11.4, 1.2, 6.52],
    ]],
    ["communityRoom", [
      ["lobby", -10.5, 0, -10.5, .03, 0],
      ["community", -1.9, 0, 0, .9, 0],
      ["messages", -2.7, -7.3, -2.7, 1.5, -9.15],
      ["pricing", 2.7, -7.3, 2.7, 1.5, -9.15],
      ["help", -2.7, 7.3, -2.7, 1.5, 9.15],
      ["workspace", 2.7, 7.3, 2.7, 1.5, 9.15],
    ]],
  ]
  for (const [sceneId, targets] of checks) {
    const { build } = await scenes[sceneId]()
    const world = build({ copy, nav: {} })
    for (const [expected, x, z, tx, ty, tz] of targets) {
      expect(canStand(world.plan, x, z), `${sceneId}:${expected}`).toBe(true)
      const camera = new PerspectiveCamera()
      camera.position.set(x, 1.68, z)
      camera.lookAt(tx, ty, tz)
      expect(nearby(world, camera)?.name, `${sceneId}:${expected}`).toBe(expected)
    }
    world.dispose()
  }
})

it("spawns at normal eye height inside the bay facing east with the teleporter centered underfoot", async () => {
  const canvas = document.createElement("canvas")
  Object.defineProperties(canvas, { clientWidth: { value: 1344 }, clientHeight: { value: 756 } })
  let frame
  vi.stubGlobal("requestAnimationFrame", callback => { frame = callback; return 1 })
  vi.stubGlobal("cancelAnimationFrame", () => { frame = null })
  const controls = explore(canvas, vi.fn(), vi.fn(), vi.fn(), createVisit())
  const { build } = await scenes.catSpeakRoom()
  controls.show("catSpeakRoom", build, { copy })
  frame(100)
  const camera = render.mock.calls.at(-1)[1]
  // Normal eye height immediately on spawn (no elevated entryLift drop on move).
  expect(camera.position.y).toBeCloseTo(1.68)
  expect(camera.position.x).toBeLessThan(-14)
  expect(camera.getWorldDirection(new Vector3()).x).toBeGreaterThan(.98)
  const pad = new Vector3(-14, .04, 0).project(camera)
  expect(pad.x).toBeCloseTo(0, 1)
  expect(pad.y).toBeLessThan(0)
  const reels = new Vector3(11, 1.85, 0).project(camera)
  expect(Math.max(Math.abs(reels.x), Math.abs(reels.y), Math.abs(reels.z))).toBeLessThan(1)
  controls.steer(0, 1)
  for (let i = 1; i <= 220; i++) frame(100 + 16 * i)
  expect(camera.position.y).toBeCloseTo(1.68)
  expect(camera.position.x).toBeGreaterThan(-3)
  controls.dispose()
})

it("opens the circular west spawn bay only through its mouth and keeps the four diagonal paths clear", async () => {
  const { build } = await scenes.catSpeakRoom()
  const world = build({ copy })
  const { plan } = world
  expect(canStand(plan, -16, 0)).toBe(true)
  expect(canStand(plan, -14, 0)).toBe(true)
  for (const side of [-1, 1]) {
    expect(canStand(plan, -14, side * 2.8)).toBe(false)
    expect(canStand(plan, -11, side * 2)).toBe(true)
    expect(canStand(plan, side * 11, 6.6)).toBe(false)
  }
  for (const [x, z] of [[-4.65, -3.1], [5.35, -4.33], [-4.65, 4.33], [5.4, 4.33], [7.8, 0]]) {
    for (let i = 0; i <= 40; i++) expect(canStand(plan, x * i / 40, z * i / 40)).toBe(true)
  }
  world.dispose()
})

it("lets players sit on each curved cinema cushion facing the east screen", async () => {
  const { build } = await scenes.catSpeakRoom()
  const world = build({ copy })
  const camera = new PerspectiveCamera()
  for (const z of [-.92, 0, .92]) {
    expect(canStand(world.plan, 9.8, z)).toBe(true)
    camera.position.set(9.8, 1.68, z)
    camera.lookAt(8.8, .52, z + .16)
    const target = nearby(world, camera)
    expect(target?.seat?.z).toBeCloseTo(z)
    expect(-Math.sin(target.seat.yaw)).toBeGreaterThan(.95)
  }
  world.dispose()
})

it("exposes all five Cat Speak routes and a return teleporter in the dedicated Cat Speak room", async () => {
  const { build } = await scenes.catSpeakRoom()
  const world = build({ copy, nav: {} })
  const targets = [
    ["globalNews", -4.65, -3.15, -4.65, 1.15, -4.96],
    ["catSpeak", 5.35, -4, 5.35, 1.5, -5.86],
    ["reels", 9.81, 0, 11.02, 1.85, 0],
    ["letters", 5.4, 4.15, 5.4, 1.35, 5.91],
    ["events", -4.65, 5, -4.65, 1.08, 6.14],
    ["lobby", -14, 0, -14, .03, 0],
  ]
  for (const [expected, x, z, tx, ty, tz] of targets) {
    expect(canStand(world.plan, x, z), expected).toBe(true)
    const camera = new PerspectiveCamera()
    camera.position.set(x, 1.68, z)
    camera.lookAt(tx, ty, tz)
    expect(nearby(world, camera)?.name, expected).toBe(expected)
  }
  world.dispose()
})

it("targets a stool, the tabletop or nothing from the same position", async () => {
  const { build } = await scenes.lobby()
  const world = build({ copy, rooms })
  const [x, z, , , yaw] = world.plan.stools[0]
  const camera = new PerspectiveCamera()
  camera.position.set(3.85 * Math.sin(yaw), 1.68, 3.85 * Math.cos(yaw))
  camera.lookAt(x, .58, z)
  expect(nearby(world, camera)?.name).toBe("sit")
  camera.lookAt(0, .9, 0)
  expect(nearby(world, camera)?.name).toBe("catSpeak")
  camera.lookAt(2 * x, 1.68, 2 * z)
  expect(nearby(world, camera)).toBeNull()
  camera.position.set(5.2 * Math.sin(yaw), 1.68, 5.2 * Math.cos(yaw))
  camera.lookAt(x, .58, z)
  expect(nearby(world, camera)).toBeNull()
  world.dispose()
})

it("blocks a classroom stool behind its desktop", async () => {
  const { build } = await scenes.classroom()
  const world = build({ copy })
  const camera = new PerspectiveCamera()
  camera.position.set(5.46, 1.68, -2.03)
  camera.lookAt(5.46, .585, -.25)
  expect(nearby(world, camera)).toBeNull()
  camera.position.set(5.46, 1.68, .48)
  camera.lookAt(5.46, .585, -.25)
  expect(nearby(world, camera)?.name).toBe("sit")
  world.dispose()
})

it("culls rooms behind the viewer and keeps the current room visible facing away from its entrance", async () => {
  const { build } = await scenes.lobby()
  const world = build({ copy, rooms })
  const camera = new PerspectiveCamera(68, 1.6, .08, 280)
  const room = world.plan.rooms.find(room => room.key === "workspace")
  const meshes = world.scene.children.filter(child => child.userData.room === room.key)
  expect(meshes.length).toBeGreaterThan(0)
  camera.updateMatrixWorld()
  world.updateVisibility(camera)
  expect(meshes.every(mesh => !mesh.visible)).toBe(true)
  const [x, z] = room.at(0, -1.6)
  camera.position.set(x, 1.68, z)
  camera.rotation.y = room.yaw
  camera.updateMatrixWorld()
  world.updateVisibility(camera)
  expect(meshes.every(mesh => mesh.visible)).toBe(true)
  world.dispose()
})

it("updates the local clock on the minute and cancels its timer on exit", async () => {
  const { build } = await scenes.lobby()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 25, 9, 59, 59))
  const world = build({ copy, rooms })
  try {
    const request = vi.fn()
    const { fillText } = HTMLCanvasElement.prototype.getContext()
    world.clock.update(request)
    expect(fillText.mock.lastCall[0]).toBe("09:59")
    vi.advanceTimersByTime(1000)
    expect(request).toHaveBeenCalledOnce()
    world.clock.update(request)
    expect(fillText.mock.lastCall[0]).toBe("10:00")
  } finally {
    world.dispose()
    const timers = vi.getTimerCount()
    vi.useRealTimers()
    expect(timers).toBe(0)
  }
})

it("gestures on click, leaves browser shortcuts alone, uses F only nearby and restores the camera after changing scenes", async () => {
  const canvas = document.createElement("canvas")
  Object.defineProperties(canvas, { clientWidth: { value: 1000 }, clientHeight: { value: 600 } })
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600 })
  canvas.setPointerCapture = vi.fn()
  let frame
  vi.stubGlobal("requestAnimationFrame", callback => { frame = callback; return 1 })
  vi.stubGlobal("cancelAnimationFrame", () => { frame = null })
  let time = 100
  function draw() {
    const next = frame
    frame = null
    next?.(time += 16)
  }
  const visit = createVisit()
  const open = vi.fn()
  const label = vi.fn()
  const controls = explore(canvas, open, vi.fn(), label, visit)
  const { build } = await scenes.lobby()
  controls.show("lobby", build, { copy, rooms })
  controls.configure(defaults, false, false)
  draw()
  const camera = render.mock.calls.at(-1)[1]
  const start = camera.position.clone()
  function click(pointerType, clientX, clientY) {
    for (const type of ["pointerdown", "pointerup", "lostpointercapture"]) {
      canvas.dispatchEvent(new PointerEvent(type, { button: 0, pointerType, pointerId: 1, clientX, clientY }))
    }
  }
  const key = (code, type = "keydown") => canvas.dispatchEvent(new KeyboardEvent(type, { code }))
  key("KeyF")
  for (const pointer of ["mouse", "touch"]) {
    click(pointer, 500, 300)
    draw()
    const player = render.mock.calls.at(-1)[0].children.at(-1)
    expect(player.morphTargetInfluences[3]).toBeGreaterThan(0)
    for (let i = 0; i < 50; i++) draw()
    expect(camera.position.equals(start)).toBe(true)
    expect(frame).toBeFalsy()
    expect(open).not.toHaveBeenCalled()
  }
  for (const code of ["ControlLeft", "ControlRight", "KeyW", "KeyF", "Space"]) {
    for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
      const event = new KeyboardEvent("keydown", { code, [modifier]: true, cancelable: true })
      canvas.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      expect(frame).toBeFalsy()
    }
  }
  expect(camera.position.equals(start)).toBe(true)
  // Under pointer lock the screen coordinates are ignored. Aim down at the floor.
  Object.defineProperty(document, "pointerLockElement", { configurable: true, value: canvas })
  try {
    const pitch = camera.rotation.x
    const look = new MouseEvent("mousemove")
    Object.defineProperties(look, { movementX: { value: 0 }, movementY: { value: 400 } })
    canvas.dispatchEvent(look)
    draw()
    expect(camera.rotation.x - pitch).toBeCloseTo(-400 * defaults.sensitivity * .022 * Math.PI / 180)
    click("mouse", 500, 300)
    draw()
    expect(open).not.toHaveBeenCalled()
    for (let i = 0; i < 50; i++) draw()
    expect(camera.position.equals(start)).toBe(true)
    expect(frame).toBeFalsy()
  } finally {
    delete document.pointerLockElement
  }
  time += 800
  key("KeyW")
  key("KeyD")
  draw()
  expect(camera.position.distanceTo(start)).toBeCloseTo(4 / 60)
  key("KeyD", "keyup")
  for (let i = 0; i < 104; i++) draw()
  key("KeyW", "keyup")
  click("mouse", 500, 300)
  expect(open).not.toHaveBeenCalled()
  key("KeyF")
  expect(open).toHaveBeenCalledWith("catSpeak")
  const moved = camera.position.clone()
  expect(moved.z).toBeLessThan(start.z)
  controls.show("lobby", build, { copy, rooms })
  draw()
  expect(camera.position.equals(moved)).toBe(true)
  controls.show("classroom", (await scenes.classroom()).build, { copy, rooms })
  draw()
  expect(visit.scene).toBe("classroom")
  controls.steer(1, 0)
  draw()
  expect(camera.position.x).toBeGreaterThan(0)
  controls.show("lobby", build, { copy, rooms })
  draw()
  expect(camera.position.equals(moved)).toBe(true)
  const [x, z, , , yaw] = createPlan(rooms).stools[0]
  controls.show("classroom", (await scenes.classroom()).build, { copy, rooms })
  visit.poses.lobby = { x: x * 1.35, z: z * 1.35, yaw, pitch: -.96 }
  controls.show("lobby", build, { copy, rooms })
  draw()
  for (let i = 0; i < 50; i++) draw()
  const standing = camera.position.clone()
  expect(label).toHaveBeenLastCalledWith("sit")
  controls.interact("catSpeak")
  expect(open).toHaveBeenCalledOnce()
  controls.interact("sit")
  draw()
  expect(camera.position.y).toBeLessThan(standing.y)
  expect(camera.position.y).toBeGreaterThan(1.45)
  for (let i = 0; i < 30; i++) draw()
  expect(camera.position.x).toBeCloseTo(x)
  expect(camera.position.z).toBeCloseTo(z)
  expect(frame).toBeFalsy()
  expect(label).toHaveBeenLastCalledWith("stand")
  key("KeyF")
  for (let i = 0; i < 30; i++) draw()
  expect(camera.position.equals(standing)).toBe(true)
  controls.dispose()
  expect(frame).toBeFalsy()
})

it("targets the nearest visible account with F and rejects stale touch prompts", async () => {
  const canvas = document.createElement("canvas")
  Object.defineProperties(canvas, { clientWidth: { value: 800 }, clientHeight: { value: 450 } })
  let frame
  vi.stubGlobal("requestAnimationFrame", fn => { frame = fn; return 1 })
  vi.stubGlobal("cancelAnimationFrame", () => { frame = null })
  const draw = () => frame(performance.now() + 200)
  const room = Object.assign(new EventEmitter(), {
    state: "connected", remoteParticipants: new Map(),
    localParticipant: { identity: "1", publishData: vi.fn().mockResolvedValue() },
  })
  const label = vi.fn(), open = vi.fn()
  const controls = explore(canvas, open, vi.fn(), label, createVisit(room), vi.fn())
  const { build } = await scenes.lobby()
  const world = build({ copy, rooms })
  const [x, z] = world.plan.spawn
  const send = (identity, distance, seq = 1) => {
    const peer = room.remoteParticipants.get(identity) ?? { identity, name: "Alex", metadata: '{"accountId":99}' }
    room.remoteParticipants.set(identity, peer)
    const packet = [seq, "lobby", x, z - distance, 0, 0, 0, 0, "blue"]
    room.emit(RoomEvent.DataReceived, new TextEncoder().encode(JSON.stringify(packet)), peer, 0, poseTopic)
    return peer
  }
  try {
    controls.show("lobby", () => world, {})
    controls.configure(defaults, false)
    draw()
    send("../123", 1)
    send("7", 2.5)
    draw()
    expect(label).toHaveBeenLastCalledWith(null)
    send("7", 1.5, 2)
    const alex = send("user_42", 1)
    draw()
    const [profile] = label.mock.lastCall
    expect(profile).toEqual({ accountId: 42, name: "Alex" })
    const packets = room.localParticipant.publishData.mock.calls.length
    canvas.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF" }))
    expect(open).toHaveBeenCalledExactlyOnceWith(profile)
    expect(room.localParticipant.publishData).toHaveBeenCalledTimes(packets)
    room.emit(RoomEvent.ParticipantDisconnected, alex)
    controls.interact(profile)
    draw()
    expect(label).toHaveBeenLastCalledWith({ accountId: 7, name: "Alex" })
    controls.interact(profile)
    expect(open).toHaveBeenCalledOnce()
    world.blockers.push(new Box3(new Vector3(x - 1, 0, z - .6), new Vector3(x + 1, 3, z - .5)))
    controls.configure(defaults, false)
    draw()
    expect(label).toHaveBeenLastCalledWith(null)
  } finally {
    controls.dispose()
  }
})
