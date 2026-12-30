import { useEffectEvent, useLayoutEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import { emotes } from "./emotes"

const sector = 2 * Math.PI / emotes.length

export default function EmoteWheel({ copy, heldKey, finish }) {
  const ref = useRef(null)
  const [selected, setSelected] = useState(null)
  const release = useEffectEvent(finish)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!heldKey) {
      dialog.showModal()
      return () => dialog.close()
    }

    // Keep pointer lock. Clamp the virtual cursor so reversing direction is quick.
    let x = 0, y = 0, choice = null
    function move(event) {
      x += event.movementX
      y += event.movementY
      const radius = Math.hypot(x, y)
      if (radius > 80) {
        x *= 80 / radius
        y *= 80 / radius
      }
      const index = Math.round(Math.atan2(x, -y) / sector)
      const next = radius < 16 ? null : (index + emotes.length) % emotes.length
      if (next === choice) return
      choice = next
      setSelected(next)
    }
    function keyUp(event) {
      if (event.code === heldKey) release(choice)
    }
    const cancel = () => release(null)
    window.addEventListener("mousemove", move)
    window.addEventListener("keyup", keyUp, true)
    window.addEventListener("blur", cancel)
    document.addEventListener("visibilitychange", cancel)
    return () => {
      window.removeEventListener("mousemove", move)
      window.removeEventListener("keyup", keyUp, true)
      window.removeEventListener("blur", cancel)
      document.removeEventListener("visibilitychange", cancel)
    }
  }, [heldKey])

  function choose(id) {
    // Release modal focus before restoring the canvas and pointer lock.
    ref.current.close()
    finish(id)
  }

  return (
    <dialog ref={ref} open={heldKey ? true : undefined} aria-label={copy.emote}
      className="fixed inset-0 m-auto size-[min(272px,92dvw,94dvh)] max-h-none max-w-none touch-manipulation select-none rounded-full border border-white/25 bg-[#10152bf5] text-white shadow-xl backdrop:bg-black/30"
      onCancel={event => { event.preventDefault(); choose() }}
      onClick={event => { if (!heldKey && event.target === event.currentTarget) choose() }}>
      {emotes.map((icon, id) => {
        const angle = id * sector
        return (
          <button type="button" key={icon} aria-label={copy.emoteNames[id]} disabled={!!heldKey}
            title={heldKey ? undefined : copy.emoteNames[id]} data-selected={selected === id || undefined}
            style={{ left: 50 + 34 * Math.sin(angle) + "%", top: 50 - 34 * Math.cos(angle) + "%" }}
            className="absolute grid aspect-square w-[25%] min-w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-3xl enabled:hover:bg-white/20 focus-visible:outline-[#ffd27d] enabled:active:bg-white/30 data-[selected]:bg-amber-300/25 data-[selected]:ring-2 data-[selected]:ring-[#ffd27d]"
            onClick={() => choose(id)}>{icon}</button>
        )
      })}
      <button type="button" aria-label={copy.resume} disabled={!!heldKey} onClick={() => choose()}
        className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white/80 hover:bg-white/15 focus-visible:outline-[#ffd27d]">
        <X size={22} />
      </button>
    </dialog>
  )
}
