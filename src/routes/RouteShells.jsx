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
import CampusShell from "@/features/video-call/lobby/CampusShell"
import NProgress from "nprogress"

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
  return (
    <TourGuideProvider>
      <TourGuideManager />
      <NavigationProgress />
      <CampusShell>
        <Outlet />
      </CampusShell>
      <BottomRightStack />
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

/**
 * Link cũ /workspace/vocabulary(-galaxy): Ngân hà từ vựng giờ nằm trong game.
 * Giữ nguyên query (vd. ?view=notebook).
 */
export const GalaxyRedirect = ({ view }) => {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  if (view) params.set("view", view)
  const query = params.toString()
  const to = `/${getCommunityLang()}/game/vocabulary-galaxy`
  return <Navigate to={query ? `${to}?${query}` : to} replace />
}
