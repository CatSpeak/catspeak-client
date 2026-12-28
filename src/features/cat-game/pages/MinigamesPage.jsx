import React from "react"
import { Link, useParams } from "react-router-dom"
import { Users } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import useMinigameStats from "../hooks/useMinigameStats"
import { minigamesFor } from "../constants/minigames"
import { ESCAPE_ROOMS } from "../constants/escapeRooms"
import { catGamePath, playPath } from "../utils/catGamePaths"
import SectionHeader from "../components/SectionHeader"
import { isServerMode } from "../utils/catGameServer"
import { useGetCatGameRuntimeConfigQuery } from "../api/catGameApi"

/**
 * Một dòng số liệu của game (useMinigameStats): thắng / đã chơi cho game một mình, số ván cho game nhóm.
 * Số liệu của server có thể chỉ có điểm cao nhất (`bestScore`) hoặc số phòng đã thoát (`escaped`).
 */
const statLine = (stat, t, group) => {
  if (!stat) return t.notPlayed
  if (group) return fmt(t.statsGroup, { played: stat.played })
  if (stat.escaped) return fmt(t.escape.hubStatServer, { n: stat.escaped, total: stat.total })
  if (stat.bestScore !== undefined) return fmt(t.statsBest, { played: stat.played, top: stat.bestScore })
  if (stat.rooms) return fmt(t.escape.hubStat, { n: stat.top, total: ESCAPE_ROOMS.length, played: stat.played })
  return stat.top
    ? fmt(t.statsTop, { won: stat.won, played: stat.played, top: stat.top })
    : fmt(t.stats, { won: stat.won, played: stat.played })
}

/**
 * /:lang/game/minigames — các minigame (prototype: vMiniSec trong 222-khu-minigame-va-nen.js): chơi một mình,
 * và chơi nhóm trên một thiết bị. Có server thì báo mức thưởng tối đa mỗi ngày (config/runtime → antiFarmCaps).
 * Không port: Đấu từ online và giải đấu (chờ BE), bảng xếp hạng tuần.
 */
const MinigamesPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame
  const state = useCatGameState()
  const server = isServerMode(state)
  const games = minigamesFor(server)
  const stats = useMinigameStats(lang)
  const caps = useGetCatGameRuntimeConfigQuery(undefined, { skip: !server }).data?.antiFarmCaps
  const section = (group) => (
    <section aria-labelledby={`mg-${group ? "group" : "solo"}`}>
      <h2 id={`mg-${group ? "group" : "solo"}`} className="g-display mb-2 flex items-center gap-2 font-extrabold">
        {group && <Users size={18} aria-hidden="true" />}
        {group ? t.group : t.solo}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {games
          .filter((m) => m.group === group)
          .map((m) => {
            const Icon = m.icon
            return (
              <li key={m.id}>
                <Link
                  to={playPath(lang, "minigame", m.id)}
                  className="g-card flex h-full items-center gap-3 p-4 hover:border-[var(--g-red)]"
                >
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ background: m.color }}
                    aria-hidden="true"
                  >
                    <Icon size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{t[m.id].name}</span>
                    <span className="block text-sm">{t[m.id].desc}</span>
                    <span className="block text-xs text-[var(--g-muted)]">{statLine(stats[m.id], t, group)}</span>
                  </span>
                </Link>
              </li>
            )
          })}
      </ul>
    </section>
  )
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={t.hubTitle}
        subtitle={t.hubSubtitle}
        backTo={catGamePath(lang, "progress")}
        backLabel={g.tabs.progress}
      />
      {server && caps?.dailyMinigameXpCap > 0 && (
        <p className="g-card p-3 text-sm text-[var(--g-muted)]">
          {fmt(t.dailyCap, { xp: caps.dailyMinigameXpCap, food: caps.dailyMinigameFoodCap })}
        </p>
      )}
      {section(false)}
      {!server && section(true)}
    </div>
  )
}

export default MinigamesPage
