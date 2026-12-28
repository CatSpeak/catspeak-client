import { useCallback, useEffect, useRef, useState } from "react"
import { speakOne, stopSpeaking, useVoicePrefs } from "./useSpeech"

const wait = (ms, alive) =>
  new Promise((resolve) => {
    const end = Date.now() + ms
    const tick = () => (!alive() || Date.now() >= end ? resolve() : setTimeout(tick, 100))
    tick()
  })

/**
 * Phát kịch bản đề nghe bằng giọng của trình duyệt (xAudioRun). `play(steps)` resolve `true` khi đọc hết,
 * `false` nếu bị dừng giữa chừng (sang phần khác, thoát phòng thi). `qid` là câu đang được đọc.
 * Mỗi bước: `{ text, qid, pause (ms), lang? }`.
 */
const useExamAudio = (lang) => {
  const token = useRef(0)
  const prefs = useVoicePrefs(lang)
  const [playing, setPlaying] = useState(false)
  const [qid, setQid] = useState(null)

  const stop = useCallback(() => {
    token.current += 1
    stopSpeaking()
    setPlaying(false)
    setQid(null)
  }, [])

  useEffect(() => stop, [stop])

  const play = useCallback(
    async (steps) => {
      stop()
      const mine = token.current
      const alive = () => token.current === mine
      setPlaying(true)
      for (const step of steps) {
        if (!alive()) return false
        setQid(step.qid)
        // Dòng không dùng ngôn ngữ của đề (`lang` của dòng) đọc bằng giọng mặc định của ngôn ngữ đó.
        await speakOne(step.text, step.lang || lang, step.lang && step.lang !== lang ? {} : prefs)
        if (step.pause) await wait(step.pause, alive)
      }
      if (!alive()) return false
      setPlaying(false)
      setQid(null)
      return true
    },
    [lang, prefs, stop],
  )

  return { playing, qid, play, stop }
}

export default useExamAudio
