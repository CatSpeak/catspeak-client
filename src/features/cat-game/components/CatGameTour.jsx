import React, { useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import Modal from "@/shared/components/ui/Modal"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import { useUpdateCatGameTourMutation } from "../api/catGameApi"
import { guideSteps } from "../constants/guide"
import { catGamePath } from "../utils/catGamePaths"
import Cat from "./Cat"

/**
 * Hướng dẫn lần đầu ở chế độ API (mobile: GameTour). Hồ sơ server chưa xong tour (`profile.tourDone`) thì mở hộp
 * thoại đi qua các bước của trang Hướng dẫn; mỗi bước mở trang của bước đó ở phía sau. Xong hoặc bỏ qua thì lưu lên
 * server (PUT /v1/games/onboarding/tour), lần sau không hiện nữa. Không hiện trong màn làm bài toàn màn hình (/play/).
 */
const CatGameTour = ({ lang, profile }) => {
  const g = useCatGameText()
  const t = g.guide
  const state = useCatGameState()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [updateTour] = useUpdateCatGameTourMutation()
  const [step, setStep] = useState(0)
  const [closed, setClosed] = useState(false)
  const steps = guideSteps(true)

  if (profile.tourDone || closed || pathname.includes("/game/play/")) return null

  const [id] = steps[step]
  const last = step === steps.length - 1
  const go = (n) => {
    setStep(n)
    navigate(catGamePath(lang, steps[n][1]))
  }
  const end = (skipped) => {
    setClosed(true)
    updateTour({ tourDone: true, lastStep: step + 1, skipped }).catch(() => {})
  }

  return (
    <Modal
      open
      onClose={() => end(true)}
      title={t.steps[id].title}
      className="cs-game max-w-sm rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
      bodyClassName="px-5 pb-5"
      fullScreenOnMobile={false}
    >
      <div className="flex flex-col gap-3">
        {step === 0 && (
          <div className="mx-auto w-24">
            <Cat pose="wave" mouth="smile" skin={state.skin} props={state.wear} />
          </div>
        )}
        <p className="text-sm">{t.steps[id].body}</p>
        <p className="text-xs text-[var(--g-muted)]">{fmt(t.tour.stepOf, { n: step + 1, total: steps.length })}</p>
        <div className="flex gap-2">
          {step > 0 && (
            <button type="button" className="g-btn is-ghost flex-1" onClick={() => go(step - 1)}>
              {t.tour.back}
            </button>
          )}
          <button
            type="button"
            className="g-btn flex-1"
            onClick={() => (last ? end(false) : go(step + 1))}
            data-autofocus
          >
            {last ? t.tour.done : t.tour.next}
          </button>
        </div>
        {!last && (
          <button type="button" className="text-sm text-[var(--g-muted)] underline" onClick={() => end(true)}>
            {t.tour.skip}
          </button>
        )}
      </div>
    </Modal>
  )
}

export default CatGameTour
