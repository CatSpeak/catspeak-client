export const yaw = 0.022
export const mouseRadians = (counts, sensitivity) => counts * sensitivity * yaw * (Math.PI / 180)
export const cm360 = (dpi, sensitivity) => 914.4 / (dpi * sensitivity * yaw)

export const bindings = {
  forward: "KeyW", left: "KeyA", backstep: "KeyS", right: "KeyD",
  jump: "Space", sprint: "ShiftLeft",
  crouch: "ControlLeft", interact: "KeyF", settings: "KeyO",
}

export const keyLabel = code => code.replace(/^Key|^Digit/, "").replace("Control", "Ctrl").replace(/(Left|Right)$/, " $1")
export const validCode = code => typeof code === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Space|Arrow(Up|Down|Right|Left)|(Alt|Control|Shift)(Left|Right))$/.test(code)

export function rebind(keys, action, code) {
  if (!validCode(code)) return keys
  const other = Object.keys(keys).find(name => keys[name] === code)
  return { ...keys, ...(other && { [other]: keys[action] }), [action]: code }
}

export function actionFor(keys, code) {
  const match = Object.keys(keys).find(name => keys[name] === code)
  if (match) return match
  if (code === "ShiftRight" && keys.sprint === "ShiftLeft") return "sprint"
  if (code === "ControlRight" && keys.crouch === "ControlLeft") return "crouch"
}

export const ranges = {
  sensitivity: [1, 10, 0.01],
  fov: [52, 96, 1],
}
export const defaults = { bindings, avatar: "blue", toggle: false, sensitivity: 5, fov: 68 }
const key = "catspeak.lounge.view.v1"

export function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    // Previous saves included untouched defaults along with user changes.
    if (!saved?.version && saved?.sensitivity === 1) saved.sensitivity = defaults.sensitivity
    if (saved?.bindings && (saved.version ?? 0) < 4) {
      for (const [name, old] of Object.entries({ crouch: "KeyC", interact: "KeyE" })) {
        if (saved.bindings[name] === old && !Object.values(saved.bindings).includes(bindings[name])) {
          saved.bindings[name] = bindings[name]
        }
      }
    }
    if (saved?.version === 2 && saved.sensitivity === 1.8) saved.sensitivity = defaults.sensitivity
    const values = { ...defaults }
    for (const [field, [low, high]] of Object.entries(ranges)) {
      const value = saved?.[field]
      if (Number.isFinite(value) && value >= low && value <= high) values[field] = value
    }
    if (saved?.avatar === "pink") values.avatar = "pink"
    values.toggle = saved?.toggle === true
    // Older profiles may already use Space or Shift. Swap in newly added actions.
    const keys = Object.keys(bindings).filter(name => Object.hasOwn(saved?.bindings ?? {}, name))
      .map(name => [name, saved.bindings[name]])
    const codes = keys.map(([, code]) => code)
    if (codes.every(validCode) && new Set(codes).size === codes.length) {
      values.bindings = keys.reduce((current, [name, code]) => rebind(current, name, code), bindings)
    }
    return values
  } catch {
    return defaults
  }
}

export function saveSettings(values) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...values, version: 4 }))
  } catch {
    // Settings still work for this visit when storage is unavailable.
  }
}
