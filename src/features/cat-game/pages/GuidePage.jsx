import React from "react"
import { Link, useParams } from "react-router-dom"
import { ChevronRight, RotateCcw } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameDispatch from "../context/useCatGameDispatch"
import useCatGameState from "../context/useCatGameState"
import { catGamePath } from "../utils/catGamePaths"
import { isServerMode } from "../utils/catGameServer"
import SectionHeader from "../components/SectionHeader"
import Cat from "../components/Cat"

/** Các bước hướng dẫn (prototype: TOUR) và trang mà mỗi bước dẫn tới. */
const STEPS = [
  ["welcome", "home"],
  ["stats", "wallet"],
  ["home", "home"],
  ["learn", "learn"],
  ["levels", "learn"],
  ["modes", "learn"],
  ["lesson", "learn"],
  ["practice", "practice"],
  ["cat", "cat"],
  ["shop", "shop"],
  ["progress", "progress"],
  ["profile", "profile"],
]

/**
 * /:lang/game/guide — Hướng dẫn sử dụng (prototype: TOUR trong 085-huong-dan-su-dung.js). Prototype tô sáng từng phần
 * trên màn hình điện thoại; trên web đây là danh sách bước, mỗi bước có link tới đúng trang. "Xem lại gợi ý" bật lại
 * các thẻ gợi ý ở đầu từng mục (161-goi-y-tung-muc.js).
 */
const GuidePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.guide
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  // Chế độ API: bỏ bước Mèo, Cửa hàng (hai trang chỉ chạy bằng data local).
  const steps = isServerMode(state) ? STEPS.filter(([id]) => id !== "cat" && id !== "shop") : STEPS
  const hintsHidden = state.hintsOff || Object.keys(state.hints).length > 0
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={t.title}
        subtitle={fmt(t.subtitle, { n: steps.length })}
        backTo={catGamePath(lang, "profile")}
        backLabel={g.tabs.profile}
        actions={
          hintsHidden && (
            <button type="button" className="g-btn is-ghost is-small" onClick={() => dispatch({ type: "resetHints" })}>
              <RotateCcw size={16} aria-hidden="true" />
              {t.resetHints}
            </button>
          )
        }
      />
      <div className="grid gap-5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:items-start">
        <div className="mx-auto w-36 lg:sticky lg:top-24 lg:w-full">
          <Cat pose="point" mouth="smile" skin={state.skin} props={state.wear} />
        </div>
        <ol className="flex flex-col gap-3">
          {steps.map(([id, to], i) => (
            <li key={id}>
              <Link
                to={catGamePath(lang, to)}
                className="g-card flex items-start gap-3 p-4 hover:border-[var(--g-red)]"
              >
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--g-red)] font-extrabold text-white tabular-nums"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block">{t.steps[id].title}</b>
                  <span className="block text-sm text-[var(--g-muted)]">{t.steps[id].body}</span>
                </span>
                <ChevronRight size={18} className="mt-1 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

export default GuidePage
