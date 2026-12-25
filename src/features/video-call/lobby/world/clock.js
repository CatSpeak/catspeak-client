import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, Raycaster, SRGBColorSpace } from "three"

export function lobbyClock(b, dark, copy, distance) {
  const canvas = document.createElement("canvas")
  canvas.width = 768
  canvas.height = 192
  const ctx = canvas.getContext("2d")
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const mesh = b.scenery(new PlaneGeometry(2.16, .54),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  mesh.position.y = 2.74
  const name = dark ? "lightMode" : "darkMode"
  const ray = new Raycaster()
  let minute
  let timer

  function update(request) {
    const now = Date.now()
    const next = Math.floor(now / 60000)
    if (minute === next) return
    minute = next
    const time = new Date(now)
    const digits = n => String(n).padStart(2, "0")
    ctx.beginPath()
    ctx.roundRect(4, 4, 760, 184, 92)
    ctx.fillStyle = "#073f50"
    ctx.fill()
    ctx.strokeStyle = "#9cffff"
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#fff8db"
    ctx.font = "bold 112px monospace"
    ctx.fillText(digits(time.getHours()) + ":" + digits(time.getMinutes()), 213, 98, 336)
    ctx.beginPath()
    ctx.roundRect(406, 22, 335, 148, 74)
    ctx.fillStyle = dark ? "#ffcf68" : "#302959"
    ctx.fill()
    ctx.fillStyle = dark ? "#46271a" : "#fff8db"
    ctx.font = "bold 54px system-ui"
    ctx.fillText(copy[name], 574, 98, 294)
    map.needsUpdate = true
    clearTimeout(timer)
    timer = setTimeout(request, 60000 - now % 60000)
  }

  return {
    name, parts: [], update,
    face(yaw) {
      mesh.rotation.y = yaw
      mesh.updateMatrixWorld()
    },
    hit(camera, x = 0, y = 0) {
      if (Math.hypot(camera.position.x, camera.position.z) > distance) return false
      ray.setFromCamera({ x, y }, camera)
      return ray.intersectObject(mesh, false).length > 0
    },
    dispose() { clearTimeout(timer) },
  }
}
