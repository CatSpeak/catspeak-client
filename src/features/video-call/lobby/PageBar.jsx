import { ArrowLeft, Mic, MicOff, Video, VideoOff } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall } from "../context/videoCallContext"
import { lobbyCopy } from "./copy"
import styles from "./lobby.module.css"

export default function PageBar({ inCall, onReturn }) {
  const { language } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const call = useGlobalVideoCall()
  const AudioIcon = call.micOn ? Mic : MicOff
  const CameraIcon = call.cameraOn ? Video : VideoOff
  return (
    <div className={styles.pageBar}>
      <button type="button" onClick={onReturn}><ArrowLeft size={18}/> {copy.return3d}</button>
      {inCall && <>
        <button type="button" aria-label={copy.mic} aria-pressed={call.micOn}
          disabled={call.isVoiceRestricted || call.isTogglingMic} onClick={call.handleToggleMic}>
          <AudioIcon size={18}/>
        </button>
        <button type="button" aria-label={copy.camera} aria-pressed={call.cameraOn}
          disabled={call.isTogglingCam} onClick={call.handleToggleCam}>
          <CameraIcon size={18}/>
        </button>
      </>}
    </div>
  )
}
