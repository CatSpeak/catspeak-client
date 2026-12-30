import { useEffect, useRef } from "react"
import { toast } from "react-hot-toast"

const FALLBACK_AUTO_PAUSED_MESSAGE =
  "Đã tự động tạm tắt camera trong không gian 3D để tiết kiệm băng thông. Bạn có thể bật lại bất cứ lúc nào."

/**
 * Automatically pauses the local camera when entering the 3D Lounge to save
 * uplink/downlink bandwidth, and restores it on exit unless the user manually
 * took over camera state inside the lounge.
 */
export const useLoungeCameraPause = ({
  loungeVisible = false,
  localParticipant = null,
  isCameraEnabled = false,
  t,
} = {}) => {
  const prevLoungeVisibleRef = useRef(false)
  const pausedByLoungeRef = useRef(false)
  const sawCameraOffAfterPauseRef = useRef(false)
  const pauseCycleRef = useRef(0)
  const tRef = useRef(t)

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(() => {
    const isVisible = Boolean(loungeVisible)
    const wasVisible = prevLoungeVisibleRef.current
    prevLoungeVisibleRef.current = isVisible

    if (!wasVisible && isVisible) {
      if (
        isCameraEnabled &&
        localParticipant &&
        typeof localParticipant.setCameraEnabled === "function"
      ) {
        const cycle = ++pauseCycleRef.current
        pausedByLoungeRef.current = true
        sawCameraOffAfterPauseRef.current = false

        const resetOnError = () => {
          if (pauseCycleRef.current === cycle) {
            pausedByLoungeRef.current = false
            sawCameraOffAfterPauseRef.current = false
          }
        }

        try {
          Promise.resolve(localParticipant.setCameraEnabled(false)).catch(
            resetOnError,
          )
        } catch {
          resetOnError()
        }

        toast.info(
          tRef.current?.rooms?.videoCall?.lounge?.cameraAutoPaused ||
            FALLBACK_AUTO_PAUSED_MESSAGE,
          { id: "lounge-camera-auto-paused" },
        )
      }
      return
    }

    if (wasVisible && isVisible && pausedByLoungeRef.current) {
      if (!isCameraEnabled) {
        sawCameraOffAfterPauseRef.current = true
      } else if (sawCameraOffAfterPauseRef.current) {
        // User manually turned camera back ON inside the 3D Lounge after
        // auto-pause settled; release ownership so we never fight the user.
        pausedByLoungeRef.current = false
        sawCameraOffAfterPauseRef.current = false
      }
      return
    }

    if (wasVisible && !isVisible && pausedByLoungeRef.current) {
      pausedByLoungeRef.current = false
      sawCameraOffAfterPauseRef.current = false
      if (
        localParticipant &&
        typeof localParticipant.setCameraEnabled === "function"
      ) {
        try {
          Promise.resolve(localParticipant.setCameraEnabled(true)).catch(
            () => {},
          )
        } catch {
          /* ignore camera restore failure */
        }
      }
    }
  }, [loungeVisible, localParticipant, isCameraEnabled])
}

export default useLoungeCameraPause
