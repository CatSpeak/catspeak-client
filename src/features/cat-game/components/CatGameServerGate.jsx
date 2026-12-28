import React, { useEffect, useRef } from "react"
import { useSelector } from "react-redux"
import { Navigate, useLocation, useParams } from "react-router-dom"
import { selectAuthStatus, selectCurrentUser, selectIsAuthenticated } from "@/store/slices/authSlice"
import { FEATURES } from "@/shared/config/featureFlags"
import {
  useCatGameQuickstartMutation,
  useGetCatGameBootstrapQuery,
  useUpdateCatGamePreferencesMutation,
} from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameTrack from "../hooks/useCatGameTrack"
import { GAME_LANGS } from "../constants/catGame"
import { DAILY_GOALS, DEFAULT_DAILY_MINUTES } from "../constants/shop"
import { newRequestId, serverErrorKind } from "../utils/catGameServer"
import { loadGameState } from "../utils/catGameStorage"
import LoadState from "./LoadState"
import CatGamePrefsSync from "./CatGamePrefsSync"
import CatGameProgressSync from "./CatGameProgressSync"
import CatGameTour from "./CatGameTour"
import CatGameGoalStep from "./CatGameGoalStep"

const Panel = ({ children }) => <div className="cs-game grid min-h-dvh place-items-center p-6">{children}</div>

/**
 * Chọn một trong hai chế độ của game theo cờ VITE_FF_GAME_API (đợt 1 của catspeak-game/ke-hoach-noi-api.md).
 * - Tắt cờ: chỉ chạy dữ liệu tại chỗ, không gọi API game, kể cả khi đã đăng nhập.
 * - Bật cờ: chỉ chạy bằng API. Khách được đưa về trang chủ với form đăng nhập (đăng nhập xong quay lại đúng trang).
 *   Đã đăng nhập thì chờ GET /v1/games/bootstrap rồi mới hiện game. Hồ sơ chưa qua onboarding thì hỏi mục tiêu
 *   (CatGameGoalStep), rồi gọi quickstart với ngôn ngữ trên URL. Quickstart đặt lại mục tiêu ngày về 40 XP, nên mục
 *   tiêu đã chọn gửi sau quickstart (PUT preferences: `dailyGoalXp`, `learningGoal`), kèm sự kiện `onboarding_goal`
 *   như mobile. Lỗi thì chỉ cho thử lại. Khi đã vào game thì lưu cài đặt lên server (CatGamePrefsSync)
 *   và đưa tiến độ Lộ trình vào state (CatGameProgressSync).
 */
const CatGameServerGate = ({ children }) => {
  const { lang } = useParams()
  const t = useCatGameText().server
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const accountId = useSelector(selectCurrentUser)?.accountId
  const authLoading = useSelector(selectAuthStatus) === "loading"
  const location = useLocation()
  const server = FEATURES.gameApi && isAuthenticated

  const bootstrap = useGetCatGameBootstrapQuery(undefined, { skip: !server })
  const [quickstart, quickstartResult] = useCatGameQuickstartMutation()
  const [updatePrefs] = useUpdateCatGamePreferencesMutation()
  const track = useCatGameTrack()
  const requestId = useRef(null)
  const goal = useRef(null)
  const profile = bootstrap.data?.profile
  const onboarded = profile?.onboardingCompleted

  useEffect(() => {
    // Ngăn đã lưu trên máy (catGameStorage) chỉ được đọc khi đổi chế độ; hydrate lại trong chế độ server thì bỏ qua.
    if (!server) dispatch({ type: "useLocal", saved: loadGameState("guest") })
    else if (onboarded)
      dispatch({
        type: "hydrate",
        bootstrap: bootstrap.data,
        saved: accountId != null ? loadGameState(`acc:${accountId}`) : null,
      })
  }, [server, onboarded, bootstrap.data, accountId, dispatch])

  const saveGoal = (startLang) => {
    if (!goal.current) return
    const { purpose, minutes } = goal.current
    const dailyGoalXp = DAILY_GOALS[minutes]
    const patch = {
      ...(purpose && { learningGoal: purpose }),
      ...(minutes !== DEFAULT_DAILY_MINUTES && { dailyGoalXp }),
    }
    if (Object.keys(patch).length) updatePrefs(patch).catch(() => {})
    if (purpose) track("onboarding_goal", { lang: startLang, purpose, dailyGoalXp })
  }

  const startQuickstart = () => {
    // Giữ một mã cho mọi lần thử lại để server chỉ ghi một lần.
    requestId.current = requestId.current || newRequestId()
    const startLang = GAME_LANGS.includes(lang) ? lang : profile.currentLang
    quickstart({ lang: startLang, clientRequestId: requestId.current })
      .unwrap()
      .then(() => {
        track("onboarding_quickstart", { lang: startLang })
        saveGoal(startLang)
      })
      .catch(() => {})
  }

  const chooseGoal = (choice) => {
    goal.current = choice
    startQuickstart()
  }

  if (!FEATURES.gameApi) return children
  if (!isAuthenticated) {
    if (authLoading)
      return (
        <Panel>
          <LoadState />
        </Panel>
      )
    const redirectTo = `${location.pathname}${location.search}`
    return <Navigate to="/" state={{ requireLogin: true, authMode: "login", redirectTo }} replace />
  }
  if (state.source === "server") {
    return (
      <>
        {children}
        {profile && <CatGamePrefsSync lang={lang} profile={profile} />}
        {profile && <CatGameProgressSync lang={lang} />}
        {profile && <CatGameTour lang={lang} profile={profile} />}
      </>
    )
  }

  if (profile && !onboarded && quickstartResult.isUninitialized) {
    return (
      <Panel>
        <CatGameGoalStep lang={GAME_LANGS.includes(lang) ? lang : profile.currentLang} onStart={chooseGoal} />
      </Panel>
    )
  }

  const error = bootstrap.error || quickstartResult.error
  if (!error) {
    return (
      <Panel>
        <LoadState />
      </Panel>
    )
  }
  const retry = () => (quickstartResult.isError ? startQuickstart() : bootstrap.refetch())
  return (
    <Panel>
      <section role="alert" aria-labelledby="cat-server-error" className="g-card flex max-w-md flex-col gap-3 p-6">
        <h1 id="cat-server-error" className="g-display text-xl font-extrabold">
          {t.title}
        </h1>
        <p className="text-sm text-[var(--g-muted)]">{serverErrorKind(error) === "offline" ? t.offline : t.failed}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="g-btn" onClick={retry} disabled={bootstrap.isFetching}>
            {t.retry}
          </button>
        </div>
      </section>
    </Panel>
  )
}

export default CatGameServerGate
