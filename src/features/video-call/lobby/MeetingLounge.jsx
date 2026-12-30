import { lazy, Suspense, useCallback, useEffect, useState } from "react"
import { useAuth } from "@/features/auth"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, ChevronRight, Menu, Play, Maximize, Minimize, Settings, Smartphone, Users, X } from "lucide-react"
import { getCommunityLang, getProfilePath } from "@/shared/utils/navigation"
import { useLanguage } from "@/shared/context/LanguageContext"
import CardDeck from "./CardDeck"
import Destinations from "./Destinations"
import RoomPlayers from "./RoomPlayers"
import { actions, resolveDestination, scenes } from "./registry"
import { createVisit } from "./visit"
import LanguageSwitcher from "@/shared/components/ui/LanguageSwitcher"
import FirstPerson from "./FirstPerson"
import ViewSettings from "./ViewSettings"
import { useImmersiveView } from "./useImmersiveView"
import { actionFor, hasShortcutModifier, readSettings, saveSettings } from "./settings"
import { lobbyCopy } from "./copy"
import styles from "./lobby.module.css"

const ResourceDesk = lazy(() => import("./ResourceDesk"))

export default function MeetingLounge({ onExit, externalOpen, visit: activeVisit, onNavigate, lang: homeLang, browsing, hidden }) {
  const { user } = useAuth()
  const params = useParams()
  const lang = homeLang ?? params.lang ?? getCommunityLang()
  const navigate = useNavigate()
  const [visit] = useState(() => activeVisit ?? createVisit())
  const [scene, setScene] = useState(visit.scene)
  const { language, t } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const [panel, setPanel] = useState(null)
  const menuOpen = panel === "destinations"
  const chatting = panel === "nearby"
  const aiming = panel === "aim"
  if (aiming && (externalOpen || browsing || hidden)) setPanel(null)
  const [group, setGroup] = useState(null)
  const [failed, setFailed] = useState(false)
  const [settings, setSettings] = useState(readSettings)
  const [players, setPlayers] = useState([])
  const showMenu = useCallback(() => {
    setGroup(null)
    setPanel("destinations")
  }, [])
  const { canvas, fallback, mode, enter, release, fullscreen, toggleFullscreen } = useImmersiveView(failed, externalOpen, showMenu)
  const paused = !!panel || !!externalOpen || mode === "cursor"

  const open = useCallback((name, section = null) => {
    setGroup(section)
    release()
    setPanel(name)
  }, [release])

  const fail = useCallback(() => {
    release()
    setPanel(null)
    setFailed(true)
  }, [release])

  const resume = useCallback(() => {
    setPanel(null)
    enter()
  }, [enter])

  function changeSettings(values) {
    setSettings(values)
    saveSettings(values)
  }

  function openPage(path) {
    const target = resolveDestination(path, lang)
    if (!target) return
    release()
    setPanel(null)
    const go = onNavigate ?? navigate
    go(target)
  }

  function select(id) {
    if (Number.isSafeInteger(id?.accountId) && id.accountId > 0) {
      openPage(getProfilePath(id.accountId))
      return
    }
    if (Object.hasOwn(scenes, id)) {
      setScene(id)
      resume()
      return
    }
    const action = actions[id]
    if (action?.panel) open(action.panel)
    if (action?.group) open("destinations", action.group)
    if (action?.path) openPage(typeof action.path === "function" ? action.path(user) : action.path)
  }

  useEffect(() => {
    function handleKey(event) {
      if (externalOpen || (failed && !panel) || hasShortcutModifier(event) || event.isComposing) return
      if (event.key === "Escape") {
        if (panel === "nearby" || panel === "emote") return
        event.stopPropagation()
        if (event.repeat) return
        event.preventDefault()
        if (aiming) setPanel(null)
        else if (panel) resume()
        else open("destinations")
        return
      }
      if (event.repeat || panel || event.target !== canvas.current) return
      const action = actionFor(settings.bindings, event.code)
      if (action === "settings") {
        event.preventDefault()
        open("settings")
      }
    }
    window.addEventListener("keydown", handleKey, true)
    return () => window.removeEventListener("keydown", handleKey, true)
  }, [aiming, canvas, externalOpen, failed, open, panel, resume, settings.bindings])

  return (
    <section className={styles.meeting} hidden={hidden} inert={!!browsing} data-exploring={!paused && !failed} aria-label={copy.title}>
      {!failed && (
        <FirstPerson nav={t.nav} lang={lang} canvas={canvas} copy={copy} open={select} fail={fail} scene={scene} visit={visit}
          emoting={panel === "emote" && !externalOpen} openEmotes={() => open("emote")} resume={resume}
          aiming={aiming} startAim={() => setPanel("aim")} stopAim={() => setPanel(null)}
          chatting={chatting && !externalOpen} openChat={() => open("nearby")} onPlayers={setPlayers}
          settings={settings} blocked={!!panel || !!externalOpen} paused={paused} suspended={!!browsing} mode={mode} enter={enter} />
      )}
      {!failed && !externalOpen && !panel && (
        <div className={styles.rotate}>
          <Smartphone className="rotate-90" size={44} aria-hidden="true" />
          <p>{copy.rotate}</p>
          <button type="button" className={styles.action} onClick={() => open("destinations")}>{copy.destinations}</button>
          {document.fullscreenEnabled && !fullscreen && (
            <button type="button" className={styles.action} onClick={toggleFullscreen}>{copy.full}</button>
          )}
          <button type="button" className="min-h-11 underline" onClick={onExit}>{copy.exit}</button>
        </div>
      )}
      {browsing || chatting || aiming || panel === "emote" ? null : failed && !panel ? (
        <div className={styles.error} role="alert">
          <p>{copy.no3d}</p>
          <button className={styles.action} onClick={() => open("destinations")}>{copy.destinations}</button>
          <button className={styles.action} onClick={() => setFailed(false)}>{copy.retry}</button>
          <button className={styles.action} onClick={onExit}>{copy.exit}</button>
        </div>
      ) : panel ? (
        <div className={styles.shade}>
          <div key={panel} className={`${styles.panel} ${menuOpen && !failed ? styles.panelWide : ""}`} role="dialog" aria-label={copy[panel]}>
            <header>
              {!menuOpen && (
                <button type="button" aria-label={copy.menu} onClick={() => open("destinations")}>
                  <ArrowLeft size={18} />
                </button>
              )}
              <h2>{menuOpen && !failed ? copy.menu : copy[panel]}</h2>
              {menuOpen && <LanguageSwitcher className="text-sm font-normal" />}
              <button type="button" autoFocus className={styles.resume} onClick={resume}>
                {failed ? <X aria-label={copy.lounge}/> : <><Play size={16} /> {copy.resume}</>}
              </button>
            </header>
            {menuOpen && (
              <div className={!failed ? "grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:gap-5" : ""}>
                <div className="min-w-0">
                  {!failed && <div className={styles.quick}>
                    <button type="button" onClick={() => open("settings")}><Settings size={17}/>{copy.settings}</button>
                    {document.fullscreenEnabled && (
                      <button type="button" onClick={toggleFullscreen}>
                        {fullscreen ? <Minimize size={17}/> : <Maximize size={17}/>}
                        {fullscreen ? copy.exitFull : copy.full}
                      </button>
                    )}
                    <button type="button" onClick={onExit}><X size={17}/>{copy.exit}</button>
                  </div>}
                  {!failed && (
                    <button
                      type="button"
                      onClick={() => open("players")}
                      className="mb-3 flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-[#c4d0ff24] bg-[#1f2338] px-3 py-2 text-sm font-semibold text-[#eef1ff] transition-colors hover:border-[#c4d0ff57] hover:bg-[#2a304d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27d] md:hidden"
                    >
                      <Users size={17} className="text-[#ffd27d]" aria-hidden="true" />
                      <span>{copy.players}</span>
                      <span className="ml-auto rounded-full bg-[#2a304d] px-2 py-0.5 text-xs font-bold text-[#ffd27d]">
                        {players.length || 1}
                      </span>
                      <ChevronRight size={17} className="text-[#b8c2e0]" aria-hidden="true" />
                    </button>
                  )}
                  <Destinations copy={copy} scene={scene} failed={failed}
                    select={select} group={group} lang={lang} openPage={openPage}/>
                </div>
                {!failed && (
                  <aside className="hidden min-h-0 flex-col border-l border-[#c4d0ff1f] pl-5 md:flex">
                    <RoomPlayers
                      players={players}
                      scene={scene}
                      roomName={copy[scene]}
                      avatar={settings.avatar}
                      copy={copy}
                      onSelect={select}
                    />
                  </aside>
                )}
              </div>
            )}
            {panel === "players" && (
              <RoomPlayers
                players={players}
                scene={scene}
                roomName={copy[scene]}
                avatar={settings.avatar}
                copy={copy}
                onSelect={select}
                hideHeader
              />
            )}
            {panel === "settings" && (
              <ViewSettings shared={!!visit.room} copy={copy} values={settings} fallback={fallback} change={changeSettings} />
            )}
            {panel === "cards" && <CardDeck copy={copy}/>}
            {panel === "desk" && (
              <Suspense fallback={<span role="status">…</span>}>
                <ResourceDesk copy={copy} lang={lang}/>
              </Suspense>
            )}
          </div>
        </div>
      ) : (
        <div className={styles.tools}>
          <button type="button" aria-label={copy.destinations} aria-haspopup="dialog" onClick={() => open("destinations")}>
            <Menu size={19} /> {copy[scene]} <kbd>Esc</kbd>
          </button>
          {visit.room && players.length > 0 && (
            <span className={styles.playerCount} aria-label={`${copy.players}: ${players.length}`} title={copy.players}>
              <Users size={16} aria-hidden="true" />
              {players.length}
            </span>
          )}
        </div>
      )}
      <span className="sr-only">{visit.room ? copy.shared : copy.local}</span>
    </section>
  )
}
