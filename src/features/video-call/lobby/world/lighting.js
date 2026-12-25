import { Color, Float32BufferAttribute, SRGBColorSpace, TextureLoader, Vector3 } from "three"
import five from "./shadows-five.png"
import six from "./shadows-six.png"

// Orthographic captures of the two dock layouts, covering [-23, 23] metres
// on both axes. Other layouts retain the procedural contact shading.
const layouts = {
  "learningResources,exploreCourses,workspace,community,catSpeak": five,
  "learningResources,exploreCourses,aiTutor,workspace,community,catSpeak": six,
}

export async function loadShadows(rooms) {
  const source = layouts[rooms.join(",")]
  if (!source) return null
  const map = await new TextureLoader().loadAsync(source)
  map.colorSpace = SRGBColorSpace
  return map
}

export function floorUV(geometry, start = 0, end = geometry.attributes.position.count) {
  const { position } = geometry.attributes
  const uv = new Float32BufferAttribute(new Float32Array(position.count * 2), 2)
  // Walls and ceiling sample the white corner of the texture.
  for (let i = start; i < end; i++) {
    uv.setXY(i, .5 + position.getX(i) / 46, .5 - position.getZ(i) / 46)
  }
  geometry.setAttribute("uv", uv)
}

// Evaluate the reference hemisphere and overhead Lambert terms once for
// each world-space normal. Only positions and baked RGB reach the GPU.
export function lighting(dark, lamp) {
  const sky = new Color(dark ? 0xb4caff : 0xfff9f0)
  const ground = new Color(dark ? 0xb09bdf : 0xffd2bf)
  const sun = new Color(dark ? 0xffddf5 : 0xffefca).multiplyScalar(dark ? 1.25 : 1.74)
  const source = new Vector3(...lamp)
  const direction = new Vector3()
  const n = new Vector3()
  const light = new Color()
  return (geometry, paint) => {
    const { position, normal } = geometry.attributes
    const colors = new Float32Array(position.count * 3)
    const color = new Color(paint)
    for (let i = 0; i < position.count; i++) {
      n.fromBufferAttribute(normal, i)
      direction.fromBufferAttribute(position, i).sub(source).normalize().negate()
      const direct = Math.max(0, n.dot(direction))
      const contact = 1 - .35 * Math.exp(-position.getY(i) * 3)
      light.lerpColors(ground, sky, .5 + .5 * n.y).multiplyScalar(2.12)
      colors[i * 3] = color.r * (light.r + sun.r * direct) * contact / Math.PI
      colors[i * 3 + 1] = color.g * (light.g + sun.g * direct) * contact / Math.PI
      colors[i * 3 + 2] = color.b * (light.b + sun.b * direct) * contact / Math.PI
    }
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    geometry.deleteAttribute("normal")
    geometry.deleteAttribute("uv")
  }
}
