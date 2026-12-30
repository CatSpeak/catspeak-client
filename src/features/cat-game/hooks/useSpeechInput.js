import { useCallback, useEffect, useRef, useState } from "react"
import useShortRecorder from "@/features/ai-tutor/hooks/useShortRecorder"
import { useTranscribeSpeechMutation } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"
import { useSpeechRecognition } from "./useSpeech"

/** Server nhận tối đa 2 MB: 15 giây opus chỉ vài chục KB, đủ cho một câu trả lời. */
const MAX_MS = 15000

/** Đuôi file theo định dạng ghi được; server chỉ nhận m4a, wav, webm (Safari ghi audio/mp4, tức m4a). */
const fileName = (type = "") =>
  type.includes("mp4") ? "speech.m4a" : type.includes("wav") ? "speech.wav" : "speech.webm"

const canRecord = () =>
  typeof navigator !== "undefined" &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  typeof MediaRecorder !== "undefined"

/**
 * Nhận câu nói, cùng dạng với useSpeechRecognition ({ supported, listening, interim, start, stop }). Trình duyệt có
 * nhận giọng nói (Chrome, Edge) thì dùng của trình duyệt. Không có (Firefox, Safari) mà đang ở chế độ API thì ghi âm
 * rồi gửi lên server chép thành chữ (POST /v1/speaking/transcribe, mobile cũng dùng); `interim` là "…" trong lúc chờ.
 * `failed` là lần chép gần nhất không ra chữ (server trả 503 khi không nhận diện được): nơi dùng báo lỗi và mở ô gõ.
 */
const useSpeechInput = (lang, onFinal) => {
  const browser = useSpeechRecognition(lang, onFinal)
  const server = isServerMode(useCatGameState())
  const [transcribe] = useTranscribeSpeechMutation()
  const [waiting, setWaiting] = useState(false)
  const [failed, setFailed] = useState(false)
  const onFinalRef = useRef(onFinal)
  useEffect(() => {
    onFinalRef.current = onFinal
  }, [onFinal])

  const onDone = useCallback(
    async (blob) => {
      setWaiting(true)
      try {
        const res = await transcribe({ file: blob, name: fileName(blob.type), lang }).unwrap()
        const text = res.text?.trim()
        setFailed(!text)
        if (text) onFinalRef.current?.(text)
      } catch {
        setFailed(true)
      } finally {
        setWaiting(false)
      }
    },
    [transcribe, lang],
  )
  const recorder = useShortRecorder({ maxMs: MAX_MS, onDone })

  if (browser.supported || !server) return browser
  return {
    supported: canRecord(),
    listening: recorder.isRecording,
    interim: waiting ? "…" : "",
    failed,
    start: waiting
      ? () => {}
      : () => {
          setFailed(false)
          recorder.start()
        },
    stop: recorder.stop,
  }
}

export default useSpeechInput
