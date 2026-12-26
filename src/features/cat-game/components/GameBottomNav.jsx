import { useRef } from "react"
import { NavLink } from "react-router-dom"
import { useMediaQuery } from "@/shared/hooks/useMediaQuery"
import useStickyFabOffset from "@/shared/hooks/useStickyFabOffset"
import { GAME_TABS } from "../constants/catGame"
import { catGamePath } from "../utils/catGamePaths"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"
import {
  CatTabIcon,
  HomeTabIcon,
  LearnTabIcon,
  PracticeTabIcon,
  ProfileTabIcon,
  ProgressTabIcon,
  ShopTabIcon,
} from "./GameIcons"

// Tab chỉ chạy bằng data local (Mèo, Cửa hàng): ẩn ở chế độ API.
const LOCAL_TABS = ["cat", "shop"]

const TAB_ICONS = {
  home: HomeTabIcon,
  learn: LearnTabIcon,
  practice: PracticeTabIcon,
  cat: CatTabIcon,
  shop: ShopTabIcon,
  progress: ProgressTabIcon,
  profile: ProfileTabIcon,
}

/**
 * Thanh tab của game dưới đáy (prototype: nav()), chỉ hiện dưới `lg`.
 * Từ `lg` các tab nằm trong panel sidebar của client, nên không vẽ thanh thứ hai.
 * Khi hiện, đẩy nút trợ giúp nổi của client lên trên thanh (useStickyFabOffset).
 */
const GameBottomNav = ({ lang }) => {
  const g = useCatGameText()
  const ref = useRef(null)
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  useStickyFabOffset(ref, !isDesktop)
  const local = !isServerMode(useCatGameState())

  return (
    <nav
      ref={ref}
      aria-label={g.tabsLabel}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--g-line)] bg-[var(--g-card)] px-1 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] pt-1.5 lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl justify-around">
        {GAME_TABS.filter((tab) => local || !LOCAL_TABS.includes(tab.key)).map((tab) => {
          const Icon = TAB_ICONS[tab.key]
          const label = g.tabs[tab.key]
          return (
            <li key={tab.key} className="min-w-0 flex-1">
              <NavLink
                to={catGamePath(lang, tab.path)}
                aria-label={label}
                className="g-tab flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--g-red)]"
              >
                <Icon className="h-6 w-6" />
                <span className="max-[399px]:sr-only truncate">{label}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export default GameBottomNav
