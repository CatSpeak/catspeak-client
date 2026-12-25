import { lazy, Suspense, useCallback, useEffect, useState } from "react"
import { useAuth } from "@/features/auth"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Menu, Moon, Sun, Play, Maximize, Minimize, Settings, Smartphone, X } from "lucide-react"
import { getCommunityLang } from "@/shared/utils/navigation"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTheme } from "@/shared/context/ThemeContext"
import CardDeck from "./CardDeck"
import Destinations from "./Destinations"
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
  const { isDark, setTheme } = useTheme()
  const { language, t } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const [panel, setPanel] = useState(null)
  const menuOpen = panel === "destinations"
  const [group, setGroup] = useState(null)
  const [failed, setFailed] = useState(false)
  const [settings, setSettings] = useState(readSettings)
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
    if (id === "lightMode" || id === "darkMode") return setTheme(id === "lightMode" ? "light" : "dark")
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
      if (externalOpen || (failed && !panel) || hasShortcutModifier(event)) return
      if (event.key === "Escape") {
        event.stopPropagation()
        if (event.repeat) return
        event.preventDefault()
        if (panel) resume()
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
  }, [canvas, externalOpen, failed, open, panel, resume, settings.bindings])

  return (
    <section className={styles.meeting} hidden={hidden} inert={!!browsing} data-exploring={!paused && !failed} aria-label={copy.title}>
      {!failed && (
        <FirstPerson nav={t.nav} lang={lang} canvas={canvas} copy={copy} open={select} fail={fail} scene={scene} visit={visit}
          settings={settings} blocked={!!panel || !!externalOpen} paused={paused} mode={mode} enter={enter} />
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
      {browsing ? null : failed && !panel ? (
        <div className={styles.error} role="alert">
          <p>{copy.no3d}</p>
          <button className={styles.action} onClick={() => open("destinations")}>{copy.destinations}</button>
          <button className={styles.action} onClick={() => setFailed(false)}>{copy.retry}</button>
          <button className={styles.action} onClick={onExit}>{copy.exit}</button>
        </div>
      ) : panel ? (
        <div className={styles.shade}>
          <div key={panel} className={styles.panel} role="dialog" aria-label={copy[panel]}>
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
              <>
                {!failed && <div className={styles.quick}>
                  <button type="button" onClick={() => open("settings")}><Settings size={17}/>{copy.settings}</button>
                  <button type="button" onClick={() => setTheme(isDark ? "light" : "dark")}>
                    {isDark ? <Sun size={17}/> : <Moon size={17}/>}
                    {isDark ? copy.lightMode : copy.darkMode}
                  </button>
                  {document.fullscreenEnabled && (
                    <button type="button" onClick={toggleFullscreen}>
                      {fullscreen ? <Minimize size={17}/> : <Maximize size={17}/>}
                      {fullscreen ? copy.exitFull : copy.full}
                    </button>
                  )}
                  <button type="button" onClick={onExit}><X size={17}/>{copy.exit}</button>
                </div>}
                <Destinations copy={copy} scene={scene} failed={failed}
                  select={select} group={group} lang={lang} openPage={openPage}/>
              </>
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
            <Menu size={19} /> {copy[scene]} <kbd>{copy.menu} · Esc</kbd>
          </button>
        </div>
      )}
      <span className="sr-only">{visit.room ? copy.shared : copy.local}</span>
    </section>
  )
}
