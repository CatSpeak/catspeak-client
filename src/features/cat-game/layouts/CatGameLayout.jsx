import { Link, Outlet, useMatches, useParams } from "react-router-dom"
import { GAME_LANGS, isGameLang } from "../constants/catGame"
import { catGamePath } from "../utils/catGamePaths"
import useCatGameText from "../hooks/useCatGameText"
import { fmt } from "../i18n"
import CatGameProvider from "../context/CatGameProvider"
import CatDefs from "../components/CatDefs"
import GameBottomNav from "../components/GameBottomNav"
import GameRail from "../components/GameRail"
import GameHud from "../components/GameHud"
import "../styles/catGame.css"

/**
 * Khung của Cat Speak Game, nằm trong MainLayout (plan 1.5.2):
 * - `xl` trở lên, trang hub (`handle.gameRail`): nội dung giữa và cột phải (chỉ số, mèo).
 * - Trang không có rail, hoặc dưới `xl`: thanh chỉ số dính dưới header của client.
 * - Dưới `lg`: thêm thanh tab game ở đáy. Từ `lg` tab nằm trong panel sidebar của client.
 */
const UnsupportedLang = ({ lang }) => {
  const g = useCatGameText()
  return (
    <div className="cs-game flex-1 bg-[var(--g-bg)]">
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="g-card p-6">
          <h1 className="g-display text-xl font-extrabold">
            {fmt(g.unsupported.title, { lang: g.langNames[lang] || lang })}
          </h1>
          <p className="mt-2 text-[var(--g-muted)]">{g.unsupported.body}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {GAME_LANGS.map((code) => (
              <li key={code}>
                <Link
                  to={catGamePath(code, "home")}
                  className="inline-flex min-h-10 items-center rounded-full border border-[var(--g-line)] px-4 font-bold hover:bg-[var(--g-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--g-red)]"
                >
                  {g.langNames[code]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

const CatGameLayout = () => {
  // Lấy từ URL: MainLayout render <Outlet /> không chuyển tiếp outlet context của LanguageLayout.
  const { lang } = useParams()
  const matches = useMatches()
  const handle = matches[matches.length - 1]?.handle || {}
  const hasRail = Boolean(handle.gameRail)

  if (!isGameLang(lang)) return <UnsupportedLang lang={lang} />

  return (
    <CatGameProvider>
      <div className="cs-game flex-1 bg-[var(--g-bg)]">
        <CatDefs />
        <div className="mx-auto flex w-full max-w-[1200px] gap-6 px-4 pb-6 sm:px-6">
          <div className="min-w-0 flex-1">
            <div
              className={`sticky top-14 z-20 -mx-4 mb-4 border-b border-[var(--g-line)] bg-[var(--g-bg)] px-4 py-2 sm:-mx-6 sm:px-6 ${
                hasRail ? "xl:hidden" : ""
              }`}
            >
              <GameHud />
            </div>
            <div className={hasRail ? "xl:pt-6" : ""}>
              <Outlet />
            </div>
          </div>
          {hasRail && (
            <GameRail lang={lang} showCat={handle.railCat !== false} className="hidden w-80 shrink-0 pt-6 xl:block" />
          )}
        </div>
        <GameBottomNav lang={lang} />
      </div>
    </CatGameProvider>
  )
}

export default CatGameLayout
