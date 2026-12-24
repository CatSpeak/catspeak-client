import { useParams } from "react-router-dom"
import useCatGameText from "../hooks/useCatGameText"
import { fmt } from "../i18n"
import useCatGameState from "../context/useCatGameState"
import CatMeters from "../components/CatMeters"
import CatStage from "../components/CatStage"

/**
 * Home của game, bản khung (bước 1): sân khấu mèo và thanh No bụng / tiến độ cấp.
 * Bước Home sẽ thêm Continue Learning, Review, Feed Cat, nhiệm vụ ngày và gợi ý hôm nay
 * (prototype: vHome0 trong 041-man-home.js).
 *
 * Bố cục web: từ `md` thẻ chia 2 cột, mèo bên trái, thông tin bên phải; dưới `md` xếp dọc như prototype.
 */
const GameHomePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const state = useCatGameState()

  return (
    <section aria-labelledby="game-home-title" className="g-card grid gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center">
      <CatStage lang={lang} />
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-bold text-[var(--g-acc)]">{fmt(g.home.learning, { lang: g.langNames[lang] })}</p>
          <h1 id="game-home-title" className="g-display mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
            {fmt(g.home.greeting, { name: state.catName })}
          </h1>
        </div>
        <CatMeters lang={lang} />
      </div>
    </section>
  )
}

export default GameHomePage
