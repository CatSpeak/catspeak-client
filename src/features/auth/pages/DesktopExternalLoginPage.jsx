import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"
import { useSelector } from "react-redux"
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LogOut,
  Monitor,
} from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Avatar from "@/shared/components/ui/Avatar"
import { MainLogo, MainLogoDark } from "@/shared/assets/icons/logo"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useCreateDesktopLaunchCodeMutation,
  useGetDesktopLatestReleaseQuery,
  useLogoutMutation,
} from "@/store/api/authApi"
import { selectCurrentUser, selectIsAuthenticated } from "@/store/slices/authSlice"
import GoogleSignInButton from "../components/GoogleSignInButton"
import {
  isCatspeakDesktop,
  normalizeDesktopNextPath,
  resolveDesktopProtocolScheme,
} from "@/features/video-call/utils/desktopBridge"
import {
  HANDOFF_LANGUAGES,
  HANDOFF_PURPOSES,
  buildAuthHandoffDeepLink,
} from "@/features/video-call/utils/desktopHandoff"

/**
 * Public `/desktop/login` RFC 8252 browser handoff page.
 *
 * Security invariants:
 * 1. If opened inside Catspeak Desktop (Electron), redirects to `/login`.
 * 2. Pre-authenticated users MUST confirm explicitly before minting a one-time
 *    launch code (prevents silent CSRF/clickjacking session handoff).
 * 3. Only an interactive fresh sign-in on this page triggers automatic handoff.
 * 4. Fails closed if neither the release payload nor VITE_DESKTOP_PROTOCOL
 *    resolves to an allowlisted protocol scheme (`catspeak` | `catspeak-staging`).
 */
const DesktopExternalLoginPage = () => {
  const location = useLocation()
  const { t, language, setLanguage } = useLanguage()
  const isDesktop = isCatspeakDesktop()
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const user = useSelector(selectCurrentUser)

  const [createDesktopLaunchCode, { isLoading: isCreatingCode }] =
    useCreateDesktopLaunchCodeMutation()
  const [logoutMutation, { isLoading: isLoggingOut }] = useLogoutMutation()
  const {
    data: release,
    isLoading: isReleaseLoading,
    isError: isReleaseError,
  } = useGetDesktopLatestReleaseQuery(undefined, { skip: isDesktop })

  const [phase, setPhase] = useState("idle")
  const [errorKind, setErrorKind] = useState(null)
  const [lastDeepLink, setLastDeepLink] = useState(null)
  const pendingAutoHandoffRef = useRef(false)
  const handoffInFlightRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const { lang, explicitLang, nextPath } = useMemo(() => {
    const rawSearch = String(location.search || "")
    const params = new URLSearchParams(
      rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch,
    )
    const rawLang = (params.get("lang") || "").trim().toLowerCase()
    const validExplicitLang = HANDOFF_LANGUAGES.includes(rawLang)
      ? rawLang
      : null
    const resolvedLang = validExplicitLang || "vi"
    const normalizedNext = normalizeDesktopNextPath(params.get("next"))
    return {
      lang: resolvedLang,
      explicitLang: validExplicitLang,
      nextPath: normalizedNext.valid ? normalizedNext.value : null,
    }
  }, [location.search])

  // Sync UI language with the explicit `?lang=` requested by Catspeak Desktop
  // so users browsing in en/zh/ja don't see a stale localStorage locale.
  useEffect(() => {
    if (
      explicitLang &&
      explicitLang !== language &&
      typeof setLanguage === "function"
    ) {
      setLanguage(explicitLang)
    }
  }, [explicitLang, language, setLanguage])

  const protocolScheme = resolveDesktopProtocolScheme(release)
  const releaseUnavailable =
    !protocolScheme && (isReleaseError || !isReleaseLoading)

  const copy = t.auth?.desktopLogin || {}

  const triggerDesktopHandoff = useCallback(async () => {
    if (handoffInFlightRef.current) return
    if (!protocolScheme) {
      setErrorKind("releaseUnavailable")
      setPhase("error")
      return
    }

    handoffInFlightRef.current = true
    setPhase("generating")
    setErrorKind(null)

    try {
      const payload = {
        purpose: HANDOFF_PURPOSES.auth,
        lang,
        ...(nextPath ? { nextPath } : {}),
      }
      const result = await createDesktopLaunchCode(payload).unwrap()
      if (!result?.code) {
        throw new Error("Desktop launch code missing")
      }

      const deepLink = buildAuthHandoffDeepLink({
        release: release || { protocolScheme },
        lang,
        code: result.code,
        nextPath,
      })

      if (!deepLink) {
        setErrorKind("releaseUnavailable")
        setPhase("error")
        return
      }

      if (!mountedRef.current) return
      setLastDeepLink(deepLink)
      setPhase("handedOff")

      if (typeof window !== "undefined") {
        window.location.assign(deepLink)
      }
    } catch (error) {
      if (!mountedRef.current) return
      const status = error?.status ?? error?.originalStatus
      const errorCode = error?.data?.errorCode || error?.data?.code
      if (
        status === 429 ||
        errorCode === "AUTH_DESKTOP_LAUNCH_CODE_RATE_LIMITED"
      ) {
        setErrorKind("rateLimited")
      } else if (
        status === 403 ||
        errorCode === "AUTH_DESKTOP_ROOM_NOT_ALLOWED"
      ) {
        setErrorKind("disabled")
      } else {
        setErrorKind("codeFailed")
      }
      setPhase("error")
    } finally {
      handoffInFlightRef.current = false
    }
  }, [createDesktopLaunchCode, lang, nextPath, protocolScheme, release])

  // Trigger handoff automatically ONLY right after a fresh interactive login
  // on this page (once release protocolScheme resolution has settled).
  useEffect(() => {
    if (!pendingAutoHandoffRef.current || isReleaseLoading) return
    pendingAutoHandoffRef.current = false
    void Promise.resolve().then(() => triggerDesktopHandoff())
  }, [isReleaseLoading, triggerDesktopHandoff])

  if (isDesktop) {
    return <Navigate to="/login" replace />
  }

  const handleFreshGoogleSuccess = () => {
    setErrorKind(null)
    if (isReleaseLoading) {
      pendingAutoHandoffRef.current = true
      setPhase("generating")
      return
    }
    void triggerDesktopHandoff()
  }

  const handleUseAnotherAccount = async () => {
    setErrorKind(null)
    setLastDeepLink(null)
    setPhase("idle")
    try {
      await logoutMutation().unwrap()
    } catch {
      // Logout mutation still clears local credentials in finally.
    }
  }

  const handleOpenAgain = () => {
    if (lastDeepLink && typeof window !== "undefined") {
      window.location.assign(lastDeepLink)
    }
  }

  const displayName =
    user?.fullName ||
    user?.nickname ||
    user?.username ||
    user?.email ||
    "CatSpeak"
  const userEmail = user?.email || ""
  const userAvatar = user?.avatarImageUrl || user?.avatarUrl || ""
  const accountType = String(user?.accountType || "").toLowerCase()
  const isTeacher = accountType === "teacher" || user?.isTeacherAccount === true
  const roleLabel = isTeacher
    ? copy.roleTeacher || "Teacher"
    : copy.roleStudent || "Student"

  const signedInAsText = (copy.signedInAs || "Signed in as {{name}}").replaceAll(
    "{{name}}",
    () => String(displayName),
  )

  const resolveErrorText = () => {
    if (errorKind === "rateLimited") {
      return (
        copy.rateLimited ||
        "Too many sign-in attempts. Please wait a minute and try again."
      )
    }
    if (errorKind === "disabled") {
      return (
        copy.disabled ||
        "Catspeak Desktop sign-in is currently unavailable. Please try again later."
      )
    }
    if (errorKind === "releaseUnavailable") {
      return (
        copy.releaseUnavailable ||
        "Could not determine which Catspeak Desktop app to open. Please refresh and try again."
      )
    }
    return (
      copy.codeFailed ||
      "Could not generate a handoff code for Catspeak Desktop. Please try again."
    )
  }

  const isBusy = phase === "generating" || isCreatingCode

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-primaryBg px-4 py-8 text-foreground transition-colors dark:bg-[#0F0F0F] dark:text-white">
      <div className="w-full max-w-[480px] rounded-3xl border border-border bg-white p-6 shadow-xl dark:border-darkBorder dark:bg-[#1A1A1A] sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <img
            src={MainLogo}
            alt="Catspeak"
            className="h-8 w-auto dark:hidden"
          />
          <img
            src={MainLogoDark}
            alt="Catspeak"
            className="hidden h-8 w-auto dark:block"
          />
          <span className="rounded-full bg-cath-red-700/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cath-red-700 dark:bg-red-950/40 dark:text-red-400">
            {copy.badge || "DESKTOP"}
          </span>
        </div>

        <h1 className="text-xl font-bold leading-tight text-foreground dark:text-white">
          {phase === "handedOff"
            ? copy.handedOffTitle || "Opening CatSpeak Desktop…"
            : copy.title || "Sign in to CatSpeak Desktop"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-secondary dark:text-[#AAAAAA]">
          {phase === "handedOff"
            ? copy.handedOffSubtitle ||
              "Your browser has handed your session to CatSpeak Desktop. You can return to the app now."
            : copy.subtitle ||
              "Complete Google sign-in in your browser to continue in CatSpeak Desktop."}
        </p>

        {releaseUnavailable && phase !== "handedOff" && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>
              {copy.releaseUnavailable ||
                "Could not determine which Catspeak Desktop app to open. Please refresh and try again."}
            </span>
          </div>
        )}

        {errorKind && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>{resolveErrorText()}</span>
          </div>
        )}

        {isBusy && (
          <div className="mt-6 flex flex-col items-center gap-3 py-4 text-center">
            <Loader2
              size={30}
              className="animate-spin text-cath-red-700 dark:text-red-400"
            />
            <p className="text-sm text-secondary dark:text-[#AAAAAA]">
              {copy.generatingCode || "Preparing secure desktop handoff…"}
            </p>
          </div>
        )}

        {phase === "handedOff" && !isBusy && (
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">
              <CheckCircle2 size={20} className="shrink-0" />
              <span>{signedInAsText}</span>
            </div>

            {lastDeepLink && (
              <PillButton
                variant="primary"
                className="w-full"
                startIcon={<ExternalLink size={18} />}
                onClick={handleOpenAgain}
              >
                {copy.openAgain || "Open CatSpeak Desktop again"}
              </PillButton>
            )}
          </div>
        )}

        {phase !== "handedOff" && !isBusy && isAuthenticated && (
          <div className="mt-6 flex flex-col gap-4">
            <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-primaryBg/60 p-4 dark:border-[#3F3F3F] dark:bg-[#242424]">
              <Avatar src={userAvatar} name={displayName} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-bold text-foreground dark:text-white">
                    {displayName}
                  </p>
                  <span className="rounded-full bg-cath-red-700/10 px-2.5 py-0.5 text-[11px] font-semibold text-cath-red-700 dark:bg-red-950/40 dark:text-red-300">
                    {roleLabel}
                  </span>
                </div>
                {userEmail && (
                  <p className="mt-0.5 truncate text-xs text-secondary dark:text-[#AAAAAA]">
                    {userEmail}
                  </p>
                )}
              </div>
            </div>

            <PillButton
              variant="primary"
              className="w-full"
              startIcon={<Monitor size={18} />}
              disabled={isReleaseLoading || !protocolScheme}
              onClick={triggerDesktopHandoff}
            >
              {copy.continueToDesktop || "Continue to CatSpeak Desktop"}
            </PillButton>

            <PillButton
              variant="outline"
              className="w-full"
              startIcon={<LogOut size={16} />}
              loading={isLoggingOut}
              onClick={handleUseAnotherAccount}
            >
              {copy.useAnotherAccount || "Use another account"}
            </PillButton>
          </div>
        )}

        {phase !== "handedOff" && !isBusy && !isAuthenticated && (
          <div className="mt-4 flex flex-col gap-3">
            <GoogleSignInButton
              skipAutoNavigate
              onSuccess={handleFreshGoogleSuccess}
            />

            <Link
              to="/login"
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primaryBg dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-200 dark:hover:bg-[#3D3D3D]"
            >
              <ArrowLeft size={16} />
              {t.auth?.backToLogin || "Back to login"}
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

export default DesktopExternalLoginPage
