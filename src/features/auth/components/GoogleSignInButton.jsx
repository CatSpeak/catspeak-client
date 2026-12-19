import { useState } from "react"
import { GoogleLogin } from "@react-oauth/google"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext.jsx"
import { useTheme } from "@/shared/context/ThemeContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useGoogleLoginMutation } from "@/store/api/authApi"
import { parseApiError } from "@/shared/utils/apiError"
import { isGoogleAuthEnabled } from "@/features/auth/utils/googleAuth"

/**
 * TASK-185: Google Sign-In entry point shared by the login and register popups.
 * Renders nothing when no real Google client id is configured.
 */
const GoogleSignInButton = ({ onSuccess, onError }) => {
  const { t } = useLanguage()
  const authText = t.auth || {}
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const { redirectAfterLogin } = useAuthModal()
  const [googleLogin, { isLoading }] = useGoogleLoginMutation()
  const [errorMsg, setErrorMsg] = useState("")

  if (!isGoogleAuthEnabled) return null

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
      if (redirectAfterLogin) navigate(redirectAfterLogin, { replace: true })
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

      {errorMsg && (
        <p className="mt-2 text-center text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </p>
      )}
    </div>
  )
}

export default GoogleSignInButton
