import { GAME_RULES } from "../constants/catGame"
import useCatGameText from "../hooks/useCatGameText"
import { fmt } from "../i18n"
import useCatGameDispatch from "../context/useCatGameDispatch"
import useCatGameState from "../context/useCatGameState"
import { CoinIcon, FireIcon, FishIcon, HeartIcon, MuteIcon, SoundIcon } from "./GameIcons"

/**
 * Chỉ số của game (prototype: topbar() trong 039-khung-giao-dien-nav.js): chuỗi ngày, tim, cá, xu, âm thanh.
 * Mỗi chip có tooltip và aria-label đầy đủ, vì trên web chỉ nhìn số thì khó hiểu.
 */
const Stat = ({ icon, value, label }) => {
  const Icon = icon
  return (
    <span className="g-stat" title={label} aria-label={label} role="img">
      <Icon />
      <span aria-hidden="true">{value}</span>
    </span>
  )
}

const GameHud = ({ className = "" }) => {
  const g = useCatGameText()
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={g.hud.label}>
        <Stat icon={FireIcon} value={state.streak} label={fmt(g.hud.streak, { n: state.streak })} />
        <Stat
          icon={HeartIcon}
          value={state.lives}
          label={fmt(g.hud.lives, { n: state.lives, max: GAME_RULES.maxLives })}
        />
        <Stat icon={FishIcon} value={state.food} label={fmt(g.hud.food, { n: state.food })} />
        <Stat icon={CoinIcon} value={state.coin} label={fmt(g.hud.coin, { n: state.coin })} />
      </div>
      <span className="flex-1" />
      <button
        type="button"
        className="g-icon-btn focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--g-red)]"
        onClick={() => dispatch({ type: "toggleSound" })}
        aria-label={state.sound ? g.hud.soundOn : g.hud.soundOff}
        title={state.sound ? g.hud.soundOn : g.hud.soundOff}
      >
        {state.sound ? <SoundIcon /> : <MuteIcon />}
      </button>
    </div>
  )
}

export default GameHud
