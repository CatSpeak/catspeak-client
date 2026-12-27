import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useDispatch } from "react-redux"
import { AlertTriangle, ArrowLeft, ExternalLink, Loader2, RefreshCw } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useExchangeDesktopLaunchCodeMutation } from "@/store/api/authApi"
import { baseApi } from "@/store/api/baseApi"
import { socialApi } from "@/store/api/social/socialApi"
import { setCredentials } from "@/store/slices/authSlice"
import { MainLogo, MainLogoDark } from "@/shared/assets/icons/logo"
import {
  HANDOFF_ERROR_KINDS,
  HANDOFF_LANGUAGES,
  HANDOFF_PURPOSES,
  HANDOFF_ROOM_ID_PATTERN,
  classifyHandoffError,
  getHandoffErrorMeta,
  isRetryableHandoffError,
  parseHandoffSearch,
  resolveHandoffRedirectPath,
  runHandoffExchangeOnce,
} from "../utils/desktopHandoff"

const Spinner = ({ label }) => (
  <div className="flex flex-col items-center gap-4 py-6 text-center">
    <Loader2 size={32} className="animate-spin text-cath-red-700 dark:text-red-400" />
    <p className="text-sm text-secondary dark:text-[#AAAAAA]">{label}</p>
  </div>
)

/**
 * Public `/desktop/handoff` landing page used by the one-time launch code for
 * both room joins (`purpose=room`, default) and roomless auth (`purpose=auth`).
 * Exchanges the code exactly once (React StrictMode + single-flight safe),
 * unconditionally scrubs `location.search`, stores returned credentials, and
 * navigates to the destination.
 */
const DesktopAuthHandoffPage = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { t, language, setLanguage } = useLanguage()
  const copy = t.rooms?.desktopHandoff || {}

  const parsed = useMemo(
    () => parseHandoffSearch(location.search),
    [location.search],
  )

  const explicitLang = useMemo(() => {
    const rawSearch = String(location.search || "")
    const params = new URLSearchParams(
      rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch,
    )
    const rawLang = (params.get("lang") || "").trim().toLowerCase()
    return HANDOFF_LANGUAGES.includes(rawLang) ? rawLang : null
  }, [location.search])

  useEffect(() => {
    if (
      explicitLang &&
      explicitLang !== language &&
      typeof setLanguage === "function"
    ) {
      setLanguage(explicitLang)
    }
  }, [explicitLang, language, setLanguage])

  const [status, setStatus] = useState(parsed.valid ? "exchanging" : "error")
  const [errorKind, setErrorKind] = useState(
    parsed.valid ? null : HANDOFF_ERROR_KINDS.invalid,
  )
  const handledCodeRef = useRef(null)
  const mountedRef = useRef(true)
  const [exchangeLaunchCode] = useExchangeDesktopLaunchCodeMutation()

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const retry = useCallback(async () => {
    if (!parsed.valid || !mountedRef.current) return
    setStatus("exchanging")
    setErrorKind(null)

    const payload =
      parsed.purpose === HANDOFF_PURPOSES.auth
        ? {
            code: parsed.code,
            purpose: HANDOFF_PURPOSES.auth,
            lang: parsed.lang,
            ...(parsed.nextPath ? { nextPath: parsed.nextPath } : {}),
          }
        : {
            code: parsed.code,
            purpose: HANDOFF_PURPOSES.room,
            roomId: parsed.roomId,
            lang: parsed.lang,
          }

    try {
      const auth = await runHandoffExchangeOnce(parsed.code, () =>
        exchangeLaunchCode(payload).unwrap(),
      )
      dispatch(setCredentials(auth))
      // Drop every cached response from the previous identity as well as the
      // handoff query itself, which never needs to be refetched.
      dispatch(baseApi.util.resetApiState())
      dispatch(socialApi.util.resetApiState())
      if (mountedRef.current) {
        setStatus("success")
        const targetPath = resolveHandoffRedirectPath(parsed, auth)
        // Security (F2): set `fromDesktopRoomHandoff: true` ONLY for room
        // handoffs whose room allowlist was already verified server-side.
        if (parsed.purpose === HANDOFF_PURPOSES.room) {
          navigate(targetPath, {
            replace: true,
            state: { fromDesktopRoomHandoff: true },
          })
        } else {
          navigate(targetPath, { replace: true })
        }
      }
    } catch (error) {
      if (!mountedRef.current) return
      setErrorKind(classifyHandoffError(error))
      setStatus("error")
    }
  }, [dispatch, exchangeLaunchCode, navigate, parsed])

  useEffect(() => {
    if (!parsed.valid) return
    if (handledCodeRef.current === parsed.code) return
    handledCodeRef.current = parsed.code
    // Defer so the effect does not synchronously cascade a state update; the
    // ref still guarantees a single automatic exchange per code (StrictMode).
    void Promise.resolve().then(retry)
  }, [parsed.code, parsed.valid, retry])

  // Security (F3): scrub query params unconditionally whenever `location.search`
  // is non-empty so even malformed links carrying `?code=...` never survive in
  // browser history or Referer headers.
  useEffect(() => {
    if (!location.search || typeof window === "undefined") return
    try {
      window.history.replaceState(null, "", "/desktop/handoff")
    } catch {
      // History may be unavailable in a sandboxed webview; the code is
      // still single-use and short-lived.
    }
  }, [location.search])

  const isAuthPurpose = parsed.purpose === HANDOFF_PURPOSES.auth
  const hasValidRoom =
    !isAuthPurpose &&
    Boolean(parsed.roomId && HANDOFF_ROOM_ID_PATTERN.test(parsed.roomId))
  const roomHref = hasValidRoom
    ? `/${parsed.lang}/meet/${parsed.roomId}`
    : `/${parsed.lang}/community`

  const meta = getHandoffErrorMeta(errorKind)
  const isBusy = status === "exchanging"
  const showRetry =
    parsed.valid && status === "error" && isRetryableHandoffError(errorKind)
  const showBackToRoom = hasValidRoom
  const showWebRoom = hasValidRoom && errorKind === HANDOFF_ERROR_KINDS.notAllowed
  const webRoomHref = `/${parsed.lang}/meet/${parsed.roomId}?web=1`

  const openWebRoom = useCallback(() => {
    const bridge =
      typeof window !== "undefined" ? window.catspeakDesktop : undefined
    if (bridge && typeof bridge.openWebRoom === "function") {
      try {
        Promise.resolve(
          bridge.openWebRoom({ roomId: parsed.roomId, lang: parsed.lang }),
        ).catch(() => {})
        return
      } catch {
        // Fall through to the plain web URL below.
      }
    }
    if (typeof window !== "undefined") {
      window.location.href = webRoomHref
    }
  }, [parsed.lang, parsed.roomId, webRoomHref])

  const trySignInAgain = useCallback(() => {
    const authBridge =
      typeof window !== "undefined" ? window.catspeakDesktop?.auth : undefined
    if (authBridge && typeof authBridge.openExternalLogin === "function") {
      try {
        Promise.resolve(
          authBridge.openExternalLogin({
            lang: parsed.lang,
            ...(parsed.nextPath ? { next: parsed.nextPath } : {}),
          }),
        ).catch(() => {})
        return
      } catch {
        // Fall through to /login below.
      }
    }
    navigate("/login", { replace: true })
  }, [navigate, parsed.lang, parsed.nextPath])

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-primaryBg px-4 py-8 text-foreground transition-colors dark:bg-[#0F0F0F] dark:text-white">
      <div className="w-full max-w-[480px] rounded-3xl border border-border bg-white p-6 shadow-xl dark:border-darkBorder dark:bg-[#1A1A1A] sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <img src={MainLogo} alt="Catspeak" className="h-8 w-auto dark:hidden" />
          <img
            src={MainLogoDark}
            alt="Catspeak"
            className="hidden h-8 w-auto dark:block"
          />
          <span className="rounded-full bg-cath-red-700/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cath-red-700 dark:bg-red-950/40 dark:text-red-400">
            {copy.badge}
          </span>
        </div>

        <h1 className="text-xl font-bold leading-tight text-foreground dark:text-white">
          {copy.title}
        </h1>

        {isBusy && (
          <div className="mt-4">
            <Spinner label={copy.exchanging} />
          </div>
        )}

        {status === "success" && (
          <div className="mt-4">
            <Spinner
              label={
                isAuthPurpose
                  ? copy.redirectingApp || copy.redirecting
                  : copy.redirecting
              }
            />
          </div>
        )}

        {status === "error" && (
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900/40 dark:bg-red-950/20">
              <AlertTriangle
                size={20}
                className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
              />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-red-800 dark:text-red-300">
                  {copy[meta.titleKey]}
                </p>
                <p className="text-xs leading-relaxed text-red-700/90 dark:text-red-200/80">
                  {copy[meta.messageKey]}
                </p>
              </div>
            </div>

            {showRetry && (
              <PillButton
                variant="primary"
                className="w-full"
                startIcon={<RefreshCw size={18} />}
                onClick={retry}
              >
                {copy.retry}
              </PillButton>
            )}

            {isAuthPurpose ? (
              <>
                <PillButton
                  variant={showRetry ? "secondary" : "primary"}
                  className="w-full"
                  startIcon={<ExternalLink size={18} />}
                  onClick={trySignInAgain}
                >
                  {copy.trySignInAgain || "Try signing in again"}
                </PillButton>
                <Link
                  to="/login"
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primaryBg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-500 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-200 dark:hover:bg-[#3D3D3D]"
                >
                  <ArrowLeft size={18} />
                  {copy.backToLogin || "Back to login"}
                </Link>
              </>
            ) : (
              <>
                {showWebRoom && (
                  <button
                    type="button"
                    onClick={openWebRoom}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cath-red-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-cath-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-500"
                  >
                    {copy.openWebRoom}
                  </button>
                )}

                <Link
                  to={roomHref}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primaryBg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-500 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-200 dark:hover:bg-[#3D3D3D]"
                >
                  <ArrowLeft size={18} />
                  {showBackToRoom ? copy.backToRoom : copy.backToHome}
                </Link>
              </>
            )}

            {parsed.valid && !isRetryableHandoffError(errorKind) && (
              <p className="text-center text-xs text-secondary dark:text-[#AAAAAA]">
                {copy.newCodeHint}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default DesktopAuthHandoffPage
