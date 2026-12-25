import { CanvasTexture, ImageLoader, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three"
import iconUrl from "@/shared/assets/icons/logo/icon.svg"

export const loadIcon = () => new ImageLoader().loadAsync(iconUrl)

// One transparent, upright billboard. Only its yaw changes as the player walks.
export function hologram(b, icon) {
  const canvas = document.createElement("canvas")
  canvas.width = 768
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  const beam = ctx.createLinearGradient(0, 268, 0, 512)
  beam.addColorStop(0, "#65ffff08")
  beam.addColorStop(1, "#66ffffb0")
  ctx.fillStyle = beam
  ctx.beginPath()
  ctx.moveTo(76, 268)
  ctx.lineTo(692, 268)
  ctx.lineTo(470, 512)
  ctx.lineTo(298, 512)
  ctx.fill()
  ctx.shadowColor = "#56ffff"
  ctx.shadowBlur = 24
  ctx.fillStyle = "#073f50de"
  ctx.strokeStyle = "#9cffff"
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(32, 64, 704, 232, 88)
  ctx.fill()
  ctx.stroke()
  ctx.shadowBlur = 0
  if (icon) ctx.drawImage(icon, 68, 100, 160, 160)
  ctx.fillStyle = "#fff8db"
  ctx.font = "bold 100px system-ui"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText("Cat Speak", 465, 180, 424)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const mesh = b.scenery(new PlaneGeometry(2.4, 1.6),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  mesh.position.y = 1.75
  return mesh
}
