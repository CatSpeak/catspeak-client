export const yaw = 0.022
export const mouseRadians = (counts, sensitivity) => counts * sensitivity * yaw * (Math.PI / 180)
export const cm360 = (dpi, sensitivity) => 914.4 / (dpi * sensitivity * yaw)

export const bindings = {
  forward: "KeyW", left: "KeyA", backstep: "KeyS", right: "KeyD",
  jump: "Space", sprint: "ShiftLeft",
  interact: "KeyF", settings: "KeyO", nearby: "KeyT", emote: "Tab",
}

export const hasShortcutModifier = event => event.ctrlKey || event.altKey || event.metaKey ||
  (event.code === "Tab" && event.shiftKey)
export const keyLabel = code => code.replace(/^Key|^Digit/, "").replace(/(Left|Right)$/, " $1")
export const validCode = code => typeof code === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Space|Tab|Arrow(Up|Down|Right|Left)|Shift(Left|Right))$/.test(code)

export function rebind(keys, action, code) {
  if (!validCode(code)) return keys
  const other = Object.keys(keys).find(name => keys[name] === code)
  return { ...keys, ...(other && { [other]: keys[action] }), [action]: code }
}

export function actionFor(keys, code) {
  const match = Object.keys(keys).find(name => keys[name] === code)
  if (match) return match
  if (code === "ShiftRight" && keys.sprint === "ShiftLeft") return "sprint"
}

export const ranges = {
  sensitivity: [1, 10, 0.01],
  fov: [52, 96, 1],
}
export const defaults = { bindings, avatar: "blue", sensitivity: 5, fov: 68 }
const key = "catspeak.lounge.view.v1"

export function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    // Previous saves included untouched defaults along with user changes.
    if (!saved?.version && saved?.sensitivity === 1) saved.sensitivity = defaults.sensitivity
    if ((saved?.version ?? 0) < 5 && saved?.bindings?.emote === "KeyG") {
      saved.bindings.emote = bindings.emote
    }
    if ((saved?.version ?? 0) < 4 && saved?.bindings?.interact === "KeyE" &&
      !Object.values(saved.bindings).includes(bindings.interact)) {
      saved.bindings.interact = bindings.interact
    }
    if (saved?.version === 2 && saved.sensitivity === 1.8) saved.sensitivity = defaults.sensitivity
    const values = { ...defaults }
    for (const [field, [low, high]] of Object.entries(ranges)) {
      const value = saved?.[field]
      if (Number.isFinite(value) && value >= low && value <= high) values[field] = value
    }
    if (saved?.avatar === "pink") values.avatar = "pink"
    // Older profiles may already use Space or Shift. Swap in newly added actions.
    const keys = Object.keys(bindings).map(name => [name, saved?.bindings?.[name]])
      .filter(([, code]) => validCode(code))
    const codes = keys.map(([, code]) => code)
    if (new Set(codes).size === codes.length) {
      values.bindings = keys.reduce((current, [name, code]) => rebind(current, name, code), bindings)
    }
    return values
  } catch {
    return defaults
  }
}

export function saveSettings(values) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...values, version: 5 }))
  } catch {
    // Settings still work for this visit when storage is unavailable.
  }
}
