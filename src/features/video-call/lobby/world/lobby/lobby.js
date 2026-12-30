import {
  Box3, DoubleSide, Frustum, Matrix4, Vector3, CylinderGeometry,
} from "three"
import { furnitureBatch } from "../core/furniture"
import { loadShadows } from "../core/lighting"
import { createBuilder } from "../core/builder"
import { readingRoom } from "./readingRoom"
import { createPlan, podCenter } from "./loungePlan"
import { entrance, roomShell, surface } from "./architecture"
import { furnishRoom, floorTeleporter } from "./interiors"
import { hologram, loadIcon } from "./hologram"
import { lobbyClock } from "./clock"
import { loungeShell } from "./loungeShell"
import { spaceBackdrop } from "../core/horizon"

const ivory = "#fff1d2"
const amber = "#ffb626"
const coral = "#ff5753"
const teal = "#176566"

function reading({ box }, alternate = false) {
  box("#f9cf98", 0, 1.18, -.24, 2.08, 2.36, .12, .05)
  for (const x of [-.96, .96]) box(ivory, x, 1.18, 0, .14, 2.36, .56, .04)
  for (const y of [.1, 1.16, 2.26]) box(ivory, 0, y, .04, 1.88, .14, .5, .04)
  const rows = [["#74ba8b", "#49a9cb", "#b277b0"], [coral, "#f89137", amber]]
  rows.forEach((palette, row) => {
    for (let i = 0; i < 6; i++) {
      const height = .82 - .03 * (i % 3)
      box(palette[alternate ? 2 - Math.floor(i / 2) : Math.floor(i / 2)], (i - 2.5) * .29, .18 + row * 1.07 + height / 2,
        .07, .26, height, .38)
    }
  })
}

function bookTable({ add, box }) {
  add(new CylinderGeometry(.68, .65, .1, 18), ivory, 0, .7, 0)
  add(new CylinderGeometry(.18, .3, .65, 14), "#bb634c", 0, .325, 0)
  for (const side of [-1, 1]) {
    box(teal, side * .2, .79, 0, .42, .045, .56, .015, side * .1)
    box(ivory, side * .19, .835, 0, .38, .06, .5, .015, side * .1)
  }
}

function welcome({ furnish }, { table, stools }) {
  const radius = table[2]
  furnish("catSpeak", table, ({ add }) => {
    add(new CylinderGeometry(radius, radius - .04, .12, 48), ivory, 0, .81, 0)
    add(new CylinderGeometry(radius - .04, radius - .08, .065, 48), amber, 0, .72, 0)
    add(new CylinderGeometry(.68, .92, .7, 32), coral, 0, .35, 0)
    add(new CylinderGeometry(.52, .6, .06, 32), teal, 0, .9, 0)
    add(new CylinderGeometry(.44, .44, .018, 32), "#84ffff", 0, .94, 0)
  })
  stools.forEach((at, i) => furnish(null, at, ({ add, seat }) => {
    seat(0, 0, 0, .58, () => {
      add(new CylinderGeometry(.33, .31, .16, 20), i % 2 ? teal : coral, 0, .5, 0)
      add(new CylinderGeometry(.14, .25, .42, 16), "#bb634c", 0, .21, 0)
    })
  }))
}

function library(b, room, place, glass) {
  readingRoom(b, room, glass)
  b.furnish(null, room.at(0, podCenter), ({ add }) => {
    add(new CylinderGeometry(1.16, 1.18, .006, 16), "#2c3148", 0, .006, 0)
  })
  const pad = b.furnish("resourcesRoom", room.at(0, podCenter), tools => floorTeleporter(tools, "#ef775e", 1))
  pad.footprints = [room.at(0, podCenter, 1.0, 1.0, 0)]
  // Slim decorative bookshelves along the curved wings + open book table at back.
  for (const a of [-1.22, 1.22]) {
    place(null, [3.6 * Math.sin(a), podCenter - 3.6 * Math.cos(a), 1.05, .36, -a],
      tools => reading(tools, a < 0))
  }
  place(null, [0, podCenter - 2.95, .72, .72], bookTable)
}

// Keep the shell and door faces visible. Cull each room against its full
// bridge + spherical pod bounds so side walls never pop in through the glass dome.
function visibility(scene, rooms, logo, clock) {
  const frustum = new Frustum()
  const matrix = new Matrix4()
  const portals = rooms.map(room => {
    const bounds = new Box3()
    for (const x of [-5.35, 5.35]) {
      for (const z of [podCenter - 5.35, room.halfDepth]) {
        const [u, v] = room.at(x, z)
        bounds.expandByPoint(new Vector3(u, -3.0, v))
        bounds.expandByPoint(new Vector3(u, 7.6, v))
      }
    }
    const meshes = scene.children.filter(mesh => mesh.userData.room === room.key)
    const [x, z] = room.at(0, 0)
    return { room, bounds, meshes, x, z }
  })
  return camera => {
    logo.rotation.y = Math.atan2(camera.position.x, camera.position.z)
    clock.face(logo.rotation.y)
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const { room, bounds, meshes, x, z } of portals) {
      const v = (camera.position.x - x) * room.sin + (camera.position.z - z) * room.cos
      const visible = v < room.halfDepth || frustum.intersectsBox(bounds)
      for (const mesh of meshes) mesh.visible = visible
    }
  }
}

export async function loadAssets(rooms) {
  const [shadows, icon] = await Promise.all([loadShadows(rooms), loadIcon()])
  return { shadows, icon }
}

export function build({ copy, nav, rooms, shadows = null, icon }) {
  const plan = createPlan(rooms)
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b)
  const hub = furnitureBatch(b, plan.lamp)
  const glass = loungeShell(b, plan)
  welcome(hub, plan)
  hub.flush()
  const logo = hologram(b, icon)
  const clock = lobbyClock(b)
  for (const room of plan.rooms) {
    const [x, z] = room.at(0, 0)
    const gold = room.key === "exploreCourses"
    const door = b.origin(x, z, gold ? "courses" : null, room.yaw)
    // Keep the golden frame itself selectable, with an unobstructed opening.
    if (gold) {
      door.footprints = [-1, 1].map(side => room.at(side * (room.width + .26), 0, .26, room.halfDepth))
      const frame = surface()
      entrance(frame, room)
      frame.install(b)
    }
    b.sign(nav?.[room.key] || room.key, 0, room.key === "learningResources" ? 4.03 : 3.9,
      room.halfDepth + .045, 3.74, .58, gold ? "#533019" : ivory)
    b.origin(0, 0)
    b.room(room.key)
    const batch = furnitureBatch(b, room.lamp)
    const furniture = []
    function place(action, footprint, draw) {
      const at = room.at(...footprint)
      plan.obstacles.push(at)
      furniture.push(footprint)
      batch.furnish(action, at, draw)
    }
    if (room.key === "learningResources") library({ ...b, furnish: batch.furnish }, room, place, glass)
    else {
      const decorate = (x, z, draw, action = null, footprint) => {
        const at = footprint ? room.at(...footprint) : room.at(x, z)
        batch.furnish(action, at, draw)
      }
      furnishRoom(room.key, place, b, copy, decorate)
      b.origin(0, 0)
      roomShell(b, room, furniture, glass)
    }
    batch.flush()
    b.room(null)
  }
  const glassMesh = glass.install(b, null, {
    transparent: true, opacity: .16, depthWrite: false, side: DoubleSide,
  })
  glassMesh.renderOrder = 1
  const world = b.finish()
  return {
    ...world, plan, clock, updateVisibility: visibility(world.scene, plan.rooms, logo, clock),
    dispose() {
      clock.dispose()
      world.dispose()
    },
  }
}
