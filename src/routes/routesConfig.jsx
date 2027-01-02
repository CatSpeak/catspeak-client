import { lazy } from "react"
import { MainLayout, VideoCallLayout } from "@layouts"
import ExploreCoursesPageSkeleton from "@/features/courses/components/ExploreCoursesPageSkeleton"
import StudentCourseDetailSkeleton from "@/features/courses/components/StudentCourseDetailSkeleton"
import CheckoutClassSkeleton from "@/features/billing/checkout-class/components/CheckoutClassSkeleton"
import VideoCallLoading from "@/features/video-call/components/VideoCallLoading"

// Guest Pages
const PolicyPage = lazy(() => import("@/features/auth/pages/PolicyPage"))
const ResetPasswordPage = lazy(
  () => import("@/features/auth/pages/ResetPasswordPage"),
)
const VerifyEmailPage = lazy(
  () => import("@/features/auth/pages/VerifyEmailPage"),
)
const UnsubscribePage = lazy(
  () => import("@/features/settings/pages/UnsubscribePage"),
)
const VideoCallRoom = lazy(
  () => import("@/features/video-call/pages/VideoCallRoom"),
)
const DesktopAuthHandoffPage = lazy(
  () => import("@/features/video-call/pages/DesktopAuthHandoffPage"),
)
const EgressRoomPage = lazy(
  () => import("@/features/video-call/pages/EgressRoomPage"),
)
const RoomLauncherGate = lazy(
  () => import("@/features/video-call/components/RoomLauncherGate"),
)
const QueuePage = lazy(() => import("@/features/queue/pages/QueuePage"))
const RoomsPage = lazy(() => import("@/features/rooms/pages/RoomsPage"))
const ContactPage = lazy(() => import("@/features/landing/pages/ContactPage"))

// Cat Speak Feature Pages
import CatSpeakLayout from "@/features/cat-speak/layouts/CatSpeakLayout"
const NewsPage = lazy(() => import("@/features/news/pages/NewsPage"))
const GlobalNewsPage = lazy(
  () => import("@/features/news/pages/GlobalNewsPage"),
)
const RecommendationsPage = lazy(
  () => import("@/features/news/pages/RecommendationsPage"),
)
const NewsDetailPage = lazy(
  () => import("@/features/news/pages/NewsDetailPage"),
)
const DiscoverPage = lazy(() => import("@/features/discover/DiscoverPage"))
const LettersPage = lazy(() => import("@/features/stories/pages/LettersPage.jsx"))
const SharedEventPage = lazy(
  () => import("@/features/calendar/pages/SharedEventPage"),
)
const SharedRecordingPage = lazy(
  () => import("@/features/recordings/pages/SharedRecordingPage"),
)
const CalendarPage = lazy(
  () => import("@/features/calendar/pages/CalendarPage"),
)
const CreateEventPage = lazy(
  () => import("@/features/calendar/pages/CreateEventPage"),
)
const GroupInvitePage = lazy(
  () => import("@/features/chat/pages/GroupInvitePage"),
)

// AI Tutor Feature Pages
import AiTutorLayout from "@/features/ai-tutor/layouts/AiTutorLayout"
// Nạp sẵn (không lazy): phải hiện được cả khi mất mạng không tải được module khác.
import AiFlashcardRouteError from "@/features/ai-tutor/components/flashcards/FlashcardRouteError"
const AiSpeakingRoomPage = lazy(
  () => import("@/features/ai-tutor/pages/SpeakingRoomPage"),
)
const SpeakingSessionPage = lazy(
  () => import("@/features/ai-tutor/pages/SpeakingSessionPage"),
)
const SpeakingResultPage = lazy(
  () => import("@/features/ai-tutor/pages/SpeakingResultPage"),
)
const SpeakingRoomFlowLayout = lazy(
  () => import("@/features/ai-tutor/layouts/SpeakingRoomFlowLayout"),
)
const AiSpeakingReportPage = lazy(
  () => import("@/features/ai-tutor/pages/SpeakingReportPage"),
)
const AiVocabularyNotebookPage = lazy(
  () => import("@/features/ai-tutor/pages/VocabularyNotebookPage"),
)
// TASK-AI-16: fc02 (phiên ôn) và fc03 (kết quả) của flashcard SRS
const AiFlashcardReviewPage = lazy(
  () => import("@/features/ai-tutor/pages/FlashcardReviewPage"),
)
const AiFlashcardResultPage = lazy(
  () => import("@/features/ai-tutor/pages/FlashcardResultPage"),
)
const AiDeckBrowsePage = lazy(
  () => import("@/features/ai-tutor/pages/DeckBrowsePage"),
)
const AiDeckListPage = lazy(
  () => import("@/features/ai-tutor/pages/DeckListPage"),
)
const AiAddFlashcardPage = lazy(
  () => import("@/features/ai-tutor/pages/AddFlashcardPage"),
)
const AiPronunciationPracticePage = lazy(
  () => import("@/features/ai-tutor/pages/PronunciationPracticePage"),
)
const AiFlashcardLayout = lazy(
  () => import("@/features/ai-tutor/layouts/FlashcardLayout"),
)
import { FEATURES } from "@/shared/config/featureFlags"
const VocabularyGalaxyPage = lazy(
  () => import("@/features/vocabulary-galaxy/pages/VocabularyGalaxyPage"),
)
const VocabularyPracticePage = lazy(
  () => import("@/features/vocabulary-practice/pages/VocabularyPracticePage"),
)
const AiHistoryProgressPage = lazy(
  () => import("@/features/ai-tutor/pages/HistoryProgressPage"),
)

// Cat Speak Game (sau cờ VITE_FF_LANG_GAME)
const CatGameShell = lazy(
  () => import("@/features/cat-game/layouts/CatGameShell"),
)
const CatGameLayout = lazy(
  () => import("@/features/cat-game/layouts/CatGameLayout"),
)
const CatGamePlayLayout = lazy(
  () => import("@/features/cat-game/layouts/CatGamePlayLayout"),
)
const GameHomePage = lazy(
  () => import("@/features/cat-game/pages/GameHomePage"),
)
const GameLearnPage = lazy(
  () => import("@/features/cat-game/pages/LearnPage")
)
const GamePathPage = lazy(
  () => import("@/features/cat-game/pages/PathPage")
)
const GameBooksPage = lazy(() => import("@/features/cat-game/pages/BooksPage"))
const GameBookPage = lazy(() => import("@/features/cat-game/pages/BookPage"))
const GameServerBookLessonPage = lazy(
  () => import("@/features/cat-game/pages/ServerBookLessonPage"),
)
const GameLessonWritingPage = lazy(() => import("@/features/cat-game/pages/LessonWritingPage"))
const GamePracticePage = lazy(() => import("@/features/cat-game/pages/PracticePage"))
const GameReviewBankPage = lazy(() => import("@/features/cat-game/pages/ReviewBankPage"))
const GameRadioPage = lazy(() => import("@/features/cat-game/pages/RadioPage"))
const GamePracticeSessionPage = lazy(() => import("@/features/cat-game/pages/PracticeSessionPage"))
const GamePlacementPage = lazy(() => import("@/features/cat-game/pages/PlacementPage"))
const GameCatPage = lazy(() => import("@/features/cat-game/pages/CatPage"))
const GameProgressPage = lazy(() => import("@/features/cat-game/pages/ProgressPage"))
const GamePassportPage = lazy(() => import("@/features/cat-game/pages/PassportPage"))
const GameWordGamePage = lazy(() => import("@/features/cat-game/pages/WordGamePage"))
const GameMinigamesPage = lazy(() => import("@/features/cat-game/pages/MinigamesPage"))
const GameSpellGamePage = lazy(() => import("@/features/cat-game/pages/SpellGamePage"))
const GameChainGamePage = lazy(() => import("@/features/cat-game/pages/ChainGamePage"))
const GameBombGamePage = lazy(() => import("@/features/cat-game/pages/BombGamePage"))
const GameBoardGamePage = lazy(() => import("@/features/cat-game/pages/BoardGamePage"))
const GameDrawGamePage = lazy(() => import("@/features/cat-game/pages/DrawGamePage"))
const GameEscapeGamePage = lazy(() => import("@/features/cat-game/pages/EscapeGamePage"))
const GameLostCatGamePage = lazy(() => import("@/features/cat-game/pages/LostCatGamePage"))
const GameShopPage = lazy(() => import("@/features/cat-game/pages/ShopPage"))
const GameProfilePage = lazy(() => import("@/features/cat-game/pages/ProfilePage"))
const GameWalletPage = lazy(() => import("@/features/cat-game/pages/WalletPage"))
const GameSettingsPage = lazy(() => import("@/features/cat-game/pages/SettingsPage"))
const GameGuidePage = lazy(() => import("@/features/cat-game/pages/GuidePage"))
const GameMissionsPage = lazy(() => import("@/features/cat-game/pages/MissionsPage"))
const GameMissionPlayPage = lazy(() => import("@/features/cat-game/pages/MissionPlayPage"))
const GameUnitNotebookPage = lazy(
  () => import("@/features/cat-game/pages/UnitNotebookPage"),
)
const GameLessonIntroPage = lazy(
  () => import("@/features/cat-game/pages/LessonIntroPage"),
)
const GamePathLessonPage = lazy(
  () => import("@/features/cat-game/pages/PathLessonPage"),
)
const GameJumpTestPage = lazy(
  () => import("@/features/cat-game/pages/JumpTestPage"),
)
const GameChallengePage = lazy(
  () => import("@/features/cat-game/pages/ChallengePage"),
)
const GameTopicsPage = lazy(
  () => import("@/features/cat-game/pages/TopicsPage"),
)
const GameTopicDetailPage = lazy(
  () => import("@/features/cat-game/pages/TopicDetailPage"),
)
const GameTopicLessonPage = lazy(
  () => import("@/features/cat-game/pages/TopicLessonPage"),
)
const GameAiScenariosPage = lazy(
  () => import("@/features/cat-game/pages/AiScenariosPage"),
)
const GameAiChatPage = lazy(
  () => import("@/features/cat-game/pages/AiChatPage"),
)
const GameWritingPage = lazy(
  () => import("@/features/cat-game/pages/WritingPage"),
)
const GameWritingPadPage = lazy(
  () => import("@/features/cat-game/pages/WritingPadPage"),
)
const GameExamListPage = lazy(
  () => import("@/features/cat-game/pages/ExamListPage"),
)
const GameExamLobbyPage = lazy(
  () => import("@/features/cat-game/pages/ExamLobbyPage"),
)
const GameExamRoomPage = lazy(
  () => import("@/features/cat-game/pages/ExamRoomPage"),
)
const GameServerExamRoomPage = lazy(
  () => import("@/features/cat-game/pages/ServerExamRoomPage"),
)
const GameServerSpeakingPage = lazy(
  () => import("@/features/cat-game/pages/ServerSpeakingPage"),
)
const GameModeRoute = lazy(() => import("@/features/cat-game/components/GameModeRoute"))
const LearnModeRoute = lazy(() => import("@/features/cat-game/components/LearnModeRoute"))

// Shared Pages
import { PageNotFound, ForbiddenPage, ComingSoonPage } from "@/shared/pages"

// User & Admin Pages

import UserPagesLayout from "@/features/user/layouts/UserPagesLayout"
// Language routing components
import LanguageLayout from "./LanguageLayout"
import CommissionPolicyRedirect from "@/features/policy/CommissionPolicyRedirect"
import {
  LazyRoute,
  RootLayout,
  RootRoute,
  AiLevelAssessmentRoute,
  AuthRedirectRoute,
  GalaxyRedirect,
} from "./RouteShells"
import RoomsListSkeleton from "@/features/rooms/components/RoomsListSkeleton"
import RoomsPageSkeleton from "@/features/rooms/components/RoomsPageSkeleton"
import WorkspaceRoomsPage from "@/features/rooms/pages/WorkspaceRoomsPage"

import SettingIndexRedirect from "./SettingIndexRedirect"
import VoucherDetailRedirect from "./VoucherDetailRedirect"
import { Navigate, redirect, useLocation } from "react-router-dom"
import { getCommunityLang } from "@/shared/utils/navigation"
import { AuthGuard, CommunityGuard, RoleGuard } from "@/shared/components"
import RouteErrorBoundary from "@/shared/components/RouteErrorBoundary"
import WorkspaceGuestGate from "@/features/navigation/components/WorkspaceGuestGate"

import WorkspaceCourseRedirect from "@/features/courses/components/WorkspaceCourseRedirect"
import ClassroomAccessGuard from "@/features/courses/components/ClassroomAccessGuard"
const WebsitePage = lazy(() =>
  import("@/features/websites").then((m) => ({ default: m.WebsitePage })),
)
const ResourcesHubPage = lazy(() =>
  import("@/features/websites").then((m) => ({ default: m.ResourcesHubPage })),
)
const BulletinBoardPage = lazy(
  () =>
    import("@/features/courses/components/lecture-hall/pages/BulletinBoardPage"),
)
const PostDetailPage = lazy(
  () =>
    import("@/features/courses/components/lecture-hall/pages/PostDetailPage"),
)
const CreatePostPage = lazy(
  () =>
    import("@/features/courses/components/lecture-hall/pages/CreatePostPage"),
)
const LinkYoutubePage = lazy(
  () =>
    import("@/features/courses/components/lecture-hall/pages/LinkYoutubePage"),
)
const WorkspaceEventsPage = lazy(
  () => import("@/features/calendar/pages/WorkspaceEventsPage"),
)

import ProfilePageSkeleton from "@/features/profile/components/ProfilePageSkeleton"
import LegacyProfileRedirect from "./LegacyProfileRedirect"
const PlacementSessionPage = lazy(
  () => import("@/features/placement-test/pages/PlacementSessionPage"),
)
const PlacementScoringPage = lazy(
  () => import("@/features/placement-test/pages/PlacementScoringPage"),
)
const PlacementResultPage = lazy(
  () => import("@/features/placement-test/pages/PlacementResultPage"),
)
const PlacementProfilePage = lazy(
  () => import("@/features/placement-test/pages/PlacementProfilePage"),
)
const ProfilePage = lazy(() => import("@/features/profile/pages/ProfilePage"))
const AccountInfoPage = lazy(
  () => import("@/features/settings/pages/AccountInfoPage"),
)
const RecordingsPage = lazy(
  () => import("@/features/recordings/pages/RecordingsPage"),
)
const WorkspaceLayout = lazy(
  () => import("@/features/workspace/layouts/WorkspaceLayout"),
)
const InstructorPage = lazy(
  () => import("@/features/user/pages/InstructorPage"),
)
const OrganizationPage = lazy(
  () => import("@/features/user/pages/OrganizationPage"),
)
const SystemSettingsPage = lazy(
  () => import("@/features/settings/pages/SystemSettingsPage"),
)

const ReelsPage = lazy(() => import("@/features/reels/ReelsPage"))
const ChatPage = lazy(() => import("@/features/chat/pages/ChatPage"))
const HelpCenterPage = lazy(
  () => import("@/features/help/pages/HelpCenterPage"),
)
const CommissionPolicyPage = lazy(
  () => import("@/features/policy/pages/CommissionPolicyPage"),
)
const ReelDetailPage = lazy(
  () => import("@/features/reels/pages/ReelDetailPage"),
)
const WorkspaceReelsPage = lazy(
  () => import("@/features/reels/pages/WorkspaceReelsPage"),
)
const WorkspaceReelDetailPage = lazy(
  () => import("@/features/reels/pages/WorkspaceReelDetailPage"),
)
const BillingFeature = lazy(() => import("@/features/billing/index.jsx"))
const RefundHistoryPage = lazy(
  () => import("@/features/refunds/pages/RefundHistoryPage.jsx"),
)
const MyLearningPage = lazy(
  () => import("@/features/courses/pages/MyLearningPage"),
)
const PaymentResultPage = lazy(
  () => import("@/features/billing/pages/PaymentResultPage.jsx"),
)
const PricingPage = lazy(
  () => import("@/features/billing/pages/PricingPage.jsx"),
)
const CheckoutPage = lazy(
  () => import("@/features/billing/pages/CheckoutPage.jsx"),
)
const CheckoutClassPage = lazy(
  () => import("@/features/billing/pages/CheckoutClassPage.jsx"),
)
const MyCoursesPage = lazy(
  () => import("@/features/courses/pages/MyCoursesPage"),
)
const ExploreCoursesPage = lazy(
  () => import("@/features/courses/pages/ExploreCoursesPage"),
)
const TeacherPublicProfilePage = lazy(
  () => import("@/features/courses/pages/TeacherPublicProfilePage"),
)
const TeacherCompetencyPage = lazy(
  () => import("@/features/courses/pages/TeacherCompetencyPage"),
)
const CreateCoursePage = lazy(
  () => import("@/features/courses/pages/CreateCoursePage"),
)
const AllCoursesPage = lazy(
  () => import("@/features/courses/pages/AllCoursesPage"),
)
const MyClassesPage = lazy(
  () => import("@/features/courses/pages/MyClassesPage"),
)
const WorkspaceAnalyticsPage = lazy(
  () => import("@/features/courses/components/WorkspaceAnalyticsPage"),
)
const TrustScorePage = lazy(
  () => import("@/features/workspace/pages/TrustScorePage"),
)
const ClassAnalyticsDetailPage = lazy(
  () => import("@/features/courses/pages/ClassAnalyticsDetailPage"),
)
const StudentAnalyticsDetailPage = lazy(
  () => import("@/features/courses/pages/StudentAnalyticsDetailPage"),
)
const SessionAnalyticsDetailPage = lazy(
  () => import("@/features/courses/pages/SessionAnalyticsDetailPage"),
)
const WorkspaceDashboardPage = lazy(
  () => import("@/features/courses/components/WorkspaceDashboardPage"),
)
const WorkspaceDashboardRouter = lazy(
  () =>
    import("@/features/workspace/components/learner-dashboard/WorkspaceDashboardRouter"),
)
const LearnerDashboardPage = lazy(
  () =>
    import("@/features/workspace/components/learner-dashboard/LearnerDashboardPage"),
)
const CreateVoucherPage = lazy(
  () => import("@/features/vouchers/pages/CreateVoucherPage"),
)
const VoucherDetailPage = lazy(
  () => import("@/features/vouchers/pages/VoucherDetailPage"),
)
const TeacherVouchersPage = lazy(
  () => import("@/features/vouchers/pages/TeacherVouchersPage"),
)
const PointsAndOffersPage = lazy(
  () => import("@/features/points-and-offers/pages/PointsAndOffersPage"),
)
// Named distinctly from the teacher voucher detail page above.
const OfferVoucherDetailPage = lazy(
  () => import("@/features/points-and-offers/pages/VoucherDetailPage"),
)
const TeachingTasksPage = lazy(
  () => import("@/features/calendar/pages/TeachingTasksPage"),
)
const AllTeachingTasksPage = lazy(
  () => import("@/features/courses/pages/AllTeachingTasksPage"),
)
const AllClassesPage = lazy(
  () => import("@/features/courses/pages/AllClassesPage"),
)
const CreateClassPage = lazy(
  () => import("@/features/courses/pages/CreateClassPage"),
)
const ClassDetailPage = lazy(
  () => import("@/features/courses/pages/ClassDetailPage"),
)
const CourseDetailPage = lazy(
  () => import("@/features/courses/pages/CourseDetailPage"),
)
const StudentClassDetailPage = lazy(
  () => import("@/features/courses/pages/StudentClassDetailPage"),
)
const StudentCourseDetailPage = lazy(
  () => import("@/features/courses/pages/StudentCourseDetailPage"),
)
const PublicClassDetailPage = lazy(
  () => import("@/features/courses/pages/PublicClassDetailPage"),
)
const CreateAssignmentPage = lazy(
  () => import("@/features/courses/pages/CreateAssignmentPage"),
)

const CreateExamPage = lazy(
  () => import("@/features/courses/pages/CreateExamPage"),
)
const TeachingMaterialPage = lazy(
  () => import("@/features/materials/pages/TeachingMaterialPage"),
)
const SharedMaterialRedirectPage = lazy(
  () => import("@/features/materials/pages/SharedMaterialRedirectPage"),
)
const StudentTakeQuizView = lazy(
  () => import("@/features/courses/components/grading/StudentTakeQuizView"),
)
const ReviewClassPage = lazy(
  () => import("@/features/courses/pages/ReviewClassPage"),
)
const ReviewTeacherPage = lazy(
  () => import("@/features/courses/pages/ReviewTeacherPage"),
)
const VocabularyNotebookPage = lazy(
  () => import("@/features/interactive-script/pages/VocabularyNotebookPage"),
)
const LearningPathCalendarPage = lazy(
  () => import("@/features/learning-path/pages/LearningPathCalendarPage"),
)

// `/:lang/workspace/rooms` is a legacy language-prefixed alias for the
// workspace rooms page. Only the four supported locales redirect; any other
// `:lang` (e.g. `/xx/workspace/rooms`) must still render a 404 (RC-10).
const WORKSPACE_ROOMS_LANGS = new Set(["vi", "en", "ja", "zh"])

export const workspaceRoomsLangLoader = ({ params } = {}) => {
  const lang = String(params?.lang || "")
  if (!WORKSPACE_ROOMS_LANGS.has(lang)) return null
  return redirect("/workspace/rooms")
}

const CommunityExploreRedirect = () => {
  const { pathname, search, hash } = useLocation()
  const lang = getCommunityLang()
  return <Navigate to={`/${lang}${pathname}${search}${hash}`} replace />
}

const routesConfig = [
  {
    // Root wrapper — registers navigate for global PiP provider
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      // Public desktop auth handoff. Kept outside the language-prefixed
      // routes so `/:lang/*` can never swallow it and no AuthGuard runs
      // before the one-time code is exchanged.
      {
        path: "/desktop/handoff",
        element: (
          <LazyRoute>
            <DesktopAuthHandoffPage />
          </LazyRoute>
        ),
      },
      // Headless LiveKit Egress web template (outside MainLayout/LanguageLayout/AuthGuard).
      {
        path: "/egress/room",
        element: (
          <LazyRoute>
            <EgressRoomPage />
          </LazyRoute>
        ),
      },
      // Main layout routes (no language prefix)
      {
        path: "/",
        element: <MainLayout />,
        children: [
          {
            index: true,
            element: <RootRoute />,
          },
          {
            path: "login",
            element: <AuthRedirectRoute mode="login" />,
          },
          {
            path: "register",
            element: <AuthRedirectRoute mode="register" />,
          },
          {
            path: "reset-password",
            element: (
              <LazyRoute>
                <ResetPasswordPage />
              </LazyRoute>
            ),
          },
          {
            path: "verify-email",
            element: (
              <LazyRoute>
                <VerifyEmailPage />
              </LazyRoute>
            ),
          },
          {
            path: "unsubscribe",
            element: (
              <LazyRoute>
                <UnsubscribePage />
              </LazyRoute>
            ),
          },
          {
            path: "contact",
            element: (
              <LazyRoute>
                <ContactPage />
              </LazyRoute>
            ),
          },
          {
            path: "shared-material/:token",
            element: (
              <LazyRoute>
                <SharedMaterialRedirectPage />
              </LazyRoute>
            ),
          },
          {
            path: "checkout",
            element: (
              <AuthGuard>
                <LazyRoute>
                  <CheckoutPage />
                </LazyRoute>
              </AuthGuard>
            ),
          },
          {
            path: "points-and-offers",
            element: <Navigate to="/workspace/points-and-offers" replace />,
          },
          {
            path: "points-and-offers/:templateId",
            element: <VoucherDetailRedirect />,
          },
          {
            path: "explore-courses",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore/teachers/:slugOrId",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore-courses/teachers/:slugOrId",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore/teachers/:slugOrId/competency",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore-courses/teachers/:slugOrId/competency",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore-courses/details/:id",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore-courses/class/:id",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "explore-courses/class/:id/checkout",
            element: <CommunityExploreRedirect />,
          },
          {
            path: "resources",
            element: (
              <LazyRoute>
                <ResourcesHubPage />
              </LazyRoute>
            ),
          },
          {
            path: "resources/:id",
            element: (
              <LazyRoute>
                <WebsitePage />
              </LazyRoute>
            ),
          },
          {
            path: "help",
            element: (
              <LazyRoute>
                <HelpCenterPage />
              </LazyRoute>
            ),
          },
          { path: "*", element: <PageNotFound /> },
        ],
      },

      // Language-prefixed explore-courses routes
      {
        path: "/:lang",
        element: <LanguageLayout />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                path: "explore-courses",
                element: (
                  <LazyRoute fallback={<ExploreCoursesPageSkeleton />}>
                    <ExploreCoursesPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore/teachers/:slugOrId",
                element: (
                  <LazyRoute>
                    <TeacherPublicProfilePage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/teachers/:slugOrId",
                element: (
                  <LazyRoute>
                    <TeacherPublicProfilePage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore/teachers/:slugOrId/competency",
                element: (
                  <LazyRoute>
                    <TeacherCompetencyPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/teachers/:slugOrId/competency",
                element: (
                  <LazyRoute>
                    <TeacherCompetencyPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/details/:id",
                element: (
                  <LazyRoute fallback={<StudentCourseDetailSkeleton />}>
                    <StudentCourseDetailPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/class/:id",
                element: (
                  <LazyRoute fallback={<StudentCourseDetailSkeleton isClass />}>
                    <PublicClassDetailPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/class/:id/checkout",
                element: (
                  <AuthGuard>
                    <LazyRoute fallback={<CheckoutClassSkeleton />}>
                      <CheckoutClassPage />
                    </LazyRoute>
                  </AuthGuard>
                ),
              },
            ],
          },
        ],
      },

      // Language-prefixed community route
      {
        path: "/:lang/community",
        element: <LanguageLayout />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                index: true,
                element: (
                  <LazyRoute fallback={<RoomsPageSkeleton />}>
                    <RoomsPage />
                  </LazyRoute>
                ),
              },
              { path: "*", element: <PageNotFound /> },
            ],
          },
        ],
      },

      // Language-prefixed cat-speak routes
      {
        path: "/:lang/cat-speak",
        element: <LanguageLayout />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                element: <CatSpeakLayout />,
                children: [
                  {
                    index: true,
                    element: <Navigate to="news" replace />,
                  },
                  {
                    path: "news",
                    element: (
                      <LazyRoute>
                        <NewsPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "global-news",
                    element: (
                      <LazyRoute>
                        <GlobalNewsPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "recommendations",
                    element: (
                      <LazyRoute>
                        <RecommendationsPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "news/:slug",
                    element: (
                      <LazyRoute>
                        <NewsDetailPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "discover",
                    element: (
                      <LazyRoute>
                        <DiscoverPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "reels",
                    element: (
                      <LazyRoute>
                        <ReelsPage />
                      </LazyRoute>
                    ),
                    children: [
                      {
                        path: ":id",
                        element: (
                          <LazyRoute>
                            <ReelDetailPage />
                          </LazyRoute>
                        ),
                      },
                    ],
                  },
                  {
                    path: "letters",
                    element: (
                      <LazyRoute>
                        <LettersPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "calendar",
                    element: (
                      <LazyRoute>
                        <CalendarPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "calendar/create",
                    element: (
                      <AuthGuard>
                        <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                          <LazyRoute>
                            <CreateEventPage />
                          </LazyRoute>
                        </RoleGuard>
                      </AuthGuard>
                    ),
                  },
                  {
                    path: "learning-path",
                    element: (
                      <LazyRoute>
                        <LearningPathCalendarPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "placement-test",
                    element: (
                      <Navigate to="/zh/ai-tutor/level-assessment" replace />
                    ),
                  },
                  { path: "*", element: <PageNotFound /> },
                ],
              },
            ],
          },
        ],
      },

      // Language-prefixed ai-tutor routes
      {
        path: "/:lang/ai-tutor",
        element: <LanguageLayout />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                element: <AiTutorLayout />,
                children: [
                  {
                    index: true,
                    element: <Navigate to="learning-path" replace />,
                  },
                  {
                    path: "level-assessment",
                    element: <AiLevelAssessmentRoute />,
                  },
                  {
                    path: "level-assessment/session",
                    element: (
                      <CommunityGuard>
                        <AuthGuard>
                          <LazyRoute>
                            <PlacementSessionPage />
                          </LazyRoute>
                        </AuthGuard>
                      </CommunityGuard>
                    ),
                  },
                  {
                    path: "level-assessment/scoring",
                    element: (
                      <CommunityGuard>
                        <AuthGuard>
                          <LazyRoute>
                            <PlacementScoringPage />
                          </LazyRoute>
                        </AuthGuard>
                      </CommunityGuard>
                    ),
                  },
                  {
                    path: "level-assessment/result",
                    element: (
                      <CommunityGuard>
                        <AuthGuard>
                          <LazyRoute>
                            <PlacementResultPage />
                          </LazyRoute>
                        </AuthGuard>
                      </CommunityGuard>
                    ),
                  },
                  {
                    path: "level-assessment/profile",
                    element: (
                      <CommunityGuard>
                        <AuthGuard>
                          <LazyRoute>
                            <PlacementProfilePage />
                          </LazyRoute>
                        </AuthGuard>
                      </CommunityGuard>
                    ),
                  },
                  {
                    path: "learning-path",
                    element: (
                      <LazyRoute>
                        <LearningPathCalendarPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "speaking-room",
                    element: (
                      <LazyRoute>
                        <SpeakingRoomFlowLayout />
                      </LazyRoute>
                    ),
                    children: [
                      {
                        index: true,
                        element: (
                          <LazyRoute>
                            <AiSpeakingRoomPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "sessions/:sessionId",
                        element: (
                          <LazyRoute>
                            <SpeakingSessionPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "sessions/:sessionId/result",
                        element: (
                          <LazyRoute>
                            <SpeakingResultPage />
                          </LazyRoute>
                        ),
                      },
                    ],
                  },
                  {
                    // TASK-AI-15: ss10 → ss11 (+ ss12, ss13) của một buổi nói
                    path: "speaking-room/report/:sessionId",
                    element: (
                      <LazyRoute>
                        <AiSpeakingReportPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    // TASK-AI-16: Sổ tay từ vựng (flashcard). Cho phép xem tổng quan sổ thẻ,
                    // chặn AuthGuard ở các hành động ôn bài, thêm thẻ, phát âm.
                    path: "vocabulary-notebook",
                    element: (
                      <LazyRoute>
                        <AiFlashcardLayout />
                      </LazyRoute>
                    ),
                    errorElement: <AiFlashcardRouteError />,
                    children: [
                      {
                        index: true,
                        element: (
                          <LazyRoute>
                            <AiVocabularyNotebookPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "review",
                        element: (
                          <AuthGuard>
                            <LazyRoute>
                              <AiFlashcardReviewPage />
                            </LazyRoute>
                          </AuthGuard>
                        ),
                      },
                      {
                        path: "review/:sessionId/result",
                        element: (
                          <AuthGuard>
                            <LazyRoute>
                              <AiFlashcardResultPage />
                            </LazyRoute>
                          </AuthGuard>
                        ),
                      },
                      {
                        path: "decks",
                        element: (
                          <LazyRoute>
                            <AiDeckListPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "decks/:deckId",
                        element: (
                          <LazyRoute>
                            <AiDeckBrowsePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "add",
                        element: (
                          <AuthGuard>
                            <LazyRoute>
                              <AiAddFlashcardPage />
                            </LazyRoute>
                          </AuthGuard>
                        ),
                      },
                      {
                        path: "practice",
                        element: (
                          <AuthGuard>
                            <LazyRoute>
                              <AiPronunciationPracticePage />
                            </LazyRoute>
                          </AuthGuard>
                        ),
                      },
                    ],
                  },
                  {
                    path: "history-progress",
                    element: (
                      <LazyRoute>
                        <AiHistoryProgressPage />
                      </LazyRoute>
                    ),
                  },
                  { path: "*", element: <PageNotFound /> },
                ],
              },
            ],
          },
        ],
      },
      // Cat Speak Game: CatGameShell giữ state game chung cho trang có khung và màn toàn màn hình.
      {
        path: "/:lang/game",
        element: <LanguageLayout />,
        children: [
          {
            element: (
              <LazyRoute>
                <CatGameShell />
              </LazyRoute>
            ),
            children: [
              {
                element: <MainLayout />,
                children: [
                  {
                    element: (
                      <LazyRoute>
                        <CatGameLayout />
                      </LazyRoute>
                    ),
                    // Mỗi tab là một route ngang hàng (/game/home, /game/learn…) để mục đang chọn
                    // trên sidebar tính đúng bằng so khớp tiền tố sẵn có.
                    // handle.gameRail: trang hub, có cột phải từ xl. handle.railCat: false khi trang đã có mèo lớn.
                    children: [
                      { 
                        index: true, 
                        element: 
                          <Navigate to="home" replace /> 
                      },
                      {
                        path: "home",
                        handle: { gameRail: true, railCat: false , noBottomPadding: true},
                        element: (
                          <LazyRoute>
                            <GameHomePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn",
                        handle: { gameRail: true , noBottomPadding: true},
                        element: (
                          <LazyRoute>
                            <GameLearnPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "practice",
                        handle: { gameRail: true, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GamePracticePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "practice/review",
                        handle: { gameRail: true, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameReviewBankPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "practice/radio",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="practice"><GameRadioPage /></GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "cat",
                        handle: { gameRail: true, railCat: false, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="home"><GameCatPage /></GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "practice/missions",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="practice"><GameMissionsPage /></GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "shop",
                        handle: { gameRail: true, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="home"><GameShopPage /></GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "profile",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameProfilePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "wallet",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameWalletPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "settings",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameSettingsPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "guide",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameGuidePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "progress",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameProgressPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "progress/passport",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GamePassportPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigames",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameMinigamesPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/path",
                        handle: { noBottomPadding: true},
                        element: (
                          <LazyRoute>
                            <GamePathPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/path/:level",
                        handle: { noBottomPadding: true},
                        element: (
                          <LazyRoute>
                            <GamePathPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/path/:level/:unit/notebook",
                        handle: { noBottomPadding: true},
                        element: (
                          <LazyRoute>
                            <GameUnitNotebookPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/path/:level/:unit/:lesson",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <GameLessonIntroPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/books",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="books">
                              <GameBooksPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/books-server/:bookId/:lessonNo",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="books">
                              <GameModeRoute mode="server" to="learn/books"><GameServerBookLessonPage /></GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/books/:bookId",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="books">
                              <GameModeRoute mode="local" to="learn/books"><GameBookPage /></GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/books/:bookId/:level/:unit",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="books">
                              <GameModeRoute mode="local" to="learn/books"><GameUnitNotebookPage /></GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/books/:bookId/:level/:unit/:lesson",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="books">
                              <GameModeRoute mode="local" to="learn/books"><GameLessonIntroPage /></GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/books/:bookId/:level/:unit/write/:index",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="books">
                              <GameModeRoute mode="local" to="learn/books"><GameLessonWritingPage /></GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/topics",
                        handle: { gameRail: true, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="topics">
                              <GameTopicsPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/topics/:topicId",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="topics">
                              <GameTopicDetailPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/ai",
                        handle: { gameRail: true, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="ai">
                              <GameAiScenariosPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/writing",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="writing">
                              <GameWritingPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/writing/:setId/:index",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="writing">
                              <GameWritingPadPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/exam",
                        handle: { gameRail: true, noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="exam">
                              <GameExamListPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learn/exam/:examId",
                        handle: { noBottomPadding: true },
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="exam">
                              <GameModeRoute mode="local" to="learn/exam">
                                <GameExamLobbyPage />
                              </GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      { path: "*", element: <PageNotFound /> },
                    ],
                  },
                  // Ngân hà từ vựng thuộc menu game: chung khung với các trang game
                  // để chuyển qua lại không dựng lại sidebar; không dùng khung CatGameLayout.
                  ...(FEATURES.vocabGalaxy
                    ? [
                        {
                          path: "vocabulary-galaxy",
                          handle: { noBottomPadding: true },
                          element: (
                            <RoleGuard
                              allowedRoles={["Student"]}
                              fallbackMode="notFound"
                            >
                              <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-x-clip bg-primaryBg dark:bg-[#0F0F0F]">
                                <LazyRoute>
                                  <VocabularyGalaxyPage />
                                </LazyRoute>
                              </div>
                            </RoleGuard>
                          ),
                        },
                      ]
                    : []),
                ],
              },
              {
                // Làm bài, chat AI, phòng thi: toàn màn hình, không header, sidebar, footer.
                path: "play",
                element: (
                  <MainLayout
                    showHeader={false}
                    showSidebar={false}
                    showFooter={false}
                  />
                ),
                handle: { noBottomPadding: true , flush: true },
                children: [
                  {
                    element: (
                      <LazyRoute>
                        <CatGamePlayLayout />
                      </LazyRoute>
                    ),
                    children: [
                      {
                        path: "path/:level/:unit/:lesson",
                        element: (
                          <LazyRoute>
                            <GamePathLessonPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "placement",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="server" to="learn/path"><GamePlacementPage /></GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "practice/:mode",
                        element: (
                          <LazyRoute>
                            <GamePracticeSessionPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/word",
                        element: (
                          <LazyRoute>
                            <GameWordGamePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/spell",
                        element: (
                          <LazyRoute>
                            <GameSpellGamePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/chain",
                        element: (
                          <LazyRoute>
                            <GameChainGamePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/bomb",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="minigames">
                              <GameBombGamePage />
                            </GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/board",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="minigames">
                              <GameBoardGamePage />
                            </GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/draw",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="minigames">
                              <GameDrawGamePage />
                            </GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "mission/:missionId",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="practice">
                              <GameMissionPlayPage />
                            </GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/escape",
                        element: (
                          <LazyRoute>
                            <GameEscapeGamePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "minigame/lost",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="server" to="minigames"><GameLostCatGamePage /></GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "book/:bookId/:level/:unit/:lesson",
                        element: (
                          <LazyRoute>
                            <GameModeRoute mode="local" to="learn/books">
                              <GamePathLessonPage />
                            </GameModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "jump/:level/:unit",
                        element: (
                          <LazyRoute>
                            <GameJumpTestPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "challenge/:level",
                        element: (
                          <LazyRoute>
                            <GameChallengePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "topics/:topicId/:lesson",
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="topics">
                              <GameTopicLessonPage />
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "ai/:scenarioId",
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="ai">
                              <GameModeRoute mode="local" to="learn/ai">
                                <GameAiChatPage />
                              </GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "exam/:examId",
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="exam">
                              <GameModeRoute mode="local" to="learn/exam">
                                <GameExamRoomPage />
                              </GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "exam-server/:examId/:setNo",
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="exam">
                              <GameModeRoute mode="server" to="learn/exam">
                                <GameServerExamRoomPage />
                                </GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "ai-server/:scenarioId",
                        element: (
                          <LazyRoute>
                            <LearnModeRoute mode="ai">
                              <GameModeRoute mode="server" to="learn/ai">
                                <GameServerSpeakingPage />
                              </GameModeRoute>
                            </LearnModeRoute>
                          </LazyRoute>
                        ),
                      },
                      { path: "*", element: <PageNotFound /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      // Language-prefixed learning-path route (backward compatibility)
      {
        path: "/:lang/learning-path",
        element: <LanguageLayout />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                element: <CatSpeakLayout />,
                children: [
                  {
                    index: true,
                    element: (
                      <LazyRoute>
                        <LearningPathCalendarPage />
                      </LazyRoute>
                    ),
                  },
                ],
              },
              { path: "*", element: <PageNotFound /> },
            ],
          },
        ],
      },

      // Language-prefixed pricing redirect
      {
        path: "/:lang/pricing",
        element: <Navigate to="/pricing" replace />,
      },

      // Language-prefixed workspace rooms alias → canonical workspace route.
      {
        path: "/:lang/workspace/rooms",
        loader: workspaceRoomsLangLoader,
        element: <PageNotFound />,
      },

      // Language-prefixed video call route
      {
        path: "/:lang/meet",
        element: <LanguageLayout />,
        children: [
          {
            element: <VideoCallLayout />,
            children: [
              {
                path: ":id",
                element: (
                  <AuthGuard>
                    <LazyRoute
                      fallback={<VideoCallLoading />}
                      showProgress={false}
                    >
                      <RoomLauncherGate>
                        <VideoCallRoom />
                      </RoomLauncherGate>
                    </LazyRoute>
                  </AuthGuard>
                ),
              },
              { path: "*", element: <PageNotFound /> },
            ],
          },
        ],
      },

      {
        path: "/policy",
        element: (
          <LazyRoute>
            <PolicyPage />
          </LazyRoute>
        ),
      },
      // Public commission policy: accessible both logged-in and logged-out
      // without leaving the class creation form (opens in a new tab).
      {
        path: "/commission-policy",
        element: <CommissionPolicyRedirect />,
      },
      {
        path: "/:lang/commission-policy",
        element: <LanguageLayout />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                index: true,
                element: (
                  <LazyRoute>
                    <CommissionPolicyPage />
                  </LazyRoute>
                ),
              },
              { path: "*", element: <PageNotFound /> },
            ],
          },
        ],
      },
      {
        element: (
          <AuthGuard>
            <MainLayout />
          </AuthGuard>
        ),
        children: [
          {
            path: "app",
            element: <Navigate to="/workspace/dashboard" replace />,
          },
          {
            path: "app/*",
            element: <Navigate to="/workspace/dashboard" replace />,
          },
        ],
      },
      {
        path: "/workspace/courses/class/:classId/quiz/:quizId/take",
        element: (
          <AuthGuard>
            <ClassroomAccessGuard>
              <LazyRoute>
                <StudentTakeQuizView />
              </LazyRoute>
            </ClassroomAccessGuard>
          </AuthGuard>
        ),
      },
      // Workspace routes
      {
        path: "/workspace",
        element: <MainLayout showFooter={false} />,
        children: [
          {
            element: <WorkspaceLayout />,
            children: [
              {
                index: true,
                element: <WorkspaceCourseRedirect />,
              },

              // ── Public discovery routes ────────────────────────────────
              {
                path: "explore-courses",
                element: (
                  <LazyRoute fallback={<ExploreCoursesPageSkeleton />}>
                    <ExploreCoursesPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore/teachers/:slugOrId",
                element: (
                  <LazyRoute>
                    <TeacherPublicProfilePage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/teachers/:slugOrId",
                element: (
                  <LazyRoute>
                    <TeacherPublicProfilePage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore/teachers/:slugOrId/competency",
                element: (
                  <LazyRoute>
                    <TeacherCompetencyPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/teachers/:slugOrId/competency",
                element: (
                  <LazyRoute>
                    <TeacherCompetencyPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/details/:id",
                element: (
                  <LazyRoute fallback={<StudentCourseDetailSkeleton isWorkspace />}>
                    <StudentCourseDetailPage />
                  </LazyRoute>
                ),
              },
              {
                path: "explore-courses/class/:id",
                element: (
                  <LazyRoute fallback={<StudentCourseDetailSkeleton isWorkspace isClass />}>
                    <PublicClassDetailPage />
                  </LazyRoute>
                ),
              },

              // ── Guest-gated personal routes ────────────────────────────
              {
                path: "profile/:accountId?",
                element: (
                  <WorkspaceGuestGate feature="profile">
                    <LazyRoute fallback={<ProfilePageSkeleton />}>
                      <ProfilePage />
                    </LazyRoute>
                  </WorkspaceGuestGate>
                ),
              },
              {
                path: "learning",
                element: (
                  <WorkspaceGuestGate feature="learning">
                    <LazyRoute>
                      <MyLearningPage />
                    </LazyRoute>
                  </WorkspaceGuestGate>
                ),
              },
              {
                path: "vocabulary",
                element: FEATURES.vocabGalaxy ? (
                  <GalaxyRedirect view="notebook" />
                ) : (
                  <WorkspaceGuestGate feature="vocabulary">
                    <LazyRoute>
                      <VocabularyNotebookPage />
                    </LazyRoute>
                  </WorkspaceGuestGate>
                ),
              },
              ...(FEATURES.vocabGalaxy
                ? [
                    {
                      // Link cũ: trang đã chuyển sang /:lang/game/vocabulary-galaxy.
                      path: "vocabulary-galaxy",
                      element: <GalaxyRedirect />,
                    },
                  ]
                : []),
              ...(FEATURES.vocabPractice
                ? [
                    {
                      path: "vocabulary-practice",
                      element: (
                        <WorkspaceGuestGate feature="vocabulary">
                          <LazyRoute>
                            <VocabularyPracticePage />
                          </LazyRoute>
                        </WorkspaceGuestGate>
                      ),
                    },
                  ]
                : []),
              {
                path: "my-calendar",
                element: (
                  <Navigate to="/workspace/events?view=calendar" replace />
                ),
              },
              {
                path: "schedule",
                element: (
                  <Navigate
                    to="/workspace/events?view=calendar&preset=teaching"
                    replace
                  />
                ),
              },
              {
                path: "courses/schedule",
                element: (
                  <Navigate
                    to="/workspace/events?view=calendar&preset=teaching"
                    replace
                  />
                ),
              },
              // ── My Events hub: personal events for Students and Teachers ──
              {
                path: "events",
                element: (
                  <WorkspaceGuestGate feature="myEvents">
                    <LazyRoute>
                      <WorkspaceEventsPage />
                    </LazyRoute>
                  </WorkspaceGuestGate>
                ),
              },
              {
                path: "rooms",
                handle: { flush: true, noBottomPadding: true },
                element: (
                  <WorkspaceGuestGate
                    feature="rooms"
                    loadingFallback={
                      <div className="px-4 py-4">
                        <RoomsListSkeleton />
                      </div>
                    }
                  >
                    <WorkspaceRoomsPage />
                  </WorkspaceGuestGate>
                ),
              },
              {
                path: "recordings",
                handle: { flush: true, noBottomPadding: true },
                element: (
                  <WorkspaceGuestGate feature="recordings">
                    <RecordingsPage />
                  </WorkspaceGuestGate>
                ),
              },
              {
                path: "reels",
                element: (
                  <WorkspaceGuestGate feature="reels">
                    <LazyRoute>
                      <WorkspaceReelsPage />
                    </LazyRoute>
                  </WorkspaceGuestGate>
                ),
                children: [
                  {
                    path: ":id",
                    element: (
                      <LazyRoute>
                        <WorkspaceReelDetailPage />
                      </LazyRoute>
                    ),
                  },
                ],
              },
              {
                path: "points-and-offers",
                element: (
                  <LazyRoute>
                    <PointsAndOffersPage />
                  </LazyRoute>
                ),
              },
              {
                path: "points-and-offers/:templateId",
                element: (
                  <LazyRoute>
                    <OfferVoucherDetailPage />
                  </LazyRoute>
                ),
              },
              {
                path: "bonus-points",
                element: <Navigate to="/workspace/points-and-offers" replace />,
              },
              {
                path: "voucher-exchange",
                element: <Navigate to="/workspace/points-and-offers" replace />,
              },

              { path: "*", element: <PageNotFound /> },
            ],
          },

          // ── Authenticated, sensitive and role-protected routes ─────
          {
            element: (
              <AuthGuard>
                <WorkspaceLayout />
              </AuthGuard>
            ),
            children: [
                  {
                    path: "explore-courses/class/:id/checkout",
                    element: (
                      <LazyRoute fallback={<CheckoutClassSkeleton isWorkspace />}>
                        <CheckoutClassPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "courses",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <MyCoursesPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "classes",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <MyClassesPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "classes/my",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <Navigate to="/workspace/classes" replace />
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "classes/edit-class/:id",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateClassPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "teaching-tasks",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <AllTeachingTasksPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "teaching-tasks/overview",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <TeachingTasksPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "materials",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <TeachingMaterialPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "materials/:folderId",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <TeachingMaterialPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "analytics",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <WorkspaceAnalyticsPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "analytics/class/:classId",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <ClassAnalyticsDetailPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "analytics/class/:classId/student/:studentId",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <StudentAnalyticsDetailPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "analytics/class/:classId/session/:sessionId",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <SessionAnalyticsDetailPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "trust-score",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <TrustScorePage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "dashboard",
                    element: (
                      <LazyRoute>
                        <WorkspaceDashboardRouter />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "learner-dashboard",
                    element: (
                      <LazyRoute>
                        <LearnerDashboardPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "vouchers",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <TeacherVouchersPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "vouchers/create",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateVoucherPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "vouchers/edit/:id",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateVoucherPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "vouchers/:id",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <VoucherDetailPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "vouchers/detail/:id",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <VoucherDetailPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "courses/all",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <AllCoursesPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "classes/all-classes",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <AllClassesPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "courses/create",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateCoursePage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "courses/edit/:id",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateCoursePage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "classes/create-class",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateClassPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "courses/edit-class/:id",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateClassPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    element: <ClassroomAccessGuard instructorView />,
                    children: [
                      {
                        path: "courses/class/:id",
                        element: (
                          <LazyRoute>
                            <ClassDetailPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/create-assignment",
                        element: (
                          <LazyRoute>
                            <CreateAssignmentPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/bulletin-board/:boardId",
                        element: (
                          <LazyRoute>
                            <BulletinBoardPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/bulletin-board/posts/:postId",
                        element: (
                          <LazyRoute>
                            <PostDetailPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/bulletin-board/:boardId/create-post",
                        element: (
                          <LazyRoute>
                            <CreatePostPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/bulletin-board/:boardId/edit-post/:postId",
                        element: (
                          <LazyRoute>
                            <CreatePostPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/links/:itemId",
                        element: (
                          <LazyRoute>
                            <LinkYoutubePage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/assignment/:assignmentId",
                        element: (
                          <LazyRoute>
                            <CreateAssignmentPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/assignment/:assignmentId/edit",
                        element: (
                          <LazyRoute>
                            <CreateAssignmentPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/create-exam",
                        element: (
                          <LazyRoute>
                            <CreateExamPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/quiz/:quizId",
                        element: (
                          <LazyRoute>
                            <CreateExamPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/quiz/:quizId/submission/:studentId",
                        element: (
                          <LazyRoute>
                            <CreateExamPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "courses/class/:id/quiz/:quizId/edit",
                        element: (
                          <LazyRoute>
                            <CreateExamPage />
                          </LazyRoute>
                        ),
                      },
                    ],
                  },
                  {
                    path: "courses/details/:id",
                    element: (
                      <LazyRoute>
                        <CourseDetailPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "learning/details/:id",
                    element: (
                      <LazyRoute fallback={<StudentCourseDetailSkeleton isWorkspace />}>
                        <StudentCourseDetailPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    // Completed classes are FINISHED/ARCHIVED and must remain reviewable,
                    // so both review routes stay OUTSIDE ClassroomAccessGuard.
                    path: "learning/class/:id/review",
                    element: (
                      <LazyRoute>
                        <ReviewClassPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    path: "learning/class/:id/review-teacher",
                    element: (
                      <LazyRoute>
                        <ReviewTeacherPage />
                      </LazyRoute>
                    ),
                  },
                  {
                    element: <ClassroomAccessGuard />,
                    children: [
                      {
                        path: "learning/class/:id",
                        element: (
                          <LazyRoute>
                            <StudentClassDetailPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learning/class/:id/bulletin-board/:boardId",
                        element: (
                          <LazyRoute>
                            <BulletinBoardPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learning/class/:id/bulletin-board/posts/:postId",
                        element: (
                          <LazyRoute>
                            <PostDetailPage />
                          </LazyRoute>
                        ),
                      },
                      {
                        path: "learning/class/:id/bulletin-board/:boardId/create-post",
                        element: (
                          <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                            <LazyRoute>
                              <CreatePostPage />
                            </LazyRoute>
                          </RoleGuard>
                        ),
                      },
                      {
                        path: "learning/class/:id/bulletin-board/:boardId/edit-post/:postId",
                        element: (
                          <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                            <LazyRoute>
                              <CreatePostPage />
                            </LazyRoute>
                          </RoleGuard>
                        ),
                      },
                      {
                        path: "learning/class/:id/links/:itemId",
                        element: (
                          <LazyRoute>
                            <LinkYoutubePage />
                          </LazyRoute>
                        ),
                      },
                    ],
                  },
                  {
                    path: "events/create",
                    element: (
                      <RoleGuard allowedRoles={["Teacher"]} fallbackMode="notFound">
                        <LazyRoute>
                          <CreateEventPage />
                        </LazyRoute>
                      </RoleGuard>
                    ),
                  },
                  {
                    path: "setting/instructor",
                    element: <Navigate to="/setting/instructor" replace />,
                  },

              { path: "*", element: <PageNotFound /> },
            ],
          },
        ],
      },

      {
        element: <MainLayout showFooter={false} />,
        children: [
          {
            element: <UserPagesLayout />,
            children: [
              {
                path: "setting",
                children: [
                  {
                    index: true,
                    element: <SettingIndexRedirect />,
                  },
                  {
                    path: "account",
                    element: (
                      <AuthGuard>
                        <LazyRoute>
                          <AccountInfoPage />
                        </LazyRoute>
                      </AuthGuard>
                    ),
                  },
                  {
                    path: "instructor",
                    element: (
                      <AuthGuard>
                        <LazyRoute>
                          <InstructorPage />
                        </LazyRoute>
                      </AuthGuard>
                    ),
                  },
                  {
                    path: "system",
                    element: (
                      <LazyRoute>
                        <SystemSettingsPage />
                      </LazyRoute>
                    ),
                  },
                ],
              },
              {
                path: "organization",
                element: (
                  <AuthGuard>
                    <LazyRoute>
                      <OrganizationPage />
                    </LazyRoute>
                  </AuthGuard>
                ),
              },
              {
                path: "billing",
                element: (
                  <AuthGuard>
                    <LazyRoute>
                      <BillingFeature />
                    </LazyRoute>
                  </AuthGuard>
                ),
              },
              {
                path: "billing/result",
                element: (
                  <AuthGuard>
                    <LazyRoute>
                      <PaymentResultPage />
                    </LazyRoute>
                  </AuthGuard>
                ),
              },
              {
                path: "refunds",
                element: (
                  <AuthGuard>
                    <Navigate to="/billing?tab=refunds" replace />
                  </AuthGuard>
                ),
              },
              { path: "*", element: <PageNotFound /> },
            ],
          },
        ],
      },

      {
        path: "pricing",
        element: (
          <MainLayout
            showHeader={false}
            showSidebar={false}
            showFooter={false}
          />
        ),
        children: [
          {
            index: true,
            element: (
              <LazyRoute>
                <PricingPage />
              </LazyRoute>
            ),
          },
        ],
      },

      {
        path: "/queue",
        element: (
          <AuthGuard>
            <LazyRoute>
              <QueuePage />
            </LazyRoute>
          </AuthGuard>
        ),
      },
      {
        path: "/cart",
        element: <MainLayout />,
        children: [
          {
            index: true,
            element: <ComingSoonPage />,
          },
          { path: "*", element: <PageNotFound /> },
        ],
      },
      {
        path: "/chat",
        handle: { noBottomPadding: true },
        element: (
          <AuthGuard>
            <MainLayout showFooter={false} />
          </AuthGuard>
        ),
        children: [
          {
            index: true,
            element: (
              <LazyRoute>
                <ChatPage />
              </LazyRoute>
            ),
          },
          {
            path: ":id",
            element: (
              <LazyRoute>
                <ChatPage />
              </LazyRoute>
            ),
          },
        ],
      },
      {
        path: "/profile/:accountId",
        element: <LegacyProfileRedirect />,
      },
      {
        path: "/invite/:code",
        element: (
          <LazyRoute>
            <GroupInvitePage />
          </LazyRoute>
        ),
      },
      {
        path: "/chat/invite/:code",
        element: (
          <LazyRoute>
            <GroupInvitePage />
          </LazyRoute>
        ),
      },
      {
        path: "/connect",
        element: <MainLayout />,
        children: [
          {
            index: true,
            element: <ComingSoonPage />,
          },
        ],
      },
      {
        path: "/events",
        element: <MainLayout showHeader={false} showFooter={false} />,
        children: [
          {
            path: "shared/:token",
            element: (
              <LazyRoute>
                <SharedEventPage />
              </LazyRoute>
            ),
          },
        ],
      },
      {
        path: "/shared-recording/:token",
        element: (
          <LazyRoute>
            <SharedRecordingPage />
          </LazyRoute>
        ),
      },
      {
        path: "/403",
        element: <ForbiddenPage />,
      },
      {
        path: "*",
        element: <PageNotFound />,
      },
    ], // end RootLayout children
  }, // end RootLayout wrapper
]

export default routesConfig
