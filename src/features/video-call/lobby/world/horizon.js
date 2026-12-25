import {
  BackSide, Color, Float32BufferAttribute, MeshBasicMaterial, SphereGeometry,
} from "three"

// Fixed vertex colors give the sky a bright horizon without a texture or a sky shader.
export function dome({ scenery }, dark) {
  const geometry = new SphereGeometry(220, 24, 16)
  const { position } = geometry.attributes
  const low = new Color(dark ? "#bb8195" : "#ffeac6")
  const high = new Color(dark ? "#172958" : "#3acfe1")
  const colors = []
  for (let i = 0; i < position.count; i++) {
    const t = Math.min(1, Math.max(0, position.getY(i) / 142))
    colors.push(...low.clone().lerp(high, Math.sqrt(t)).toArray())
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
  scenery(geometry, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false }))
}
