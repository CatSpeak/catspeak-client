import { useState } from "react"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { directory } from "./directory"
import { BookOpen, Bot, Briefcase, Compass, GraduationCap, Home, Layers, Newspaper, Sofa, Trees } from "lucide-react"
import { scenes } from "./registry"
import styles from "./lobby.module.css"

const icons = {
  lobby: Trees, classroom: GraduationCap, studio: Sofa, catSpeakRoom: Newspaper,
  resourcesRoom: BookOpen, coursesRoom: Compass, aiTutorRoom: Bot,
  workspaceRoom: Briefcase, communityRoom: Home,
  desk: BookOpen, cards: Layers, catSpeak: Newspaper,
}

export default function Destinations({ copy, scene, select, failed, lang, group, openPage }) {
  const { t } = useLanguage()
  const { isAuthenticated } = useAuth()
  const { isTeacher, isStudent, activeRole } = useRoleOverride()
  const [section, setSection] = useState(group)
  const [query, setQuery] = useState("")
  const groups = directory({ currentLang: lang, isTeacher, isStudent, activeRole, isAuthenticated }, t.nav, copy)
  const search = query.trim().toLocaleLowerCase()
  const pages = groups.filter(g => !section || section === g.key).flatMap(g => g.pages)
    .filter(page => page.label.toLocaleLowerCase().includes(search))

  return (
    <div className={styles.destinations}>
      {!failed && !search && !section && <>
        <h3>{copy.environment}</h3>
        <div className={styles.choices}>
          {Object.keys(scenes).map(id => {
            const Icon = icons[id]
            return (
              <button key={id} type="button" aria-pressed={scene === id} onClick={() => select(id)}>
                <Icon size={20} />{copy[id]}
              </button>
            )
          })}
        </div>
        <h3>{copy.shortcuts}</h3>
        <div className={styles.choices}>
          {["catSpeak", "desk", "cards"].map(id => {
            const Icon = icons[id]
            return <button key={id} type="button" onClick={() => select(id)}><Icon size={18}/>{copy[id]}</button>
          })}
        </div>
      </>}
      <input type="search" aria-label={copy.find} placeholder={copy.find}
        value={query} onChange={e => setQuery(e.target.value)}/>
      <div className={styles.filters}>
        <button type="button" aria-pressed={!section} onClick={() => setSection(null)}>{copy.all}</button>
        {groups.map(g => (
          <button type="button" key={g.key} aria-pressed={section === g.key}
            onClick={() => setSection(g.key)}>{g.label}</button>
        ))}
      </div>
      <div className={styles.pages}>
        {pages.map(page => (
          <button key={page.path} type="button" onClick={() => openPage(page.path)}>
            <page.icon size={17}/> {page.label}
          </button>
        ))}
        {!pages.length && <p role="status">{copy.empty}</p>}
      </div>
    </div>
  )
}
