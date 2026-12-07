import React, { useEffect, useCallback, useSyncExternalStore } from "react"
import { useSelector, useDispatch } from "react-redux"
import {
  selectIsServerDown,
  setServerUp,
} from "@/store/slices/serverStatusSlice"
import { useLanguage } from "@/shared/context/LanguageContext"
import { ServerCrash } from "lucide-react"
import toast from "react-hot-toast"
import { checkIsServerHealthy } from "@/shared/utils/healthCheck"
import { flushPendingAutoCrashReport } from "@/shared/utils/telemetry/autoCrashSync"
import {
  isOfflineCapableRoute,
  subscribeOfflineCapableRoute,
} from "@/shared/utils/offlineCapableRoute"
import { isBrowserOffline } from "@/shared/utils/networkStatus"

const offlineSnapshot = () =>
  isOfflineCapableRoute() &&
  typeof navigator !== "undefined" &&
  navigator.onLine === false

const POLLING_INTERVAL_MS = 5000 // 5 seconds

/**
 * Full-page overlay that blocks the app when the API server is unreachable.
 * Polls the /api/health endpoint every 5 seconds and reloads on recovery.
 * Respects active video calls by not blocking the screen and avoiding forced reloads.
 */
const ServerDownScreen = () => {
  const dispatch = useDispatch()
  const isServerDown = useSelector(selectIsServerDown)
  const isInCall = useSelector((state) => state.videoCall?.isInCall)
  const { t } = useLanguage()
  // Màn tự xử lý offline (Sổ tay từ vựng) + trình duyệt đang offline: không phủ màn.
  const offlineHandled = useSyncExternalStore(
    subscribeOfflineCapableRoute,
    offlineSnapshot,
    () => false,
  )

  const checkHealth = useCallback(async () => {
    // When polling in the background while the screen is shown,
    // we don't need retries because setInterval handles it.
    // We pass 0 retries here so it checks quickly.
    const isHealthy = await checkIsServerHealthy(0)
    if (isHealthy) {
      dispatch(setServerUp())
      flushPendingAutoCrashReport()
      toast.success(
        t?.auth?.serverConnectionRestored || "Server connection restored!",
        { duration: 4000 },
      )
    }
  }, [dispatch, t])

  // Start polling when server is down
  useEffect(() => {
    if (!isServerDown || isInCall) return

    // Immediately trigger a health check, then start polling
    const interval = setInterval(checkHealth, POLLING_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [isServerDown, checkHealth])

  // Do not block the UI if the user is actively in a video call,
  // since LiveKit runs on a separate server and the call can continue.
  // Trình duyệt đang offline = mạng của người học, không phải máy chủ sập.
  if (!isServerDown || isInCall || offlineHandled || isBrowserOffline())
    return null

  const strings = t?.errors?.serverDown ?? {}

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-white/95 dark:bg-[#0F0F0F]/95 backdrop-blur-md animate-fadeIn">
      <div className="flex flex-col items-center justify-center gap-4 py-12 px-4 text-center max-w-md">
        {/* Icon */}
        <ServerCrash className="w-12 h-12 text-[#990011] dark:text-[#f87171]" />

        {/* Title & Message */}
        <div className="flex flex-col items-center gap-1 text-center max-w-md">
          <h1 className="text-base font-bold text-gray-900 dark:text-white">
            {strings.title || "System Update"}
          </h1>
          <p className="text-sm font-normal text-[#606060] dark:text-[#AAAAAA]">
            {strings.message ||
              "The system is currently being updated to a new version. Please wait a moment..."}
          </p>
        </div>
      </div>
    </div>
  )
}

export default ServerDownScreen
