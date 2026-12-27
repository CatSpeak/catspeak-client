import { useState } from "react"
import { GoogleLogin } from "@react-oauth/google"
import { useNavigate } from "react-router-dom"
import { ExternalLink, Loader2 } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext.jsx"
import { useTheme } from "@/shared/context/ThemeContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useGoogleLoginMutation } from "@/store/api/authApi"
import { parseApiError } from "@/shared/utils/apiError"
import { isGoogleAuthEnabled } from "@/features/auth/utils/googleAuth"
import {
  isCatspeakDesktop,
  normalizeDesktopNextPath,
} from "@/features/video-call/utils/desktopBridge"

const SUPPORTED_DESKTOP_LANGS = ["vi", "en", "ja", "zh"]

const GoogleIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="h-4 w-4 shrink-0"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l4-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0 7.31 0 3.25 2.69 1.29 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
    />
  </svg>
)

/**
 * TASK-185: Google Sign-In entry point shared by the login and register popups.
 * Renders nothing when no real Google client id is configured.
 * Inside Catspeak Desktop (Electron), hands Google OAuth to the system browser
 * (RFC 8252) via `window.catspeakDesktop.auth.openExternalLogin`.
 */
const GoogleSignInButton = ({
  onSuccess,
  onError,
  skipAutoNavigate = false,
}) => {
  const { t, language } = useLanguage()
  const authText = t.auth || {}
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const { redirectAfterLogin } = useAuthModal()
  const [googleLogin, { isLoading }] = useGoogleLoginMutation()
  const [errorMsg, setErrorMsg] = useState("")
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false)

  if (!isGoogleAuthEnabled) return null

  const isDesktop = isCatspeakDesktop()

  const resolveErrorMessage = (err) => {
    const { errorCode, message } = parseApiError(err)
    if (errorCode === "AUTH_GOOGLE_TOKEN_INVALID") {
      return (
        authText.errorCodes?.AUTH_GOOGLE_TOKEN_INVALID ||
        authText.googleTokenInvalid ||
        "Google authentication failed."
      )
    }
    if (errorCode === "AUTH_GOOGLE_ACCOUNT_LOCKED") {
      return (
        authText.errorCodes?.AUTH_GOOGLE_ACCOUNT_LOCKED ||
        authText.googleAccountLocked ||
        "This Google account is locked."
      )
    }
    return message || authText.googleLoginFailed || "Google sign-in failed."
  }

  const handleDesktopExternalLogin = async () => {
    const authBridge =
      typeof window !== "undefined" ? window.catspeakDesktop?.auth : undefined
    if (!authBridge || typeof authBridge.openExternalLogin !== "function") {
      const unavailableMsg =
        authText.googleBrowserUnavailable ||
        "Please update Catspeak Desktop to sign in with Google."
      setErrorMsg(unavailableMsg)
      onError?.(unavailableMsg)
      return
    }

    const rawLang = String(language || "")
      .trim()
      .toLowerCase()
    const lang = SUPPORTED_DESKTOP_LANGS.includes(rawLang) ? rawLang : "vi"

    const currentPath =
      typeof window !== "undefined" ? window.location.pathname : ""
    const candidateNext = redirectAfterLogin || currentPath
    const normalizedNext = normalizeDesktopNextPath(candidateNext)
    const next =
      normalizedNext.valid && normalizedNext.value
        ? normalizedNext.value
        : undefined

    setIsOpeningBrowser(true)
    setErrorMsg("")
    try {
      const result = await authBridge.openExternalLogin(
        next ? { lang, next } : { lang },
      )
      if (result && result.ok === false) {
        const message =
          authText.googleLoginFailed || "Google sign-in failed."
        setErrorMsg(message)
        onError?.(message)
      }
    } catch {
      const message = authText.googleLoginFailed || "Google sign-in failed."
      setErrorMsg(message)
      onError?.(message)
    } finally {
      setIsOpeningBrowser(false)
    }
  }

  const handleCredential = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      setErrorMsg(authText.googleLoginFailed || "Google sign-in failed.")
      return
    }

    try {
      await googleLogin({
        idToken: credentialResponse.credential,
        deviceInfo:
          typeof navigator !== "undefined"
            ? navigator.userAgent.slice(0, 255)
            : undefined,
      }).unwrap()
      setErrorMsg("")
      onSuccess?.()
      if (!skipAutoNavigate && redirectAfterLogin) {
        navigate(redirectAfterLogin, { replace: true })
      }
    } catch (err) {
      const message = resolveErrorMessage(err)
      setErrorMsg(message)
      onError?.(message)
    }
  }

  const handleGoogleError = () => {
    const message = authText.googleLoginFailed || "Google sign-in failed."
    setErrorMsg(message)
    onError?.(message)
  }

  return (
    <div className="mt-4 mb-4 w-full">
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border dark:bg-[#3F3F3F]" />
        <span className="text-xs font-medium text-secondary">
          {authText.googleDivider || authText.or || "Or"}
        </span>
        <span className="h-px flex-1 bg-border dark:bg-[#3F3F3F]" />
      </div>

      {isDesktop ? (
        <div className="mt-3 flex flex-col items-center gap-1.5">
          <button
            type="button"
            data-testid="desktop-google-browser-btn"
            disabled={isOpeningBrowser}
            onClick={handleDesktopExternalLogin}
            className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-primaryBg disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-100 dark:hover:bg-[#333333] cursor-pointer"
          >
            {isOpeningBrowser ? (
              <Loader2 size={16} className="animate-spin shrink-0" />
            ) : (
              <GoogleIcon />
            )}
            <span className="truncate">
              {authText.googleContinueInBrowser ||
                "Continue with Google in browser"}
            </span>
            <ExternalLink size={14} className="shrink-0 opacity-70" />
          </button>
          {authText.googleBrowserHint && (
            <p className="text-center text-[11px] text-secondary dark:text-[#AAAAAA]">
              {authText.googleBrowserHint}
            </p>
          )}
        </div>
      ) : (
        <div
          className={`mt-3 flex justify-center [&_iframe]:[color-scheme:light] ${isLoading ? "pointer-events-none opacity-60" : ""}`}
          style={{ colorScheme: "light" }}
          aria-busy={isLoading}
        >
          <GoogleLogin
            key={isDark ? "dark" : "light"}
            theme={isDark ? "filled_black" : "outline"}
            shape="pill"
            size="large"
            containerProps={{ style: { colorScheme: "light" } }}
            onSuccess={handleCredential}
            onError={handleGoogleError}
          />
        </div>
      )}

      {errorMsg && (
        <p className="mt-2 text-center text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </p>
      )}
    </div>
  )
}

export default GoogleSignInButton
