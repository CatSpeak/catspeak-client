import { useCallback, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { Cat, MessageCircle, Mic, MicOff, PhoneOff, Users, Video, VideoOff } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { CampusStage } from "./stageContext"
import { lobbyCopy } from "./copy"
import { guests } from "./sample"

import styles from "./lobby.module.css"

function LocalChat({ copy, messages, onSend }) {
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const text = form.elements.message.value.trim()
    if (!text) return
    onSend([...messages, text])
    form.reset()
  }
  return (
    <>
      <p className="mb-4 text-sm">{copy.private}</p>
      <div role="log">
        {messages.map((text, i) => (
          <p className="mb-2 break-words rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800" key={i}>{text}</p>
        ))}
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input name="message" maxLength={500} data-autofocus="" placeholder={copy.message} aria-label={copy.message}
          className="min-w-0 flex-1 rounded-xl border border-neutral-400 bg-transparent p-3" />
        <button className={styles.action}>{copy.send}</button>
      </form>
    </>
  )
}

export default function LobbyPreview() {
  const { lang } = useParams()
  const navigate = useNavigate()
  const { language } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const [panel, setPanel] = useState(null)
  const [messages, setMessages] = useState([])
  const [mic, setMic] = useState(false)
  const [camera, setCamera] = useState(false)
  const community = `/${lang}/community`

  const exit = useCallback(() => navigate(community), [community, navigate])

  return (
    <main className={styles.lobby}>
      <button className={styles.people} onClick={() => setPanel("people")} aria-label={copy.people}>
        <Users size={18} /> {guests.length + 1}
      </button>
      <CampusStage externalOpen={!!panel} onExit={exit} />
      <footer className={styles.footer}>
        <div className={styles.dock}>
          <button aria-pressed={mic} onClick={() => setMic(!mic)}>
            {mic ? <Mic/> : <MicOff/>}{copy.mic}
          </button>
          <button aria-pressed={camera} onClick={() => setCamera(!camera)}>
            {camera ? <Video/> : <VideoOff/>}{copy.camera}
          </button>
          <button onClick={() => setPanel("chat")}><MessageCircle/>{copy.chat}</button>
          <Link to={community}><PhoneOff/>{copy.leave}</Link>
        </div>
        <p className="px-3 text-center text-xs">{copy.demo}</p>
      </footer>
      <Modal open={!!panel} onClose={() => setPanel(null)} title={copy[panel]}
        className="w-full max-w-lg !max-h-[85dvh] text-neutral-900 dark:text-white" fullScreenOnMobile={false}>
        {panel === "chat" && <LocalChat copy={copy} messages={messages} onSend={setMessages}/>}
        {panel === "people" && (
          <ul>
            <li className="mb-3 text-sm">{copy.demo}</li>
            {[{ name: copy.you, color: "#fff4df" }, ...guests].map(guest => (
              <li key={guest.name} className="flex items-center gap-3 py-2">
                <Cat fill={guest.color} color="#513740" size={32} /> {guest.name}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </main>
  )
}
