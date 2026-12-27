import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { useSelector } from "react-redux"
import { Apple, Download, Loader2, Monitor, ShieldAlert } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useCreateDesktopLaunchCodeMutation,
  useGetDesktopLatestReleaseQuery,
  useGetDesktopRoomAccessQuery,
} from "@/store/api/authApi"
import { selectIsAuthenticated } from "@/store/slices/authSlice"
import { MainLogo, MainLogoDark } from "@/shared/assets/icons/logo"
import VideoCallLoading from "./VideoCallLoading"
import { buildHandoffDeepLink, HANDOFF_PURPOSES } from "../utils/desktopHandoff"
import {
  detectDesktopPlatform,
  getDesktopReleaseState,
  getJoinPreference,
  isAiOrLearningPathRoom,
  isCatspeakDesktop,
  isDesktopWorkspaceWindow,
  isMobileDevice,
  isSafeHttpsUrl,
  setJoinPreference,
  shouldShowDesktopLauncher,
} from "../utils/desktopBridge"

const DOWNLOAD_KEYS = ["win-x64", "mac-arm64", "mac-x64"]

// Once the browser is chosen for a room in this tab session, never re-open the
// gate for it (RC-02) even if the user navigates back and forth.
const WEB_SESSION_ROOM_KEY = "catspeak:desktop:webSessionRoom"

const readWebSessionRoom = () => {
  try {
    return window.sessionStorage.getItem(WEB_SESSION_ROOM_KEY)
  } catch {
    return null
  }
}

const ACCESS_ESCAPE_TIMEOUT_MS = 5000

const LABEL_BY_PLATFORM = {
  "win-x64": "downloadWindows",
  "mac-arm64": "downloadMacArm",
  "mac-x64": "downloadMacIntel",
}

const formatSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return null
  const mb = bytes / (1024 * 1024)
  return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`
}

const Spinner = ({ label }) => (
  <VideoCallLoading message={label} immediate />
)

/**
 * Web launcher and desktop room-access gate for `/:lang/meet/:id`.
 *
 * Web: renders the room directly for mobile browsers, AI / learning-path
 * rooms, `?web=1` links, returning callers and users who remembered the web.
 * Otherwise it offers the environment-correct desktop installer once the API
 * confirms the room owner is on the Desktop allowlist.
 *
 * Catspeak Desktop: every room is rechecked against the API. A room outside
 * the allowlist never reaches <VideoCallRoom />; the user gets a compact
 * multilingual notice with an "open on web" escape hatch.
 */
const RoomLauncherGate = ({ children }) => {
  const { lang, id: roomId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const isSignedIn = useSelector(selectIsAuthenticated)
  const { isInCall, callInfo } = useSelector((state) => state.videoCall)
  const isDesktop = isCatspeakDesktop()
  const isWorkspaceWindow = isDesktopWorkspaceWindow()
  const fromDesktopRoomHandoff = Boolean(location.state?.fromDesktopRoomHandoff)

  const [preference] = useState(() => getJoinPreference())
  const [rememberChoice, setRememberChoice] = useState(false)
  const [forceBrowser, setForceBrowser] = useState(false)
  const [webSessionRoom, setWebSessionRoom] = useState(readWebSessionRoom)
  const [showAccessEscape, setShowAccessEscape] = useState(false)
  const [isOpeningDesktop, setIsOpeningDesktop] = useState(false)
  const [openError, setOpenError] = useState(null)
  const [classroomGuard, setClassroomGuard] = useState(() => ({
    checkedRoomId: null,
    status: "allow",
  }))
  const autoAttemptedRef = useRef(false)
  const openingRef = useRef(false)
  const [createLaunchCode] = useCreateDesktopLaunchCodeMutation()

  // A room joined on web in this session must never re-open the launcher/gate.
  // Never applies inside Catspeak Desktop, which stays allowlist-only.
  const webChosenThisSession =
    !isDesktop &&
    webSessionRoom != null &&
    String(webSessionRoom) === String(roomId)

  const isReturningToCall = Boolean(
    isInCall &&
      callInfo?.roomId &&
      String(callInfo.roomId) === String(roomId),
  )
  const callEnded = Boolean(location.state?.callEnded)
  const isAiRoom = isAiOrLearningPathRoom(
    roomId,
    location.search,
    location.state,
  )

  const searchParams = new URLSearchParams(
    String(location.search || "").startsWith("?")
      ? String(location.search).slice(1)
      : String(location.search || ""),
  )
  const webFlag = searchParams.get("web")
  const webFlagged = webFlag === "1" || webFlag === "true"

  const shouldCheckClassroomWindow = Boolean(
    isWorkspaceWindow &&
      roomId &&
      !isReturningToCall &&
      !callEnded &&
      !isAiRoom &&
      typeof window !== "undefined" &&
      typeof window.catspeakDesktop?.windows?.getState === "function",
  )

  useEffect(() => {
    if (!shouldCheckClassroomWindow) return undefined
    let cancelled = false
    const safeRoomId = String(roomId)

    const verifyClassroomWindow = async () => {
      const windowsBridge = window.catspeakDesktop?.windows
      if (typeof windowsBridge?.getState !== "function") {
        if (!cancelled) {
          setClassroomGuard({ checkedRoomId: safeRoomId, status: "allow" })
        }
        return
      }
      try {
        const state = await windowsBridge.getState()
        if (cancelled) return

        const liveClassroomRoomId = String(
          state?.activeCallRoomId || state?.classroomRoomId || "",
        )
        const hasLiveClassroom =
          Boolean(state?.hasClassroom) &&
          (state?.activeCallWindowRole === "classroom" ||
            Boolean(state?.classroomRoomId)) &&
          Boolean(liveClassroomRoomId)

        if (hasLiveClassroom && liveClassroomRoomId === safeRoomId) {
          if (typeof windowsBridge.focusClassroom === "function") {
            void Promise.resolve(windowsBridge.focusClassroom()).catch(() => {})
          }
          setClassroomGuard({
            checkedRoomId: safeRoomId,
            status: "sameRoomActive",
          })
          return
        }

        if (
          hasLiveClassroom &&
          liveClassroomRoomId !== safeRoomId &&
          typeof windowsBridge.openClassroom === "function"
        ) {
          void Promise.resolve(
            windowsBridge.openClassroom({
              roomId: safeRoomId,
              lang: lang || "en",
            }),
          ).catch(() => {})
          setClassroomGuard({
            checkedRoomId: safeRoomId,
            status: "delegated",
          })
          return
        }

        setClassroomGuard({ checkedRoomId: safeRoomId, status: "allow" })
      } catch {
        if (!cancelled) {
          setClassroomGuard({ checkedRoomId: safeRoomId, status: "allow" })
        }
      }
    }

    void verifyClassroomWindow()
    return () => {
      cancelled = true
    }
  }, [lang, roomId, shouldCheckClassroomWindow])

  const shouldCheckRoomAccess = Boolean(
    isSignedIn &&
      roomId &&
      !isReturningToCall &&
      !callEnded &&
      !webChosenThisSession &&
      (isDesktop
        ? !isAiRoom && !fromDesktopRoomHandoff
        : !isAiRoom && !isMobileDevice() && !webFlagged && preference !== "web"),
  )

  const {
    currentData: roomAccess,
    isLoading: isRoomAccessLoading,
    isFetching: isRoomAccessFetching,
    isError: isRoomAccessError,
  } = useGetDesktopRoomAccessQuery(roomId, {
    skip: !shouldCheckRoomAccess,
  })

  // `data` can still hold the previous room's result while the new request is
  // in flight; `currentData` is scoped to the active roomId.
  const isCheckingRoomAccess =
    isRoomAccessLoading || (isRoomAccessFetching && roomAccess === undefined)

  // RC-02: after 5s of a pending access check, always expose both escape
  // hatches ("join on web" / "go back") so the UI can never be a dead spinner.
  useEffect(() => {
    if (!isCheckingRoomAccess) {
      setShowAccessEscape(false)
      return undefined
    }
    const timerId = setTimeout(
      () => setShowAccessEscape(true),
      ACCESS_ESCAPE_TIMEOUT_MS,
    )
    return () => clearTimeout(timerId)
  }, [isCheckingRoomAccess])

  const roomDesktopEnabled = roomAccess?.enabled === true
  const desktopAccessAllowed =
    roomDesktopEnabled ||
    String(roomAccess?.rolloutMode || "").toLowerCase() === "all"

  const showLauncher = useMemo(
    () =>
      shouldShowDesktopLauncher({
        roomId,
        search: location.search,
        isDesktop,
        isMobile: isMobileDevice(),
        preference,
        isSignedIn,
        isReturningToCall,
        callEnded,
        roomDesktopEnabled,
      }),
    [
      roomId,
      location.search,
      isDesktop,
      preference,
      isSignedIn,
      isReturningToCall,
      callEnded,
      roomDesktopEnabled,
    ],
  )

  const {
    data: release,
    isLoading,
    isError,
  } = useGetDesktopLatestReleaseQuery(undefined, { skip: !showLauncher })

  const platform = useMemo(() => detectDesktopPlatform(), [])
  const downloads = release?.downloads || {}
  const { ready: canOpenDesktop, unavailable: isReleaseUnavailable } =
    getDesktopReleaseState({ release, isLoading, isError })
  const copy = t.rooms?.desktopLauncher || {}
  const gateCopy = t.rooms?.desktopRoomGate || {}

  // A new room starts a fresh launcher decision; never reuse the previous
  // room's browser escape hatch or one-shot auto-attempt flag.
  useEffect(() => {
    setForceBrowser(false)
    setOpenError(null)
    autoAttemptedRef.current = false
  }, [roomId])

  const requestLaunchCode = useCallback(
    async ({ silent }) => {
      if (!roomId || !lang || !release || openingRef.current) return
      openingRef.current = true
      if (!silent) {
        setIsOpeningDesktop(true)
        setOpenError(null)
      }

      try {
        const result = await createLaunchCode({
          purpose: HANDOFF_PURPOSES.room,
          roomId,
          lang,
        }).unwrap()
        if (!result?.code) throw new Error("Desktop launch code missing")
        const url = buildHandoffDeepLink({
          release,
          roomId,
          lang,
          code: result.code,
        })
        if (typeof window !== "undefined") {
          window.location.href = url
        }
      } catch (error) {
        // Room not allowed (or any 403) fails closed to the web room; the
        // backend has already rejected the handoff.
        if (error?.status === 403) {
          setForceBrowser(true)
        } else if (!silent || error?.status === 429) {
          setOpenError(error?.status === 429 ? "rateLimited" : "failed")
        }
      } finally {
        openingRef.current = false
        if (!silent) setIsOpeningDesktop(false)
      }
    },
    [createLaunchCode, lang, release, roomId],
  )

  useEffect(() => {
    if (!showLauncher || forceBrowser || !canOpenDesktop) return
    // Only an explicit "desktop" preference may burn a launch code silently.
    if (preference !== "desktop") return
    if (autoAttemptedRef.current) return
    autoAttemptedRef.current = true
    requestLaunchCode({ silent: true })
  }, [
    canOpenDesktop,
    forceBrowser,
    preference,
    requestLaunchCode,
    showLauncher,
  ])

  const rememberWebSession = useCallback(() => {
    if (!roomId) return
    try {
      window.sessionStorage.setItem(WEB_SESSION_ROOM_KEY, String(roomId))
    } catch {
      // Storage unavailable (private mode) — fall back to component state.
    }
    setWebSessionRoom(String(roomId))
  }, [roomId])

  const openWebRoom = useCallback(() => {
    rememberWebSession()
    const bridge =
      typeof window !== "undefined" ? window.catspeakDesktop : undefined
    if (bridge && typeof bridge.openWebRoom === "function") {
      try {
        Promise.resolve(
          bridge.openWebRoom({ roomId, lang }),
        ).catch(() => {})
        return
      } catch {
        // Fall through to the plain web URL below.
      }
    }
    if (typeof window !== "undefined") {
      window.location.href = `/${lang}/meet/${roomId}?web=1`
    }
  }, [lang, rememberWebSession, roomId])

  const handleGoBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1)
      return
    }
    navigate(`/${lang || "en"}/community`)
  }, [lang, navigate])

  const renderAccessEscape = () => (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-primaryBg px-4 py-8 text-foreground transition-colors dark:bg-[#0F0F0F] dark:text-white">
      <div className="w-full max-w-[460px] rounded-3xl border border-border bg-white p-6 text-center shadow-xl dark:border-darkBorder dark:bg-[#1A1A1A]">
        <div className="mb-4 flex items-center justify-center gap-3">
          <img src={MainLogo} alt="Catspeak" className="h-8 w-auto dark:hidden" />
          <img
            src={MainLogoDark}
            alt="Catspeak"
            className="hidden h-8 w-auto dark:block"
          />
        </div>
        <div className="mb-3 flex items-center justify-center gap-2 text-sm text-secondary dark:text-[#AAAAAA]">
          <Loader2
            size={16}
            className="animate-spin text-cath-red-700 dark:text-red-400"
          />
          <span>{gateCopy.checkingAccess || "Checking room access..."}</span>
        </div>
        <p className="text-sm leading-relaxed text-secondary dark:text-[#AAAAAA]">
          {gateCopy.slowCheckMessage ||
            "This is taking longer than usual. You can keep waiting or choose an option below."}
        </p>
        <div className="mt-5 flex flex-col gap-3">
          <PillButton
            variant="primary"
            className="w-full"
            startIcon={<Monitor size={18} />}
            onClick={openWebRoom}
          >
            {gateCopy.joinOnWeb || "Tham gia trên trình duyệt"}
          </PillButton>
          <PillButton variant="outline" className="w-full" onClick={handleGoBack}>
            {gateCopy.goBack || "Quay lại"}
          </PillButton>
        </div>
      </div>
    </div>
  )

  const handleFocusClassroom = useCallback(() => {
    const focusFn =
      typeof window !== "undefined"
        ? window.catspeakDesktop?.windows?.focusClassroom
        : undefined
    if (typeof focusFn === "function") {
      void Promise.resolve(focusFn()).catch(() => {})
    }
  }, [])

  // F4 Duplicate LiveKit Guard: never mount a second <VideoCallRoom> inside
  // `workspaceWindow` while `classroomWindow` is already hosting a live call.
  if (shouldCheckClassroomWindow) {
    const isGuardPending = classroomGuard.checkedRoomId !== String(roomId)
    if (isGuardPending) {
      return (
        <Spinner label={gateCopy.checkingAccess || "Checking room access..."} />
      )
    }
    if (
      classroomGuard.status === "sameRoomActive" ||
      classroomGuard.status === "delegated"
    ) {
      return (
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-primaryBg px-4 py-8 text-foreground transition-colors dark:bg-[#0F0F0F] dark:text-white">
          <div className="w-full max-w-[460px] rounded-3xl border border-border bg-white p-6 text-center shadow-xl dark:border-darkBorder dark:bg-[#1A1A1A]">
            <div className="mb-4 flex items-center justify-center gap-3">
              <img src={MainLogo} alt="Catspeak" className="h-8 w-auto dark:hidden" />
              <img
                src={MainLogoDark}
                alt="Catspeak"
                className="hidden h-8 w-auto dark:block"
              />
            </div>
            <h1 className="text-lg font-bold leading-tight">
              {gateCopy.classroomWindowActiveTitle ||
                "Classroom is open in a separate window"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-secondary dark:text-[#AAAAAA]">
              {gateCopy.classroomWindowActiveMessage ||
                "Your live classroom is already running in the Catspeak Desktop classroom window."}
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <PillButton
                variant="primary"
                className="w-full"
                startIcon={<Monitor size={18} />}
                onClick={handleFocusClassroom}
              >
                {gateCopy.returnToActiveClassroom || "Return to active classroom"}
              </PillButton>
              <PillButton
                variant="outline"
                className="w-full"
                onClick={handleGoBack}
              >
                {gateCopy.goBack || "Back"}
              </PillButton>
            </div>
          </div>
        </div>
      )
    }
  }

  // Catspeak Desktop: verify room access unless bypassed by AI room, verified
  // room handoff, or Mode=All (`rolloutMode === "all"`).
  if (isDesktop && shouldCheckRoomAccess) {
    if (isCheckingRoomAccess) {
      return showAccessEscape ? (
        renderAccessEscape()
      ) : (
        <Spinner label={gateCopy.checkingAccess || "Checking room access..."} />
      )
    }
    if (isRoomAccessError || !desktopAccessAllowed) {
      return (
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-primaryBg px-4 py-8 text-foreground transition-colors dark:bg-[#0F0F0F] dark:text-white">
          <div className="w-full max-w-[460px] rounded-3xl border border-border bg-white p-6 text-center shadow-xl dark:border-darkBorder dark:bg-[#1A1A1A]">
            <div className="mb-4 flex items-center justify-center gap-3">
              <img src={MainLogo} alt="Catspeak" className="h-8 w-auto dark:hidden" />
              <img
                src={MainLogoDark}
                alt="Catspeak"
                className="hidden h-8 w-auto dark:block"
              />
            </div>
            <h1 className="text-lg font-bold leading-tight">
              {gateCopy.title || "This room hasn't enabled Catspeak Desktop"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-secondary dark:text-[#AAAAAA]">
              {gateCopy.message ||
                "Catspeak Desktop is only available for selected rooms. You can join this room in your web browser."}
            </p>
            <PillButton
              variant="primary"
              className="mt-5 w-full"
              startIcon={<Monitor size={18} />}
              onClick={openWebRoom}
            >
              {gateCopy.openWeb || "Open in web browser"}
            </PillButton>
          </div>
        </div>
      )
    }
  }

  // Web: wait for the access decision before showing anything so the desktop
  // launcher never flashes for a room that is about to fall back to web.
  // Fail closed to the web room on error, and after 5s always offer an exit.
  if (!isDesktop && shouldCheckRoomAccess && isRoomAccessError) {
    return children
  }

  if (!isDesktop && shouldCheckRoomAccess && isCheckingRoomAccess) {
    return showAccessEscape ? (
      renderAccessEscape()
    ) : (
      <Spinner label={gateCopy.checkingAccess || "Checking room access..."} />
    )
  }

  if (!showLauncher || forceBrowser || webChosenThisSession) return children

  const isMac = platform === "mac-arm64" || platform === "mac-x64"
  const primaryKey =
    platform === "win-x64"
      ? "win-x64"
      : platform === "mac-x64"
        ? downloads["mac-x64"]?.url
          ? "mac-x64"
          : "mac-arm64"
        : platform === "mac-arm64"
          ? "mac-arm64"
          : null
  const primaryDownload = primaryKey ? downloads[primaryKey] : null
  const intelDownload =
    platform === "mac-arm64" ? downloads["mac-x64"] : null
  const shownKeys = [
    primaryDownload ? primaryKey : null,
    intelDownload ? "mac-x64" : null,
  ].filter(Boolean)
  const otherKeys = DOWNLOAD_KEYS.filter(
    (key) => Boolean(downloads[key]?.url) && !shownKeys.includes(key),
  )

  const rememberIfNeeded = (nextPreference) => {
    if (rememberChoice) setJoinPreference(nextPreference)
  }

  const handleJoinInBrowser = () => {
    rememberIfNeeded("web")
    rememberWebSession()
    setForceBrowser(true)
  }

  const handleOpenDesktop = () => {
    if (!release) return
    rememberIfNeeded("desktop")
    requestLaunchCode({ silent: false })
  }

  const renderDownloadLink = (key, isPrimary) => {
    const download = downloads[key]
    if (!download?.url || !isSafeHttpsUrl(download.url)) return null

    const label = copy[LABEL_BY_PLATFORM[key]] || copy.downloadGeneric
    const size = formatSize(download.sizeBytes)
    const className = isPrimary
      ? "flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-transparent bg-cath-red-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-cath-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
      : "flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primaryBg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-500 focus-visible:ring-offset-2 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-200 dark:hover:bg-[#3D3D3D] dark:focus-visible:ring-offset-[#1A1A1A]"

    return (
      <a
        key={key}
        href={download.url}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {key.startsWith("mac") ? (
          <Apple size={20} className="shrink-0" />
        ) : (
          <Monitor size={20} className="shrink-0" />
        )}
        <span className="truncate">{label}</span>
        {size && (
          <span
            className={
              isPrimary
                ? "shrink-0 text-xs text-white/80"
                : "shrink-0 text-xs text-secondary dark:text-[#AAAAAA]"
            }
          >
            {size}
          </span>
        )}
      </a>
    )
  }

  return (
    <div className="h-[100dvh] w-full overflow-y-auto bg-primaryBg text-foreground transition-colors dark:bg-[#0F0F0F] dark:text-white">
      <div className="mx-auto flex min-h-full w-full max-w-[560px] flex-col justify-center px-4 py-8">
        <div className="flex flex-col gap-5 rounded-3xl border border-border bg-white p-6 shadow-xl dark:border-darkBorder dark:bg-[#1A1A1A] sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <img src={MainLogo} alt="Catspeak" className="h-8 w-auto dark:hidden" />
            <img
              src={MainLogoDark}
              alt="Catspeak"
              className="hidden h-8 w-auto dark:block"
            />
            <span className="rounded-full bg-cath-red-700/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cath-red-700 dark:bg-red-950/40 dark:text-red-400">
              {copy.betaBadge}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold leading-tight text-foreground dark:text-white">
              {copy.title}
            </h1>
            <p className="text-[15px] leading-relaxed text-secondary dark:text-[#AAAAAA]">
              {copy.subtitle}
            </p>
            {release?.version && (
              <p className="text-sm font-medium text-foreground dark:text-neutral-200">
                {(copy.version || "").replaceAll("{{version}}", () =>
                  String(release.version),
                )}
              </p>
            )}
          </div>

          {isLoading && !release && (
            <div className="flex items-center gap-2 text-sm text-secondary dark:text-[#AAAAAA]">
              <Loader2 size={16} className="animate-spin" />
              <span>{copy.loadingRelease}</span>
            </div>
          )}

          {isReleaseUnavailable && (
            <p
              role="alert"
              className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300"
            >
              {copy.releaseUnavailable}
            </p>
          )}

          {(primaryDownload || otherKeys.length > 0) && (
            <div className="flex flex-col gap-2">
              {primaryDownload && renderDownloadLink(primaryKey, true)}
              {intelDownload && renderDownloadLink("mac-x64", false)}
              {otherKeys.map((key) => renderDownloadLink(key, false))}
            </div>
          )}

          <PillButton
            variant="secondary"
            className="w-full"
            startIcon={<Download size={20} />}
            loading={isOpeningDesktop}
            loadingText={copy.openingDesktop}
            disabled={!canOpenDesktop}
            onClick={handleOpenDesktop}
          >
            {copy.openDesktop}
          </PillButton>

          {openError && (
            <p
              role="alert"
              className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300"
            >
              {openError === "rateLimited"
                ? copy.openDesktopRateLimited
                : copy.openDesktopFailed}
            </p>
          )}

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
              <ShieldAlert size={18} className="shrink-0" />
              <span>{copy.betaTitle}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/80">
              {copy.betaNote}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/80">
              {!isMac && <li>{copy.betaWindows}</li>}
              {isMac && <li>{copy.betaMac}</li>}
              {!platform && <li>{copy.betaMac}</li>}
            </ul>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4 dark:border-darkBorder">
            <PillButton
              variant="outline"
              className="w-full"
              onClick={handleJoinInBrowser}
            >
              {copy.joinInBrowser}
            </PillButton>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground dark:text-neutral-200">
              <input
                type="checkbox"
                checked={rememberChoice}
                onChange={(event) => setRememberChoice(event.target.checked)}
                className="h-4 w-4 rounded border-border accent-cath-red-700 dark:border-[#3F3F3F]"
              />
              <span>{copy.rememberChoice}</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}

export default RoomLauncherGate
