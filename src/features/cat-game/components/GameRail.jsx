import useCatGameText from "../hooks/useCatGameText"
import CatMeters from "./CatMeters"
import CatStage from "./CatStage"
import GameHud from "./GameHud"
import { DailyGoal, MissionList } from "./home/DailyMissions"

/**
 * Cột phải 320px, chỉ hiện từ `xl` trên trang hub (plan 1.5.2).
 * Giữ chỉ số và mèo luôn trong tầm nhìn khi đổi tab. Trang nào đã có mèo lớn (Home) thì tắt mèo ở đây.
 * Dưới chỉ số là mục tiêu ngày và nhiệm vụ hôm nay (plan 1.5.2).
 */
const GameRail = ({ lang, showCat = true, className = "" }) => {
  const g = useCatGameText()
  return (
    <aside className={className} aria-label={g.hud.label}>
      <div className="sticky top-[4.5rem] flex flex-col gap-4">
        <div className="g-card p-3">
          <GameHud />
        </div>
        <DailyGoal />
        <MissionList />
        {showCat && (
          <div className="g-card flex flex-col gap-3 p-3">
            <CatStage lang={lang} size="compact" showSay={false} />
            <CatMeters lang={lang} />
          </div>
        )}
      </div>
    </aside>
  )
}

export default GameRail
