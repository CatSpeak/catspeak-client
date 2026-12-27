import { Suspense, lazy, useEffect } from "react"
import { Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router-dom"
import LandingPage from "@/features/landing/pages/LandingPage"
import { useAuth } from "@/features/auth"
import { getCommunityLang, getCommunityPath } from "@/shared/utils/navigation"
import { useRegisterNavigate } from "@/features/video-call/hooks/useNavigateRef"
import BottomRightStack from "@/shared/components/BottomRightStack"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import NavigationProgress from "@/shared/components/NavigationProgress"
import { TourGuideProvider, TourGuideManager } from "@/features/tour-guide"
import NProgress from "nprogress"
import AuthGuard from "@/shared/components/guards/AuthGuard"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"

const DesktopDownloadToast = lazy(
  () => import("@/features/desktop/components/DesktopDownloadToast"),
)
const DesktopUpdateBanner = lazy(
  () => import("@/features/desktop/components/DesktopUpdateBanner"),
)

const AiLevelAssessmentPage = lazy(
  () => import("@/features/ai-tutor/pages/LevelAssessmentPage"),
)
const PlacementTestPage = lazy(
  () => import("@/features/placement-test/pages/PlacementTestPage"),
)
const CommunityGuard = lazy(() =>
  import("@/shared/components").then((m) => ({ default: m.CommunityGuard })),
)

const LazyFallback = ({ fallback, showProgress = true }) => {
  useEffect(() => {
    if (!showProgress) return undefined
    NProgress.start()
    return () => {
      NProgress.done()
    }
  }, [showProgress])

  return (
    fallback || (
      <LoadingSpinner className="flex min-h-[320px] items-center justify-center" />
    )
  )
}

export const LazyRoute = ({ children, fallback, showProgress = true }) => (
  <Suspense
    fallback={<LazyFallback fallback={fallback} showProgress={showProgress} />}
  >
    {children}
  </Suspense>
)

export const RootLayout = () => {
  const navigate = useNavigate()
  const location = useLocation()
  useRegisterNavigate(navigate, location)
  const isDesktop = isCatspeakDesktop()
  return (
    <TourGuideProvider>
      <TourGuideManager />
      <NavigationProgress />
      <Outlet />
      <BottomRightStack />
      {isDesktop && (
        <Suspense fallback={null}>
          <DesktopDownloadToast />
          <DesktopUpdateBanner />
        </Suspense>
      )}
    </TourGuideProvider>
  )
}

export const RootRoute = () => {
  return <LandingPage />
}

/**
 * ISS-45: /login and /register are not separate screens. They send the visitor
 * back to "/" and ask MainLayout to open the matching auth modal, while
 * authenticated users are taken straight to the community.
 */
export const AuthRedirectRoute = ({ mode = "login" }) => {
  const { isAuthenticated } = useAuth()

  if (isAuthenticated === true) {
    return <Navigate to={getCommunityPath()} replace />
  }

  return (
    <Navigate to="/" state={{ requireLogin: true, authMode: mode }} replace />
  )
}

export const CommunityExploreRedirect = () => {
  const { pathname, search, hash } = useLocation()
  const lang = getCommunityLang()
  return <Navigate to={`/${lang}${pathname}${search}${hash}`} replace />
}

/**
 * Allows PayOS return hops from external OS browsers (`?client=desktop` or
 * `?client=app`) to render `PaymentResultPage` without a Web login session so
 * the browser can fire `{scheme}://payment-result` back to the authenticated
 * Desktop/Mobile app. Standard Web `/billing/result` remains behind `AuthGuard`.
 */
export const PaymentResultRouteGuard = ({ children }) => {
  const location = useLocation()
  const client = new URLSearchParams(location.search).get("client")
  if (client === "desktop" || client === "app") {
    return children
  }
  return <AuthGuard>{children}</AuthGuard>
}

export const AiLevelAssessmentRoute = () => {
  const { lang } = useParams()

  if (lang !== "zh") {
    return (
      <LazyRoute>
        <AiLevelAssessmentPage />
      </LazyRoute>
    )
  }

  return (
    <Suspense fallback={<LazyFallback />}>
      <CommunityGuard>
        <LazyRoute>
          <PlacementTestPage />
        </LazyRoute>
      </CommunityGuard>
    </Suspense>
  )
}
