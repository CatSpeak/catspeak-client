import React, { useEffect, useMemo, useRef, useState } from "react"
import { Navigate } from "react-router-dom"
import { Run } from "./ExerciseSession"
import NoLivesPanel from "./NoLivesPanel"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"
import useLearnText from "../../hooks/useLearnText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { learnPath } from "../../utils/catGamePaths"
import { newRequestId, sendOnce } from "../../utils/catGameServer"
import { toQuestion } from "../../utils/serverExercise"

const Screen = ({ children }) => (
  <div className="grid min-h-dvh place-items-center bg-[var(--g-bg)] p-6">{children}</div>
)

/**
 * Một lượt làm bài lấy câu hỏi và chấm ở server (Lộ trình, nhảy unit, Challenge). Trang gọi truyền vào ba hàm:
 *   start(clientRequestId) → Promise<{ attemptId, hearts?, exercises }>
 *   grade(attemptId, item, answer) → Promise<kết quả như gradeItem | null>
 *   finish(attemptId, log) → Promise<log mới | undefined>
 * Mỗi lượt (kể cả "Làm lại") có một clientRequestId riêng; thử lại khi lỗi dùng lại mã đó, nên server chỉ tạo một
 * attempt. Hết tim thì hiện màn hết tim; unit còn khoá hoặc mã lỗi trong `leaveOn` (ví dụ bank rỗng) thì quay về
 * `exitTo` thay cho lỗi chung.
 * Lưu nháp khi mất mạng (chỉ Lộ trình truyền vào):
 *   resume { session, log }: mở lại lượt đang dở từ nháp thay cho gọi start
 *   sync(attemptId, itemOf), onLog(log): xem `server.sync`, `server.onLog` của Run
 */
const ServerExerciseSession = ({
  start,
  grade,
  finish,
  sync,
  onLog,
  resume,
  lang,
  title,
  exitTo,
  progress,
  leaveOn = [],
}) => {
  const x = useLearnText().exercise
  const dispatch = useCatGameDispatch()
  const [run, setRun] = useState(0)
  const [tryNo, setTryNo] = useState(0)
  const [session, setSession] = useState(() =>
    resume
      ? { attemptId: resume.session.attemptId, questions: resume.session.exercises.map(toQuestion).filter(Boolean) }
      : null,
  )
  const [error, setError] = useState(null)
  const requestIds = useRef({})

  useEffect(() => {
    // Lượt đầu mở từ nháp thì không tạo lượt mới.
    if (run === 0 && resume) return undefined
    let alive = true
    requestIds.current[run] = requestIds.current[run] || newRequestId()
    const id = requestIds.current[run]
    sendOnce(id, () => start(id))
      .then((res) => {
        if (!alive) return
        if (res.hearts) dispatch({ type: "serverHearts", hearts: res.hearts.hearts })
        setSession({ attemptId: res.attemptId, questions: res.exercises.map(toQuestion).filter(Boolean) })
      })
      .catch((e) => alive && setError(e))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `resume` chỉ dùng cho lượt đầu
  }, [start, run, tryNo, dispatch])

  const attemptId = session?.attemptId
  const server = useMemo(
    () =>
      attemptId && {
        grade: (item, answer) => grade(attemptId, item, answer),
        finish: (log) => finish(attemptId, log),
        ...(sync && { sync: (itemOf) => sync(attemptId, itemOf), onLog }),
      },
    [attemptId, grade, finish, sync, onLog],
  )

  const code = error?.data?.errorCode
  if (code === "LEARN_UNIT_LOCKED" || leaveOn.includes(code)) return <Navigate to={exitTo} replace />
  if (code === "GAME_NO_LIVES_LEFT") {
    return (
      <Screen>
        <NoLivesPanel backTo={learnPath(lang)} />
      </Screen>
    )
  }
  if (error) {
    return (
      <Screen>
        <ServerErrorCard
          error={error}
          onRetry={() => {
            setError(null)
            setTryNo((n) => n + 1)
          }}
          backTo={exitTo}
          backLabel={x.exit}
        />
      </Screen>
    )
  }
  if (!session) {
    return (
      <Screen>
        <LoadState />
      </Screen>
    )
  }
  if (!session.questions.length) {
    return (
      <Screen>
        <p className="g-card p-6 text-sm text-[var(--g-ink)]">{x.serverEmpty}</p>
      </Screen>
    )
  }

  return (
    <Run
      key={attemptId}
      questions={session.questions}
      initialLog={run === 0 ? resume?.log : undefined}
      lang={lang}
      title={title}
      exitTo={exitTo}
      progress={progress}
      onRetry={() => {
        setSession(null)
        setRun((n) => n + 1)
      }}
      server={server}
    />
  )
}

export default ServerExerciseSession
