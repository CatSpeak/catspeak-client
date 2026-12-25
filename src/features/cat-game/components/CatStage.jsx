import { PERSONALITY_POSES } from "../constants/catPoses"
import useCatGameText from "../hooks/useCatGameText"
import { fmt } from "../i18n"
import { catStageOf } from "../utils/catGameState"
import useCatGameState from "../context/useCatGameState"
import Cat from "./Cat"

/**
 * Sân khấu mèo (prototype: .stage trong vHome, 041-man-home.js).
 * Kích thước khung cố định theo `size` để không giật layout khi mèo đổi tư thế.
 */
const STAGE_SIZES = {
  hero: "min-h-[260px] sm:min-h-[300px]",
  compact: "min-h-[150px]",
}

/**
 * `mood` thay tư thế và câu nói mặc định của tính cách, ví dụ lúc đói hoặc vừa được cho ăn
 * (prototype: U.mood trong vHome0): `{ pose, eyes, mouth, props, say }`.
 */
const CatStage = ({ lang, size = "hero", showSay = true, mood = null }) => {
  const g = useCatGameText()
  const state = useCatGameState()
  const pose = mood || PERSONALITY_POSES[state.personality] || PERSONALITY_POSES.cute
  const stage = g.stages[catStageOf(state, lang)]
  const say = showSay ? (mood?.say ?? g.personality[state.personality]) : ""

  return (
    <div className={`g-stage room-${state.room} px-3 pb-1 pt-9 ${STAGE_SIZES[size]}`}>
      <span className="g-stage-label g-display">{fmt(g.cat.catOf, { name: state.catName, stage })}</span>
      <div className={size === "hero" ? "w-[62%] max-w-[260px]" : "w-[46%] max-w-[120px]"}>
        <Cat {...pose} skin={state.skin} props={[...(pose.props || []), ...state.wear]} say={say} />
      </div>
    </div>
  )
}

export default CatStage
