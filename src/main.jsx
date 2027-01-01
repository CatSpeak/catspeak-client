import "@/shared/utils/polyfills.js"
import { initConsoleLogger } from "@/shared/utils/telemetry/consoleLogger"
import { initNetworkLogger } from "@/shared/utils/telemetry/networkLogger"
import { initAppVersionGuard } from "@/shared/utils/appVersion"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@styles/index.css"
import App from "./App.jsx"
import { GoogleOAuthProvider } from "@react-oauth/google"
import {
  GOOGLE_CLIENT_ID,
  isGoogleAuthEnabled,
} from "@/features/auth/utils/googleAuth"

// Initialize telemetry loggers to capture console & network diagnostics
initConsoleLogger()
initNetworkLogger()
initAppVersionGuard()

// TASK-185: only wrap the app when Google Sign-In is actually configured.
export { isGoogleAuthEnabled }

// Dynamically load Eruda mobile console overlay if ?debug=true or ?eruda=true is in the URL
if (
  typeof window !== "undefined" &&
  (window.location.search.includes("debug=true") || window.location.search.includes("eruda=true"))
) {
  const script = document.createElement("script")
  script.src = "https://cdn.jsdelivr.net/npm/eruda"
  script.onload = () => {
    if (window.eruda) window.eruda.init()
  }
  document.head.appendChild(script)
}

const app = <App />

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {isGoogleAuthEnabled ? (
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{app}</GoogleOAuthProvider>
    ) : (
      app
    )}
  </StrictMode>,
)
