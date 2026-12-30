import React from "react"
import { Check } from "lucide-react"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameState from "../../context/useCatGameState"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { dailyGoalReached, dailyOf, goalXpOf } from "../../utils/catGameState"
import ServerMissionList from "./ServerMissionList"

/** Thứ tự nhiệm vụ như prototype (vHome0). */
const MISSIONS = ["lessons", "review", "speak", "fed", "acc"]

const R = 16
const CIRCUMFERENCE = 2 * Math.PI * R

/** Vòng Daily Goal (prototype: .goalring) và nút nhận cá khi đạt, mỗi ngày một lần (BR-013). */
export const DailyGoal = ({ className = "" }) => {
  const h = useCatGameText().home
  const dispatch = useCatGameDispatch()
  const state = useCatGameState()
  const daily = dailyOf(state)
  const goal = goalXpOf(state)
  const minutes = state.dailyMinutes
  const pct = Math.min(1, daily.xp / goal)
  return (
    <section className={`g-card flex items-center gap-3 p-4 ${className}`} aria-labelledby="game-daily-goal">
      <svg viewBox="0 0 40 40" className="size-12 shrink-0" aria-hidden="true">
        <circle cx="20" cy="20" r={R} fill="none" stroke="var(--g-chip)" strokeWidth="6" />
        <circle
          cx="20"
          cy="20"
          r={R}
          fill="none"
          stroke="var(--g-red)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${pct * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <div className="min-w-0 flex-1">
        <h2 id="game-daily-goal" className="g-display font-extrabold leading-tight">
          {fmt(h.goalTitle, { min: minutes })}
        </h2>
        <p className="text-sm tabular-nums text-[var(--g-muted)]">{fmt(h.goalXp, { xp: daily.xp, goal })}</p>
      </div>
      {daily.claimed ? (
        <span className="g-tag shrink-0">{h.claimed}</span>
      ) : (
        dailyGoalReached(daily, goal) && (
          <button
            type="button"
            className="g-btn is-gold is-small shrink-0"
            onClick={() => dispatch({ type: "claimDaily" })}
          >
            {fmt(h.claim, { n: GAME_RULES.food.daily })}
          </button>
        )
      )}
    </section>
  )
}

/** Danh sách nhiệm vụ hôm nay (prototype: "Daily missions" trong vHome0). Có server thì dùng nhiệm vụ của server. */
export const MissionList = ({ className = "" }) => {
  const h = useCatGameText().home
  const state = useCatGameState()
  const daily = dailyOf(state)
  if (state.source === "server") return <ServerMissionList className={className} />
  return (
    <section className={`g-card p-4 ${className}`} aria-labelledby="game-missions">
      <h2 id="game-missions" className="g-display mb-2 font-extrabold">
        {h.missionsTitle}
      </h2>
      <ul className="flex flex-col gap-2">
        {MISSIONS.map((key) => {
          const max = GAME_RULES.missions[key]
          const value = Math.min(daily[key], max)
          const done = value >= max
          return (
            <li key={key} className="flex items-center gap-3">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                  done ? "bg-[var(--g-ok)] text-white" : "bg-[var(--g-chip)]"
                }`}
                aria-hidden="true"
              >
                {done && <Check size={16} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 text-[15px]">{h.missions[key]}</span>
              <span className="shrink-0 text-sm tabular-nums text-[var(--g-muted)]">{`${value}/${max}`}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
