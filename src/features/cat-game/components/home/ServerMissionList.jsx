import React, { useRef, useState } from "react"
import { Check } from "lucide-react"
import { useClaimDailyMissionMutation, useGetDailyMissionsQuery } from "../../api/catGameApi"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { newRequestId, serverErrorKind } from "../../utils/catGameServer"
import ServerErrorCard from "../ServerErrorCard"

/**
 * Nhiệm vụ server đếm sai nên chưa hiện: CatProgressService.ResolveMissionProgress chọn số liệu theo chữ trong mã,
 * `speak_turn` và `accuracy_90` rơi vào mặc định là số bài đã học (catspeak-game/ke-hoach-noi-api.md, mục 6).
 */
const HIDDEN = new Set(["speak_turn", "accuracy_90"])

/**
 * Nhiệm vụ hôm nay ở chế độ server (đợt 4c): GET /v1/games/missions/daily, nhận thưởng bằng
 * POST missions/daily/{id}/claim. Server đếm tiến độ và cộng thưởng; mỗi nhiệm vụ giữ một clientRequestId cho tới khi
 * nhận xong để gửi lại không cộng hai lần. Tên nhiệm vụ lấy từ i18n theo mã, mã lạ thì dùng tên server gửi.
 */
const ServerMissionList = ({ className = "" }) => {
  const h = useCatGameText().home
  const dispatch = useCatGameDispatch()
  const missions = useGetDailyMissionsQuery()
  const [claim] = useClaimDailyMissionMutation()
  const [busy, setBusy] = useState(null)
  const [failed, setFailed] = useState(null)
  const requestIds = useRef({})

  const onClaim = (missionId) => {
    requestIds.current[missionId] ||= newRequestId()
    setBusy(missionId)
    setFailed(null)
    claim({ missionId, clientRequestId: requestIds.current[missionId] })
      .unwrap()
      .then((res) => {
        delete requestIds.current[missionId]
        dispatch({ type: "serverReward", reward: res.reward })
      })
      .catch((error) => {
        // 409: đã nhận ở nơi khác (tab khác, máy khác); lấy lại danh sách để hiện "Đã nhận".
        if (error?.status === 409) missions.refetch()
        else setFailed({ missionId, kind: serverErrorKind(error) })
      })
      .finally(() => setBusy(null))
  }

  if (missions.isError) return <ServerErrorCard error={missions.error} onRetry={missions.refetch} />
  const items = (missions.data?.items || []).filter((m) => !HIDDEN.has(m.code))

  return (
    <section className={`g-card p-4 ${className}`} aria-labelledby="game-missions" aria-busy={missions.isLoading}>
      <h2 id="game-missions" className="g-display mb-2 font-extrabold">
        {h.missionsTitle}
      </h2>
      <ul className="flex flex-col gap-2">
        {items.map((m) => {
          const done = m.status !== "in_progress"
          const title = h.serverMissions[m.code] ? fmt(h.serverMissions[m.code], { n: m.target }) : m.titleVi
          return (
            <li key={m.missionId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                  done ? "bg-[var(--g-ok)] text-white" : "bg-[var(--g-chip)]"
                }`}
                aria-hidden="true"
              >
                {done && <Check size={16} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 text-[15px]">{title}</span>
              {m.status === "claimable" ? (
                <button
                  type="button"
                  className="g-btn is-gold is-small shrink-0"
                  onClick={() => onClaim(m.missionId)}
                  disabled={busy !== null}
                  aria-busy={busy === m.missionId}
                >
                  {fmt(h.claim, { n: m.rewardFood })}
                </button>
              ) : m.status === "claimed" ? (
                <span className="g-tag shrink-0">{h.claimed}</span>
              ) : (
                <span className="shrink-0 text-sm tabular-nums text-[var(--g-muted)]">{`${m.progress}/${m.target}`}</span>
              )}
              {failed?.missionId === m.missionId && (
                <p role="alert" className="w-full text-sm text-[var(--g-red)]">
                  {failed.kind === "offline" ? h.claimOffline : h.claimFailed}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default ServerMissionList
