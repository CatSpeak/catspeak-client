import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import lobbyStyles from "../lobby.module.css"
import { MessageCircle, Send, X } from "lucide-react"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { AnimatePresence, motion as Motion, useReducedMotion } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import { maxLength } from "./chat"

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd27d]"
const anchorClasses = `absolute left-[max(16px,env(safe-area-inset-left))]
  [--base:calc(16px_+_max(var(--controls,0px),env(safe-area-inset-bottom)))]`
const overlayClasses = `${anchorClasses} [text-shadow:0_1px_2px_#000,0_2px_5px_#000,0_0_4px_#000]
  [@media(pointer:coarse)]:[--base:max(calc(124px_+_env(safe-area-inset-bottom)),calc(var(--controls,0px)_+_16px))]`
const feedClasses = `${overlayClasses} pointer-events-none select-none justify-end overflow-hidden
  bottom-[calc(var(--base)_+_52px)] max-h-[38dvh] w-[min(440px,48vw)] text-white
  [@media(pointer:coarse)]:text-[14px] [@media(pointer:coarse)]:max-h-[min(36dvh,100dvh_-_200px)]`
const drawerClasses = `${anchorClasses} group [--inset:max(var(--base),calc(var(--keyboard,0px)_+_6px))]
  bottom-[var(--inset)] data-[compact]:[--base:4px] w-[min(380px,100%_-_32px_-_env(safe-area-inset-left))]
  h-[min(480px,100%_-_var(--inset)_-_10px_-_env(safe-area-inset-top))]`
const logClasses = `flex-1 overflow-y-auto overscroll-contain px-4 [&>div:first-child]:mt-auto
  [scrollbar-width:thin] [scrollbar-color:#afb5d355_transparent]`
function useChatAnchor(open, hidden, drawer, feed) {
  const launcher = useRef(null)
  useLayoutEffect(() => {
    if (hidden) return
    const anchor = open ? drawer.current : launcher.current
    const bar = document.querySelector(`.${lobbyStyles.callBar}`)
    function position() {
      // A mounted call bar may be underneath the fullscreen world.
      const rect = bar?.getBoundingClientRect()
      const visible =
        rect?.height &&
        bar.contains(
          document.elementFromPoint(window.innerWidth / 2, rect.bottom - 1),
        )
      const offset =
        (visible ? Math.max(0, window.innerHeight - rect.top) : 0) + "px"
      anchor.style.setProperty("--controls", offset)
      if (!open) feed.current?.style.setProperty("--controls", offset)
    }
    position()
    const observer = new ResizeObserver(position)
    if (bar) observer.observe(bar)
    observer.observe(anchor)
    window.addEventListener("resize", position)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", position)
    }
  }, [drawer, hidden, feed, open])
  return launcher
}

function ChatLine({ message, sender, preview, reduceMotion }) {
  // Reopening the drawer or travelling must not restart an old preview.
  const [remaining, setRemaining] = useState(
    () => 10000 - (performance.now() - message.receivedAt),
  )
  useEffect(() => {
    if (!preview || remaining <= 0) return
    const timer = setTimeout(() => setRemaining(0), remaining)
    return () => clearTimeout(timer)
  }, [preview, remaining])
  if (preview && remaining <= 0) return null
  return (
    <Motion.div
      className="flex-none"
      animate={preview && !reduceMotion ? { opacity: 0 } : undefined}
      transition={{ duration: 1, delay: Math.max(0, remaining / 1000 - 1), ease: "easeIn" }}
    >
      <Motion.p
        initial={!reduceMotion && remaining > 9600 ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={M3_MOTION.standard.effects.fast}
        className={`py-[3px] [overflow-wrap:anywhere] ${preview ? "line-clamp-2 [@media(pointer:coarse)]:line-clamp-1" : ""}`}
      >
        <strong
          className={`mr-1 ${message.mine ? "text-[#ffd27d]" : "text-[#a6e7ff]"}`}
        >
          <bdi>{sender}</bdi>
        </strong>{" "}
        <bdi>{message.text}</bdi>
      </Motion.p>
    </Motion.div>
  )
}

export default function NearbyChat({
  chat,
  copy,
  open,
  hidden,
  shortcut,
  children,
  onOpen,
  onClose,
}) {
  const { messages, unread } = useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  useLayoutEffect(() => {
    if (!open || hidden) return
    chat.setReading(true)
    return () => chat.setReading(false)
  }, [chat, open, hidden])
  const [draft, setDraft] = useState("")
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const input = useRef(null)
  const log = useRef(null)
  const feed = useRef(null)
  const drawer = useRef(null)
  const reduceMotion = useReducedMotion()
  const launcher = useChatAnchor(open, hidden, drawer, feed)
  const follow = useRef(true)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!open || !viewport) return
    function fitKeyboard() {
      if (!drawer.current) return
      const inset = window.innerHeight - viewport.height - viewport.offsetTop
      drawer.current.style.setProperty("--keyboard", Math.max(0, inset) + "px")
      drawer.current.toggleAttribute("data-compact", viewport.height < 240)
      if (follow.current) log.current.scrollTop = log.current.scrollHeight
    }
    fitKeyboard()
    viewport.addEventListener("resize", fitKeyboard)
    return () => viewport.removeEventListener("resize", fitKeyboard)
  }, [open])

  useEffect(() => {
    if (!open) follow.current = true
    else if (follow.current) log.current.scrollTop = log.current.scrollHeight
  }, [open, messages])

  async function submit(event) {
    event.preventDefault()
    input.current.focus()
    if (sending || !draft.trim()) return
    setSending(true)
    const problem = await chat.send(draft)
    setSending(false)
    setError(problem)
    if (!problem) setDraft("")
  }

  if (hidden) return null
  const history = (
    <div
      ref={open ? log : feed}
      role="log"
      aria-label={copy.title}
      className={`flex flex-col text-left text-base leading-[1.4] [font-family:system-ui] font-[550] ${open ? logClasses : feedClasses}`}
      onScroll={({ currentTarget: el }) => {
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
      }}
    >
      {(open ? messages : messages.slice(-5)).map((message) => {
        const sender = message.mine ? copy.you : message.name
        return (
          <ChatLine
            key={message.id}
            message={message}
            sender={sender}
            preview={!open}
            reduceMotion={reduceMotion}
          />
        )
      })}
    </div>
  )
  const Presence = reduceMotion ? Fragment : AnimatePresence
  return (
    <Presence>
      {!open ? (
        <div key="feed" className="contents">
          <div ref={launcher} className={`${overlayClasses} bottom-[var(--base)] flex gap-2`}>
            <button
              type="button"
              onClick={onOpen}
              aria-label={unread ? `${copy.title} (${unread} ${copy.unread})` : copy.title}
              className={`${focusRing} relative flex min-h-11 min-w-11 touch-manipulation items-center justify-center gap-2
              rounded-full border border-white/25 bg-[#10152bc9] px-4 font-semibold text-white hover:text-[#ffd27d]
              max-[500px]:size-11 max-[500px]:p-0 [@media(pointer:coarse)]:size-11 [@media(pointer:coarse)]:p-0`}
              aria-haspopup="dialog"
              aria-keyshortcuts={shortcut}
            >
              {unread > 0 && (
                <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-700 px-1 text-xs font-bold text-white ring-2 ring-[#10152b] [text-shadow:none]">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
              <MessageCircle
                size={20}
                aria-hidden="true"
                className="drop-shadow-[0_1px_2px_#000]"
              />
              <kbd
                aria-hidden="true"
                className="[font-family:system-ui] text-sm font-bold text-[#ffd27d] max-[500px]:hidden [@media(pointer:coarse)]:hidden"
              >
                {shortcut}
              </kbd>
            </button>
            {children}
          </div>
          {history}
        </div>
      ) : (
        <Motion.section
          key="drawer"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={M3_MOTION.standard.effects.fast}
          ref={drawer}
          role="dialog"
          aria-label={copy.title}
          onKeyDown={(event) => event.stopPropagation()}
          className={`${drawerClasses} flex flex-col text-base text-white rounded-[20px] border border-white/20
            bg-[linear-gradient(150deg,#151d38df,#18152be8)] shadow-[0_8px_32px_#06071c55]`}
        >
          <header className="flex h-16 flex-none items-center gap-1 pl-4 pr-1 group-data-[compact]:h-12 [@media(pointer:coarse)_and_(max-height:360px)]:h-12">
            <h2 className="flex-1 text-xl font-[650]">{copy.title}</h2>
            <IconButton
              variant="darkGhost"
              className={focusRing}
              aria-label={copy.close}
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </IconButton>
          </header>
          {history}
          {error && (
            <p role="status" className="px-4 text-sm text-[#ffdfa1]">
              {copy[error]}
            </p>
          )}
          <form onSubmit={submit} className="flex-none p-4 group-data-[compact]:py-1">
            <div className="flex h-14 items-center gap-1 rounded-full border border-[#8889a2] bg-[#101122] pr-1 focus-within:border-[#ffd27d]">
              <input
                autoFocus
                ref={input}
                value={draft}
                readOnly={sending}
                maxLength={maxLength}
                className="h-full min-w-0 flex-1 rounded-full bg-transparent pl-4 text-base outline-none placeholder:text-[#bcbdd4]"
                aria-label={copy.input}
                placeholder={copy.input}
                autoComplete="off"
                enterKeyHint="send"
                onChange={(event) => {
                  setError(null)
                  setDraft(event.target.value)
                }}
              />
              <IconButton
                type="submit"
                variant="primary"
                className={focusRing}
                disabled={sending || !draft.trim()}
                aria-label={copy.send}
              >
                <Send aria-hidden="true" />
              </IconButton>
            </div>
          </form>
        </Motion.section>
      )}
    </Presence>
  )
}
