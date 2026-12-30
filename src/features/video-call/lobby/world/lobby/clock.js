import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three"

export function lobbyClock(b) {
  const canvas = document.createElement("canvas")
  canvas.width = 448
  canvas.height = 176
  const ctx = canvas.getContext("2d")
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const mesh = b.scenery(new PlaneGeometry(1.36, .53),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  mesh.position.y = 2.74
  let minute
  let timer

  function update(request) {
    const now = Date.now()
    const next = Math.floor(now / 60000)
    if (minute === next) return
    minute = next
    const time = new Date(now)
    const digits = n => String(n).padStart(2, "0")
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.beginPath()
    ctx.roundRect(6, 6, 436, 164, 82)
    ctx.fillStyle = "#08293ae8"
    ctx.fill()
    ctx.strokeStyle = "#8ff6ff"
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#fff8db"
    ctx.font = "bold 104px monospace"
    ctx.fillText(digits(time.getHours()) + ":" + digits(time.getMinutes()), 224, 92, 360)
    map.needsUpdate = true
    clearTimeout(timer)
    timer = setTimeout(request, 60000 - now % 60000)
  }

  return {
    update,
    face(yaw) {
      mesh.rotation.y = yaw
      mesh.updateMatrixWorld()
    },
    dispose() { clearTimeout(timer) },
  }
}
