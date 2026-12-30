import { useCallback, useContext, useEffect, useRef, useState } from "react"
import { SPEECH_LANG } from "../constants/learnModes"
import { CatGameStateContext } from "../context/CatGameContext"

const synth = () => (typeof window !== "undefined" ? window.speechSynthesis : null)

/** Giọng của trình duyệt cho một ngôn ngữ học, giọng tốt (Natural, Neural, Google…) lên trước (tvWsList, wsVoice). */
export const voicesFor = (lang) => {
  const s = synth()
  if (!s?.getVoices) return []
  const code = (SPEECH_LANG[lang] || lang).toLowerCase()
  const base = code.split("-")[0]
  const score = (v) =>
    (/natural|neural|online/i.test(v.name) ? 8 : 0) +
    (/google/i.test(v.name) ? 5 : 0) +
    (/premium|enhanced|siri/i.test(v.name) ? 4 : 0) +
    (String(v.lang).toLowerCase().replace("_", "-") === code ? 2 : 0) +
    (/compact|eloquence|espeak/i.test(v.name) ? -6 : 0)
  return s
    .getVoices()
    .filter((v) => String(v.lang).toLowerCase().replace("_", "-").startsWith(base))
    .sort((a, b) => score(b) - score(a))
}

/** Tạo câu đọc theo cài đặt giọng (state.voice[lang]): tốc độ, và giọng đã chọn nếu máy còn giọng đó. */
const utterance = (text, lang, { rate, name } = {}) => {
  const u = new SpeechSynthesisUtterance(String(text))
  u.lang = SPEECH_LANG[lang] || lang
  u.rate = Math.min(1.5, Math.max(0.6, rate || 0.9))
  const voices = voicesFor(lang)
  const voice = (name && voices.find((v) => v.name === name)) || voices[0]
  if (voice) u.voice = voice
  return u
}

/** Cài đặt giọng đọc của ngôn ngữ học, đọc thẳng từ state game (ngoài game thì dùng mặc định). */
export const useVoicePrefs = (lang) => useContext(CatGameStateContext)?.voice?.[lang]

/**
 * Đọc to bằng giọng của trình duyệt (prototype `speak`). Không có giọng thì nút nghe vẫn hiện
 * nhưng không phát gì, giống chế độ ngoại tuyến của prototype.
 */
export const useSpeak = (lang) => {
  const prefs = useVoicePrefs(lang)
  useEffect(() => () => synth()?.cancel(), [])
  return useCallback(
    (text, options = {}) => {
      const s = synth()
      if (!s || !text) return
      s.cancel()
      s.speak(utterance(text, lang, { ...prefs, ...options }))
    },
    [lang, prefs],
  )
}

/**
 * Đọc một câu, xong thì resolve. Có hạn chờ theo độ dài câu vì vài trình duyệt không bắn `onend`.
 * Không có giọng đọc thì chờ đúng khoảng thời gian đó, để kịch bản đề nghe vẫn chạy đúng nhịp.
 */
export const speakOne = (text, lang, prefs = {}) =>
  new Promise((resolve) => {
    const limit = Math.max(1200, String(text).length * (lang === "en" ? 85 : 230)) + 1200
    let done = false
    const finish = () => {
      if (!done) {
        done = true
        resolve()
      }
    }
    const s = synth()
    setTimeout(finish, s ? limit : limit - 1200)
    if (!s) return
    const u = utterance(text, lang, prefs)
    u.onend = finish
    u.onerror = finish
    s.speak(u)
  })

export const stopSpeaking = () => synth()?.cancel()

const Recognition = () =>
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null

/**
 * Nhận giọng nói của trình duyệt (Chrome, Edge). Trình duyệt không hỗ trợ thì `supported = false`,
 * UI cho gõ thay. `onFinal` nhận câu đã nhận xong.
 */
export const useSpeechRecognition = (lang, onFinal) => {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState("")
  const recRef = useRef(null)
  const onFinalRef = useRef(onFinal)
  useEffect(() => {
    onFinalRef.current = onFinal
  }, [onFinal])

  useEffect(() => () => recRef.current?.abort(), [])

  const start = useCallback(() => {
    const R = Recognition()
    if (!R || recRef.current) return
    const rec = new R()
    rec.lang = SPEECH_LANG[lang] || lang
    rec.interimResults = true
    rec.continuous = false
    rec.onresult = (e) => {
      let text = ""
      let final = ""
      for (const r of e.results) r.isFinal ? (final += r[0].transcript) : (text += r[0].transcript)
      setInterim(text)
      if (final) onFinalRef.current?.(final.trim())
    }
    rec.onend = () => {
      recRef.current = null
      setListening(false)
      setInterim("")
    }
    rec.onerror = rec.onend
    recRef.current = rec
    setListening(true)
    rec.start()
  }, [lang])

  const stop = useCallback(() => recRef.current?.stop(), [])

  return { supported: Boolean(Recognition()), listening, interim, start, stop }
}

/** Danh sách giọng của trình duyệt cho một ngôn ngữ; cập nhật khi trình duyệt tải xong giọng (`voiceschanged`). */
export const useVoiceList = (lang) => {
  const [voices, setVoices] = useState(() => voicesFor(lang))
  useEffect(() => {
    const s = synth()
    const update = () => setVoices(voicesFor(lang))
    update()
    s?.addEventListener?.("voiceschanged", update)
    return () => s?.removeEventListener?.("voiceschanged", update)
  }, [lang])
  return voices
}
