import {
  Box3, BoxGeometry, SphereGeometry, CylinderGeometry, MeshLambertMaterial,
  MeshBasicMaterial, InstancedMesh, Object3D, Color, HemisphereLight,
  DirectionalLight, Scene, CanvasTexture, PlaneGeometry, Mesh, SRGBColorSpace, Fog,
} from "three"

export function createBuilder({ sky, haze, compact = false, baked = false }) {
  const scene = new Scene()
  scene.background = new Color(sky)
  if (haze) scene.fog = new Fog(haze, 19, 199)
  if (!baked) {
    scene.add(new HemisphereLight(0xb4caff, 0x9b89c8, 1.95))
    const sun = new DirectionalLight(0xdceaff, 1.3)
    sun.position.set(-6, 9, 3)
    scene.add(sun)
  }

  const shapes = {
    box: new BoxGeometry(),
    ball: new SphereGeometry(0.5, compact ? 8 : 12, compact ? 6 : 8),
    round: new CylinderGeometry(0.5, 0.5, 1, compact ? 14 : 24),
    cone: new CylinderGeometry(0.06, 0.5, 1, 12),
  }
  const matte = new MeshLambertMaterial()
  const bright = new MeshBasicMaterial()
  const batches = new Map()
  const transform = new Object3D()
  const stations = []
  const blockers = []
  function target(name) {
    const group = { name, bounds: new Box3(), parts: [] }
    stations.push(group)
    return group
  }
  let station = null
  let originX = 0
  let originZ = 0
  let yaw = 0
  let zone = null
  function room(key) {
    zone = key
  }
  function position(object, x, y, z) {
    object.position.set(originX + x * Math.cos(yaw) + z * Math.sin(yaw), y,
      originZ + z * Math.cos(yaw) - x * Math.sin(yaw))
  }

  // Register a seat in the same local frame as its furniture, without a new mesh.
  function seat(x, z, angle = 0, height = .58, draw) {
    const group = target("sit")
    position(transform, x, height, z)
    const point = transform.position
    group.bounds.expandByPoint(point)
    group.footprints = [[point.x, point.z, .33, .33, yaw + angle]]
    group.seat = { x: point.x, z: point.z, yaw: yaw + angle, height }
    if (draw) {
      const previous = station
      station = group
      draw()
      station = previous
    } else if (station) {
      group.parts = station.parts
      group.bench = station
      station.seats ??= []
      station.seats.push(group)
    }
    return group
  }

  function place(shape, color, x, y, z, w, h, d, tilt = 0, lit = true) {
    const key = shape + lit + zone
    if (!batches.has(key)) batches.set(key, { shape, lit, zone, items: [] })
    position(transform, x, y, z)
    transform.rotation.set(0, yaw, tilt, "YXZ")
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    batches.get(key).items.push({ matrix: transform.matrix.clone(), color, station })
  }

  const box = (...args) => place("box", ...args)
  // Classic desks have no action, but their tops still hide the far stool.
  function tabletop(color, x, y, z, width, height, depth) {
    box(color, x, y, z, width, height, depth)
    blockers.push(new Box3().setFromCenterAndSize(transform.position, transform.scale))
  }
  const ball = (...args) => place("ball", ...args)
  const disk = (...args) => place("round", ...args)
  const cone = (...args) => place("cone", ...args)
  const glow = (shape, color, x, y, z, w, h, d, tilt) =>
    place(shape, color, x, y, z, w, h, d, tilt, false)

  // Rasterize only the short, localized signs, once when the scene is built.
  const surfaces = []
  function scenery(geometry, material, solid = false) {
    const mesh = new Mesh(geometry, material)
    if (solid && station) {
      station.bounds.expandByObject(mesh)
      station.parts.push({
        mesh, position: geometry.attributes.position, indexArray: geometry.index?.array,
        start: 0, end: geometry.index?.count ?? geometry.attributes.position.count,
      })
    }
    mesh.userData.room = zone
    surfaces.push(mesh)
    scene.add(mesh)
    return mesh
  }
  function object(node) {
    node.userData.room = zone
    scene.add(node)
    return node
  }
  function sign(text, x, y, z, width, height, ink = "#fff8db") {
    const canvas = document.createElement("canvas")
    canvas.width = 512
    canvas.height = Math.round(512 * height / width)
    const ctx = canvas.getContext("2d")
    ctx.fillStyle = ink
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = `bold ${Math.round(canvas.height * .72)}px system-ui`
    ctx.fillText(text, 256, canvas.height / 2, 490)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({
      map, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }))
    position(mesh, x, y, z)
    mesh.rotation.y = yaw
    mesh.updateMatrixWorld()
    station?.bounds.expandByObject(mesh)
    mesh.userData.room = zone
    surfaces.push(mesh)
    scene.add(mesh)
  }

  function origin(x, z, action, angle = 0) {
    yaw = angle
    originX = x
    originZ = z
    station = action ? target(action) : null
    return station
  }

  function finish() {
    for (const { shape, lit, items, zone } of batches.values()) {
      const mesh = new InstancedMesh(shapes[shape], lit ? matte : bright, items.length)
      mesh.userData.room = zone
      mesh.geometry.computeBoundingBox()
      items.forEach((item, index) => {
        mesh.setMatrixAt(index, item.matrix)
        const color = new Color(item.color)
        mesh.setColorAt(index, color)
        if (item.station) {
          const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(item.matrix)
          item.station.bounds.union(bounds)
          item.station.parts.push({ mesh, index, bounds, color, glow: color.clone().lerp(new Color("#ffdc72"), .43) })
        }
      })
      scene.add(mesh)
    }
    let current = null
    function tint(group, active) {
      group?.parts.forEach(({ mesh, index, color, glow, tint }) => {
        if (tint) return tint(active)
        if (index === undefined) {
          mesh.material.color.setRGB(...(active ? [1.25, 1.36, 1.42] : [1, 1, 1]))
          return
        }
        mesh.setColorAt(index, active ? glow : color)
        mesh.instanceColor.needsUpdate = true
      })
    }
    return {
      scene,
      stations, blockers,
      highlight(group) {
        if (current === group) return
        tint(current, false)
        tint(group, true)
        current = group
      },
      dispose() {
        const textures = new Set()
        for (const { geometry, material } of surfaces) {
          geometry.dispose()
          if (material.map) textures.add(material.map)
          material.dispose()
        }
        textures.forEach(texture => texture.dispose())
        scene.children.forEach(child => child.dispose?.())
        Object.values(shapes).forEach(shape => shape.dispose())
        matte.dispose()
        bright.dispose()
      },
    }
  }

  return { box, tabletop, ball, disk, cone, glow, sign, scenery, object, seat, origin, room, finish }
}
