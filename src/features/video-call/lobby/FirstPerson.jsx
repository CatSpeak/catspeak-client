import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Loader2, Move, Smile } from "lucide-react"
import { actionFor, hasShortcutModifier, keyLabel } from "./settings"
import EmoteWheel from "./EmoteWheel"
import { emotes, emoteDuration } from "./emotes"
import NearbyChat from "./nearby-chat/NearbyChat"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { dockRooms } from "./directory"
import { scenes } from "./registry"
import styles from "./lobby.module.css"

const CROWDED_THRESHOLD = 30
const DEFAULT_CROWDED_WARNING = "Room is crowded (30+ players here). Spread across rooms or keep camera off for best smoothness."

export default function FirstPerson({ nav, lang, canvas, copy: interfaceCopy, open, fail, settings, blocked, paused, suspended = false, mode, enter, scene, visit,
  chatting, openChat, emoting, openEmotes, aiming, startAim, stopAim, resume, onPlayers }) {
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
  const prompt = target?.accountId ? copy.viewProfile(target.name) : copy[target]
  const [sameSceneCount, setSameSceneCount] = useState(0)
  const [reaction, setReaction] = useState(null)
  useEffect(() => {
    if (reaction === null) return
    const timer = setTimeout(() => setReaction(null), emoteDuration)
    return () => clearTimeout(timer)
  }, [reaction])
  const controls = useRef(null)
  const peerUnsubRef = useRef(null)
  const [loaded, setLoaded] = useState(null)
  const ready = loaded?.scene === scene
  const chat = ready && loaded.chat
  const { isStudent } = useRoleOverride()
  const activate = useEffectEvent(open)
  const updatePlayers = useEffectEvent(list => onPlayers?.(list))

  useEffect(() => {
    let cancelled = false
    const rooms = dockRooms({ currentLang: lang, isStudent })
    Promise.all([import("./world/core/explore"), scenes[scene]()]).then(async ([{ explore }, { build, loadAssets }]) => {
      if (cancelled) return
      const assets = await loadAssets?.(rooms)
      if (cancelled) return assets?.shadows?.dispose()
      if (!controls.current) {
        controls.current = explore(canvas.current, name => activate(name), fail, label, visit, setAvailable, updatePlayers)
        peerUnsubRef.current?.()
        peerUnsubRef.current = controls.current.onPeerChange?.(({ sameSceneCount: nextCount }) => {
          setSameSceneCount(nextCount)
        }) ?? null
        setSameSceneCount(controls.current.getSameSceneCount?.() ?? 0)
      }
      const chat = controls.current.show(scene, build, { copy, nav, rooms, ...assets })
      setLoaded({ scene, chat })
    }).catch((err) => {
      console.error("[3D Lobby] Failed to initialize:", err)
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
      <canvas ref={canvas} aria-label={copy.look} tabIndex={blocked && !aiming ? -1 : 0}
        onKeyDown={event => {
          if (!chat || event.nativeEvent.isComposing || hasShortcutModifier(event)) return
          const action = actionFor(settings.bindings, event.code)
          if (action !== "nearby" && action !== "emote") return
          if (blocked && !aiming) return
          event.preventDefault()
          event.stopPropagation()
          if (aiming || event.repeat || (action === "emote" && reaction !== null)) return
          if (action === "nearby") openChat()
          else startAim()
        }}
        onClick={() => {
          // A returning click can restore window focus after pointerdown.
          if (!blocked && (paused || mode === "drag")) enter()
        }}
      />
      {chat && <NearbyChat key={scene} chat={chat} copy={copy.nearby} open={chatting}
        shortcut={keyLabel(settings.bindings.nearby)}
        hidden={blocked && !chatting} onOpen={openChat} onClose={resume}>
        <button type="button" aria-label={copy.emote} aria-haspopup="dialog" disabled={reaction !== null}
          aria-keyshortcuts={keyLabel(settings.bindings.emote)} title={copy.holdEmote(keyLabel(settings.bindings.emote))} onClick={openEmotes}
          className="flex min-h-11 min-w-11 touch-manipulation items-center justify-center gap-2 rounded-full border border-white/25 bg-[#10152bd9] px-3 [@media(pointer:coarse)]:size-11 [@media(pointer:coarse)]:p-0 text-white hover:text-[#ffd27d] focus-visible:outline-[#ffd27d]">
          {reaction !== null ? <span role="status" className="text-2xl">{emotes[reaction]}</span> : <Smile size={21} />}
          <kbd aria-hidden="true" className="text-sm font-bold text-[#ffd27d] [@media(pointer:coarse)]:hidden">{keyLabel(settings.bindings.emote)}</kbd>
        </button>
      </NearbyChat>}
      {chat && (emoting || aiming) && (
        <EmoteWheel copy={copy} heldKey={aiming ? settings.bindings.emote : null}
          finish={id => {
            if (id != null) {
              controls.current.emote(id)
              setReaction(id)
            }
            if (aiming) stopAim()
            else resume()
          }} />
      )}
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
              <button type="button" onClick={() => controls.current?.interact(target)}>{prompt}</button>
            ) : (
              <><kbd>{keyLabel(settings.bindings.interact)}</kbd> {prompt}</>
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
