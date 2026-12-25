import { Navigate, Outlet, useParams } from "react-router-dom"
import { isGameLang } from "../constants/catGame"
import { catGamePath } from "../utils/catGamePaths"
import CatDefs from "../components/CatDefs"

/**
 * Khung toàn màn hình khi làm bài, chat AI và vào phòng thi: không header, sidebar, dock,
 * để người học tập trung. Mỗi trang con tự vẽ thanh trên có nút thoát.
 */
const CatGamePlayLayout = () => {
  const { lang } = useParams()
  if (!isGameLang(lang)) return <Navigate to={catGamePath(lang, "home")} replace />
  return (
    <div className="cs-game min-h-dvh bg-[var(--g-bg)]">
      <CatDefs />
      <Outlet />
    </div>
  )
}

export default CatGamePlayLayout
