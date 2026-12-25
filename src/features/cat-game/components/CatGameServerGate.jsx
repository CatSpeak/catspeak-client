import React, { useEffect, useRef, useState } from "react"
import { useSelector } from "react-redux"
import { useParams } from "react-router-dom"
import { selectCurrentUser, selectIsAuthenticated } from "@/store/slices/authSlice"
import { FEATURES } from "@/shared/config/featureFlags"
import { useCatGameQuickstartMutation, useGetCatGameBootstrapQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import useCatGameText from "../hooks/useCatGameText"
import { GAME_LANGS } from "../constants/catGame"
import { newRequestId, serverErrorKind } from "../utils/catGameServer"
import { loadGameState } from "../utils/catGameStorage"
import LoadState from "./LoadState"
import CatGamePrefsSync from "./CatGamePrefsSync"
import CatGameProgressSync from "./CatGameProgressSync"

const Panel = ({ children }) => <div className="cs-game grid min-h-dvh place-items-center p-6">{children}</div>

/**
 * Nối hồ sơ game với server (đợt 1 của catspeak-game/ke-hoach-noi-api.md).
 * Khách, hoặc khi tắt cờ VITE_FF_GAME_API, chơi không lưu như cũ. Đã đăng nhập thì chờ GET /v1/games/bootstrap rồi
 * mới hiện game; hồ sơ chưa qua onboarding thì gọi quickstart với ngôn ngữ trên URL. Lỗi thì cho thử lại hoặc chơi
 * không lưu. Khi đã vào game thì lưu cài đặt lên server (CatGamePrefsSync) và đưa tiến độ Lộ trình vào state
 * (CatGameProgressSync).
 */
const CatGameServerGate = ({ children }) => {
  const { lang } = useParams()
  const t = useCatGameText().server
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const accountId = useSelector(selectCurrentUser)?.accountId
  const [playLocal, setPlayLocal] = useState(false)
  const server = FEATURES.gameApi && isAuthenticated && !playLocal

  const bootstrap = useGetCatGameBootstrapQuery(undefined, { skip: !server })
  const [quickstart, quickstartResult] = useCatGameQuickstartMutation()
  const requestId = useRef(null)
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

  const startQuickstart = () => {
    // Giữ một mã cho mọi lần thử lại để server chỉ ghi một lần.
    requestId.current = requestId.current || newRequestId()
    quickstart({ lang: GAME_LANGS.includes(lang) ? lang : profile.currentLang, clientRequestId: requestId.current })
  }

  useEffect(() => {
    if (!server || !profile || onboarded || requestId.current) return
    startQuickstart()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ gọi một lần khi thấy hồ sơ chưa qua onboarding
  }, [server, profile, onboarded])

  if (!server) return children
  if (state.source === "server") {
    return (
      <>
        {children}
        {profile && <CatGamePrefsSync lang={lang} profile={profile} />}
        {profile && <CatGameProgressSync lang={lang} />}
      </>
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
          <button type="button" className="g-btn is-ghost" onClick={() => setPlayLocal(true)}>
            {t.playLocal}
          </button>
        </div>
        <p className="text-xs text-[var(--g-muted)]">{t.playLocalNote}</p>
      </section>
    </Panel>
  )
}

export default CatGameServerGate
