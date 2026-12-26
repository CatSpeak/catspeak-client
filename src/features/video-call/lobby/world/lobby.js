import {
  Box3, DoubleSide, Frustum, Matrix4, Vector3, CylinderGeometry, ExtrudeGeometry,
  Shape,
} from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { furnitureBatch } from "./furniture"
import { loadShadows } from "./lighting"
import { createBuilder } from "./builder"
import { readingRoom } from "./readingRoom"
import { createPlan, depth, radius } from "./loungePlan"
import { entrance, roomShell, surface } from "./architecture"
import { furnishRoom } from "./interiors"
import { hologram, loadIcon } from "./hologram"
import { lobbyClock } from "./clock"
import { loungeShell } from "./loungeShell"
import { spaceBackdrop } from "./horizon"

const ivory = "#fff1d2"
const amber = "#ffb626"
const coral = "#ff5753"
const teal = "#176566"

function reading({ box }, alternate = false) {
  box("#f9cf98", 0, 1.28, -.32, 2.68, 2.56, .16, .08)
  for (const x of [-1.245, 1.245]) box(ivory, x, 1.28, 0, .19, 2.56, .8, .08)
  for (const y of [.1, 1.27, 2.46]) box(ivory, 0, y, .05, 2.4, .18, .72, .08)
  const rows = [["#74ba8b", "#49a9cb", "#b277b0"], [coral, "#f89137", amber]]
  rows.forEach((palette, row) => {
    for (let i = 0; i < 9; i++) {
      const height = .92 - .028 * (i % 3)
      box(palette[alternate ? 2 - Math.floor(i / 3) : Math.floor(i / 3)], (i - 4) * .248, .198 + row * 1.17 + height / 2,
        .09, .238, height, .48)
    }
  })
}

function windowSeat({ add, seat: sit }) {
  for (let i = -4; i <= 4; i++) {
    const a = i * .19
    sit(3.54 * Math.sin(a), -3.54 * Math.cos(a), Math.PI - a, .55)
  }
  // Curve a continuous upholstered seat along the glass.
  const seat = new Shape()
  seat.absarc(0, 0, 4.16, -2.47, -.67, false)
  seat.absarc(0, 0, 3.27, -.67, -2.47, true)
  seat.closePath()
  add(new ExtrudeGeometry(seat, {
    depth: .42, bevelSize: .065, bevelThickness: .065, bevelSegments: 3, curveSegments: 32,
  }).rotateX(Math.PI / 2), "#a66cbe", 0, .49, 0)
  for (const a of [-.76, -.32, .35, .76]) {
    add(new RoundedBoxGeometry(.72, .61, .3, 2, .14).rotateX(-.16).rotateY(-a), a < 0 ? amber : coral,
      3.96 * Math.sin(a), .797, -3.96 * Math.cos(a))
  }
  const back = new Shape()
  back.absarc(0, 0, 4.22, -2.47, -.67, false)
  back.absarc(0, 0, 4.11, -.67, -2.47, true)
  back.closePath()
  add(new ExtrudeGeometry(back, {
    depth: .62, bevelSize: .036, bevelThickness: .036, bevelSegments: 2, curveSegments: 28,
  }).rotateX(Math.PI / 2), "#744c90", 0, 1.18, 0)
}

function bookTable({ add, box }) {
  add(new CylinderGeometry(.78, .75, .12, 36), ivory, 0, .72, 0)
  add(new CylinderGeometry(.22, .35, .68, 24), "#bb634c", 0, .34, 0)
  for (const side of [-1, 1]) {
    box(teal, side * .223, .82, 0, .46, .05, .62, .02, side * .1)
    box(ivory, side * .21, .87, 0, .42, .07, .56, .02, side * .1)
    for (let i = 0; i < 4; i++) box("#996766", side * .21, .91, i * .065 - .12, .26, .009, .016, 0, side * .1)
  }
}

function welcome({ furnish }, { table, stools }) {
  const radius = table[2]
  furnish("catSpeak", table, ({ add }) => {
    add(new CylinderGeometry(radius, radius - .04, .12, 48), ivory, 0, .81, 0)
    add(new CylinderGeometry(radius - .04, radius - .08, .065, 48), amber, 0, .72, 0)
    add(new CylinderGeometry(.48, .68, .7, 32), coral, 0, .35, 0)
    add(new CylinderGeometry(.38, .44, .06, 32), teal, 0, .9, 0)
    add(new CylinderGeometry(.31, .31, .018, 32), "#84ffff", 0, .94, 0)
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
  for (const a of [-1.68, 1.38]) {
    place("resources", [3.76 * Math.sin(a), -depth - 3.76 * Math.cos(a), 1.34, .4, -a],
      tools => reading(tools, a < 0))
  }
  const seat = b.furnish("social", room.at(0, -depth), windowSeat)
  // Short tangents follow the curved seat without including the book table.
  seat.footprints = Array.from({ length: 9 }, (_, i) => {
    const a = (i - 4) * .2
    return room.at(3.71 * Math.sin(a), -depth - 3.71 * Math.cos(a), .38, .44, -a)
  })
  place("resources", [0, -depth - 1.12, .78, .78], bookTable)
}

// Keep the shell and door faces visible. Cull each room against its full
// circular pod bounds so side walls never pop in through the glass dome.
function visibility(scene, rooms, logo, clock) {
  const frustum = new Frustum()
  const matrix = new Matrix4()
  const portals = rooms.map(room => {
    const bounds = new Box3()
    for (const x of [-radius, radius]) {
      for (const z of [-depth - radius, room.halfDepth]) {
        const [u, v] = room.at(x, z)
        bounds.expandByPoint(new Vector3(u, 0, v))
        bounds.expandByPoint(new Vector3(u, 5.2, v))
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
