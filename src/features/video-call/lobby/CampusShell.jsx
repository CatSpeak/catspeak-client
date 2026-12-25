import { lazy, Suspense, useCallback, useState } from "react"
import { matchPath, useLocation, useNavigate } from "react-router-dom"
import { useSelector } from "react-redux"
import { StageContext } from "./stageContext"
import styles from "./lobby.module.css"

const MeetingLounge = lazy(() => import("./MeetingLounge"))
const PageBar = lazy(() => import("./PageBar"))

export default function CampusShell({ children }) {
  const [stage, setStage] = useState(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const session = useSelector(state => state.videoCall?.isInCall
    ? state.videoCall.callInfo?.sessionId ?? state.videoCall.callInfo?.roomId
    : null)
  const register = useCallback(owner => {
    setStage(owner)
    return () => setStage(current => current === owner ? null : current)
  }, [])

  // Keep the same canvas while the real router outlet handles the entire page,
  // including nested links, loaders and guards. Never cover another meeting.
  const atHome = stage?.home.pathname === pathname
  const browsing = stage?.browsing && !atHome
  if (stage?.browsing && (stage.session !== session ||
    (browsing && (matchPath("/:lang/meet/*", pathname) || matchPath("/:lang/community/lobby", pathname))))) {
    setStage(null)
  }

  function openPage(path) {
    setStage({ ...stage, browsing: true, session })
    navigate(path)
  }

  return (
    <StageContext.Provider value={register}>
      <div className={browsing ? styles.site : "contents"}>
        {children}
      </div>
      {stage && (
        <Suspense fallback={null}>
          <MeetingLounge key={stage.visit?.room?.localParticipant?.sid} visit={stage.visit} lang={stage.lang} onExit={stage.onExit}
            externalOpen={stage.externalOpen || stage.browsing} browsing={stage.browsing} hidden={stage.browsing && atHome} onNavigate={openPage} />
          {browsing && (
            <Suspense fallback={null}>
              <PageBar inCall={!!stage.visit} onReturn={() => navigate(stage.home, { replace: true })} />
            </Suspense>
          )}
        </Suspense>
      )}
    </StageContext.Provider>
  )
}
