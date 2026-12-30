import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Loader2, Move } from "lucide-react"
import { keyLabel } from "./settings"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { dockRooms } from "./directory"
import { scenes } from "./registry"
import styles from "./lobby.module.css"

const CROWDED_THRESHOLD = 30
const DEFAULT_CROWDED_WARNING = "Room is crowded (30+ players here). Spread across rooms or keep camera off for best smoothness."

export default function FirstPerson({ nav, lang, canvas, copy: interfaceCopy, open, fail, settings, blocked, paused, suspended = false, mode, enter, scene, visit }) {
  // Reuse the dock labels on interior signs and nearby actions as well.
  const copy = useMemo(() => ({
    ...interfaceCopy,
    community: nav.community,
    courses: nav.exploreCourses,
    resources: nav.learningResources,
    practice: nav.aiTutor,
    workspace: nav.workspace,
  }), [interfaceCopy, nav])
  const [available, setAvailable] = useState(true)
  const [target, label] = useState(null)
  const [sameSceneCount, setSameSceneCount] = useState(0)
  const controls = useRef(null)
  const peerUnsubRef = useRef(null)
  const [loaded, setLoaded] = useState(null)
  const ready = loaded === scene
  const { isStudent } = useRoleOverride()
  const activate = useEffectEvent(open)

  useEffect(() => {
    let cancelled = false
    const rooms = dockRooms({ currentLang: lang, isStudent })
    Promise.all([import("./world/core/explore"), scenes[scene]()]).then(async ([{ explore }, { build, loadAssets }]) => {
      if (cancelled) return
      const assets = await loadAssets?.(rooms)
      if (cancelled) return assets?.shadows?.dispose()
      if (!controls.current) {
        controls.current = explore(canvas.current, name => activate(name), fail, label, visit, setAvailable)
        peerUnsubRef.current?.()
        peerUnsubRef.current = controls.current.onPeerChange?.(({ sameSceneCount: nextCount }) => {
          setSameSceneCount(nextCount)
        }) ?? null
        setSameSceneCount(controls.current.getSameSceneCount?.() ?? 0)
      }
      controls.current.show(scene, build, { copy, nav, rooms, ...assets })
      setLoaded(scene)
    }).catch(() => {
      if (!cancelled) fail()
    })
    return () => { cancelled = true }
  }, [canvas, copy, fail, isStudent, lang, nav, scene, visit])

  useEffect(() => () => {
    peerUnsubRef.current?.()
    peerUnsubRef.current = null
    controls.current?.dispose()
    controls.current = null
  }, [])

  useEffect(() => {
    controls.current?.configure(settings, paused || blocked || !ready)
  }, [ready, settings, paused, blocked])

  useEffect(() => {
    controls.current?.setSuspended?.(suspended)
  }, [ready, suspended])

  function steer(event) {
    const pad = event.currentTarget
    if (!pad.hasPointerCapture(event.pointerId)) return
    const rect = pad.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width * 2 - 1
    const y = (event.clientY - rect.top) / rect.height * 2 - 1
    controls.current?.steer(x, -y)
    const distance = Math.max(1, Math.hypot(x, y))
    pad.firstElementChild.style.transform = `translate(${x * 24 / distance}px, ${y * 24 / distance}px)`
  }

  return (
    <div className={styles.world}>
      <canvas ref={canvas} aria-label={copy.look} tabIndex={blocked ? -1 : 0}
        onClick={() => {
          // A returning click can restore window focus after pointerdown.
          if (!blocked && (paused || mode === "drag")) enter()
        }}
      />
      {!suspended && sameSceneCount + 1 > CROWDED_THRESHOLD && (
        <p
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-4 left-1/2 z-10 max-w-[min(90vw,34rem)] -translate-x-1/2 rounded-full border border-amber-400/35 bg-neutral-950/80 px-3.5 py-1.5 text-center text-xs font-medium text-amber-200 shadow-lg backdrop-blur-sm"
        >
          {copy.crowded || DEFAULT_CROWDED_WARNING}
        </p>
      )}
      {!available && <p role="status" className="absolute top-20 left-1/2 -translate-x-1/2 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white">{copy.localOnly}</p>}
      {!ready && <Loader2 role="status" className="absolute left-1/2 top-1/2 animate-spin" />}
      {ready && !paused && !blocked && mode !== "drag" && <span className={styles.reticle} aria-hidden="true" />}
      {ready && target && !paused && !blocked && (
        <div className={styles.target} aria-live="polite">
          <div>
            {mode === "touch" ? (
              <button type="button" onClick={() => controls.current?.interact(target)}>{copy[target]}</button>
            ) : (
              <><kbd>{keyLabel(settings.bindings.interact)}</kbd> {copy[target]}</>
            )}
          </div>
        </div>
      )}
      {ready && !blocked && createPortal(<div className={styles.pad} aria-hidden="true"
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId)
          steer(event)
        }}
        onPointerMove={steer}
        onLostPointerCapture={event => {
          controls.current?.steer(0, 0)
          event.currentTarget.firstElementChild.style.transform = ""
        }}>
        <span><Move size={19} /></span>
      </div>, document.body)}
    </div>
  )
}
