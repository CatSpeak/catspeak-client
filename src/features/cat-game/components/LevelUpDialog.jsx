import React from "react"
import { useParams } from "react-router-dom"
import Modal from "@/shared/components/ui/Modal"
import Cat from "./Cat"
import { CAT_STAGES, LEVELS } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"

/**
 * Hộp thoại lên cấp (prototype: U.levelup). Hiện khi qua bài tổng kết của mọi unit trong cấp đang học.
 * Modal render qua portal ra ngoài `.cs-game`, nên panel tự gắn lại `cs-game` để dùng biến màu của game.
 */
const LevelUpDialog = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const levelUp = state.levelUp
  if (!levelUp || levelUp.lang !== lang) return null

  const stageKey = CAT_STAGES[Math.max(0, LEVELS.indexOf(levelUp.level))]
  const close = () => dispatch({ type: "dismissLevelUp" })
  const l = g.rewards.levelUp

  return (
    <Modal
      open
      onClose={close}
      title={fmt(l.title, { level: levelUp.level })}
      className="cs-game max-w-md rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
      bodyClassName="px-6"
      fullScreenOnMobile={false}
      footer={
        <button type="button" onClick={close} className="g-btn w-full" data-autofocus>
          {l.ok}
        </button>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="w-32">
          <Cat pose="cheer" eyes="happy" skin={state.skin} props={["stars", ...state.wear]} />
        </div>
        <p className="text-sm text-[var(--g-muted)]">
          {fmt(l.body, { name: state.catName, stage: g.stages[stageKey] })}
        </p>
      </div>
    </Modal>
  )
}

export default LevelUpDialog
