import { dome, starfield } from "./horizon"

export function skyColors() {
  return {
    sky: "#0b1128",
    haze: "#1e2348",
  }
}

export function sky(builder) {
  dome(builder)
  starfield(builder, 320)
}
