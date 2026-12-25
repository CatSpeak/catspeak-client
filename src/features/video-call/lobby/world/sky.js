import { dome } from "./horizon"

export function skyColors(dark) {
  return {
    sky: dark ? "#343b67" : "#99dcfa",
    night: dark,
    haze: dark ? "#7c7198" : "#d3ecf4",
  }
}

export function sky(builder, dark) {
  dome(builder, dark)
  for (const [x, y, z] of [[-25, 13, -40], [7, 17, -44], [37, 9, -22], [-35, 9, 22], [14, 16, 35]]) {
    const color = dark ? "#8583ad" : "#fff7e4"
    builder.glow("ball", color, x, y, z, 10, 1.6, 4)
    builder.glow("ball", color, x - .6, y + .75, z, 4, 2.5, 3)
  }
}
