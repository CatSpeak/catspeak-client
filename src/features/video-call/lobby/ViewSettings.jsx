import { useState } from "react"
import { defaults, ranges, keyLabel, rebind, validCode } from "./settings"
import styles from "./lobby.module.css"

function NumericField({ name, value, update, title }) {
  const [draft, setDraft] = useState(null)
  const [min, max, step] = ranges[name]
  return (
    <label>
      {title}
      <input type="number" min={min} max={max} step={step} value={draft ?? value}
        onBlur={() => setDraft(null)}
        onChange={event => {
          const input = event.target
          setDraft(input.value)
          if (input.validity.valid && input.value) update(name, input.valueAsNumber)
        }} />
    </label>
  )
}

export default function ViewSettings({ copy, values, change, fallback }) {
  const [listening, listen] = useState(null)
  const update = (field, value) => change({ ...values, [field]: value })

  return (
    <div className={styles.settings}>
      <div className={styles.sensitivity}>
        <NumericField name="sensitivity" title={copy.sensitivity} value={values.sensitivity} update={update} />
        <input type="range" aria-label={copy.sensitivity} min={ranges.sensitivity[0]}
          max={ranges.sensitivity[1]} step={ranges.sensitivity[2]} value={values.sensitivity}
          onChange={event => update("sensitivity", event.target.valueAsNumber)} />
      </div>
      {fallback && <p role="status">{copy.fallback}</p>}
      <label>
        <span>{copy.fov}</span>
        <output>{values.fov}&deg;</output>
        <input type="range" min={ranges.fov[0]} max={ranges.fov[1]} step={ranges.fov[2]} value={values.fov}
          aria-label={copy.fov} onChange={event => update("fov", event.target.valueAsNumber)} />
      </label>
      <label>
        {copy.crouch}
        <select value={values.toggle ? "toggle" : "hold"} onChange={event => update("toggle", event.target.value === "toggle")}>
          <option value="hold">{copy.hold}</option>
          <option value="toggle">{copy.toggle}</option>
        </select>
      </label>
      <label>
        {copy.avatar}
        <select value={values.avatar} onChange={event => update("avatar", event.target.value)}>
          <option value="blue">{copy.blue}</option>
          <option value="pink">{copy.pink}</option>
        </select>
      </label>
      <h3 className="font-bold">{copy.keys}</h3>
      <div className={styles.bindings}>
        {Object.entries(values.bindings).map(([action, code]) => (
          <button key={action} type="button" aria-pressed={listening === action}
            onClick={() => listen(listening === action ? null : action)}
            onBlur={() => listen(null)}
            onKeyDown={event => {
              if (listening !== action || !validCode(event.code)) return
              event.preventDefault()
              update("bindings", rebind(values.bindings, action, event.code))
              listen(null)
            }}>
            {copy[action]} <kbd>{listening === action ? copy.press : keyLabel(code)}</kbd>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <button className={styles.action} onClick={() => change(defaults)}>{copy.reset}</button>
      </div>
      <p>{copy.look}</p>
      <p>{copy.local}</p>
    </div>
  )
}
