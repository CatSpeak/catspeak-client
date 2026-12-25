import { useNavigate, useParams } from "react-router-dom"
import { useCallback, useEffect, useState } from "react"
import { Room, RoomEvent } from "livekit-client"
import { CampusStage } from "./stageContext"
import { createVisit } from "./visit"
import styles from "./lobby.module.css"

export default function LocalLobby() {
  const navigate = useNavigate()
  const { lang } = useParams()
  const onExit = useCallback(() => navigate("/" + lang + "/community"), [lang, navigate])
  const [visit, setVisit] = useState(null)
  const [message, setMessage] = useState("Connecting to local LiveKit…")
  useEffect(() => {
    const room = new Room()
    const abort = new AbortController()
    const roster = () => setMessage(room.localParticipant.name + " · " +
      (room.remoteParticipants.size + 1) + " connected · Movement only")
    const failed = () => {
      if (!abort.signal.aborted) {
        setVisit(null)
        setMessage("Local LiveKit unavailable. Check the dev:lobby terminal and reload.")
      }
    }
    async function join() {
      const response = await fetch("/__lobby_test", { method: "POST", signal: abort.signal })
      if (!response.ok) throw new Error("Local room unavailable")
      const { token, x: spawn } = await response.json()
      const saved = Number(sessionStorage.getItem("localLobbySpawn"))
      const x = Math.abs(saved) === .85 ? saved : spawn
      sessionStorage.setItem("localLobbySpawn", String(x))
      if (abort.signal.aborted) return
      await room.connect("ws://127.0.0.1:17880", token)
      if (abort.signal.aborted) return room.disconnect()
      room.on(RoomEvent.ParticipantConnected, roster)
      room.on(RoomEvent.ParticipantDisconnected, roster)
      room.on(RoomEvent.Disconnected, failed)
      room.on(RoomEvent.Reconnected, roster)
      roster()
      const next = createVisit(room)
      next.poses.lobby = { x, z: 4.65, yaw: x < 0 ? -Math.PI / 2 : Math.PI / 2, pitch: -.12 }
      setVisit(next)
    }
    const start = setTimeout(() => join().catch(failed), 0)
    return () => {
      clearTimeout(start)
      abort.abort()
      room.removeAllListeners()
      void room.disconnect()
    }
  }, [])
  return (
    <main className={styles.lobby}>
      {visit && <CampusStage visit={visit} onExit={onExit} />}
      <footer className={styles.footer}><p role="status" className="px-3 text-white">{message}</p></footer>
    </main>
  )
}
