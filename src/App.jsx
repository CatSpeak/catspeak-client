import { Suspense, lazy } from "react"
import { Provider, useSelector } from "react-redux"
import AppRouter from "@routes"
import { store } from "@store"
import { selectCurrentToken } from "@/store/slices/authSlice"
import "@styles/app.css"
import AppToaster from "@/shared/components/ui/AppToaster"

import { ConversationSignalRProvider } from "@/features/chat/context/ConversationSignalRProvider"
import { InChatCallProvider } from "@/features/chat/context/InChatCallProvider"
import GlobalSignalRHandler from "@/features/chat/components/GlobalSignalRHandler"
import { GlobalVideoCallProvider } from "@/features/video-call/context/GlobalVideoCallProvider"

import { GlobalPresenceProvider } from "@/shared/context/GlobalPresenceContext"
import { SidebarProvider } from "@/shared/context/SidebarContext"
import { LanguageProvider } from "@/shared/context/LanguageContext"
import { ThemeProvider } from "@/shared/context/ThemeContext"
import { AuthVisibilitySync } from "@/shared/hooks/useVisibilityReauth"
import GlobalErrorBoundary from "@/shared/components/GlobalErrorBoundary"
import WebViewGuard from "@/shared/components/WebViewGuard"

const ServerDownScreen = lazy(() => import("@/shared/components/ServerDownScreen"))
const EgressRoomPage = lazy(
  () => import("@/features/video-call/pages/EgressRoomPage"),
)
const PiPWidget = lazy(() => import("@/features/video-call/components/pip/PiPWidget"))
const GlobalTaskProgressWidget = lazy(
  () => import("@/shared/components/ui/progress/GlobalTaskProgressWidget"),
)
const GlobalTaskSync = lazy(() =>
  import("@/shared/hooks/useGlobalTask.jsx").then((m) => ({
    default: m.GlobalTaskSync,
  })),
)
const RecordingPoller = lazy(
  () => import("@/features/video-call/components/RecordingPoller"),
)
const CompletionReviewPrompt = lazy(
  () => import("@/features/courses/components/CompletionReviewPrompt"),
)
const TrustFeedbackGlobalPrompt = lazy(() =>
  import("@/features/courses/components/TrustFeedbackBanner").then((m) => ({
    default: m.TrustFeedbackGlobalPrompt,
  })),
)
const HelpWidget = lazy(() => import("@/features/help/components/HelpWidget"))
const ChatAssistantWidget = lazy(() =>
  import("@/features/chat-assistant").then((m) => ({
    default: m.ChatAssistantWidget,
  })),
)
const AutoCrashReporterSync = lazy(
  () => import("@/shared/components/AutoCrashReporterSync"),
)

function AuthenticatedBackgroundFeatures() {
  const isAuthenticated = Boolean(useSelector(selectCurrentToken))
  if (!isAuthenticated) return null
  return (
    <Suspense fallback={null}>
      <GlobalSignalRHandler />
      <CompletionReviewPrompt />
      <TrustFeedbackGlobalPrompt />
      <GlobalTaskProgressWidget />
      <RecordingPoller />
      <GlobalTaskSync />
      <AutoCrashReporterSync />
    </Suspense>
  )
}

// WHY (2026-12-31 / ADR-0025): Mount PiP based on active call state rather than
// auth token so unauthenticated meeting guests also receive Floating Call Window support.
function ActiveCallPiPMount() {
  const isInCall = useSelector((s) => Boolean(s.videoCall?.isInCall))
  if (!isInCall) return null
  return (
    <Suspense fallback={null}>
      <PiPWidget />
    </Suspense>
  )
}

function App() {
  if (
    typeof window !== "undefined" &&
    window.location.pathname.replace(/\/+$/, "") === "/egress/room"
  ) {
    return (
      <Suspense fallback={<div className="h-screen w-screen bg-slate-950" />}>
        <EgressRoomPage />
      </Suspense>
    )
  }

  return (
    <Provider store={store}>
      <AuthVisibilitySync />
      <LanguageProvider>
        <ThemeProvider>
        <GlobalErrorBoundary>
          <WebViewGuard>
            <Suspense fallback={null}>
              <ServerDownScreen />
            </Suspense>
            <SidebarProvider>
              <ConversationSignalRProvider>
                <InChatCallProvider>
                  <GlobalPresenceProvider>
                    <AppToaster />
                    <GlobalVideoCallProvider>
                      <AppRouter />
                      <AuthenticatedBackgroundFeatures />
                      <ActiveCallPiPMount />
                    </GlobalVideoCallProvider>
                    <Suspense fallback={null}>
                      <HelpWidget />
                      <ChatAssistantWidget />
                    </Suspense>
                  </GlobalPresenceProvider>
                </InChatCallProvider>
              </ConversationSignalRProvider>
            </SidebarProvider>
          </WebViewGuard>
        </GlobalErrorBoundary>
        </ThemeProvider>
      </LanguageProvider>
    </Provider>
  )
}

export default App
