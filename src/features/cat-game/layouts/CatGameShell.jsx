import { Outlet } from "react-router-dom"
import CatGameProvider from "../context/CatGameProvider"
import LevelUpDialog from "../components/LevelUpDialog"
import CelebrationDialog from "../components/CelebrationDialog"
import "../styles/catGame.css"

/**
 * Route cha của toàn bộ /:lang/game. Giữ state game chung cho hai nhánh:
 * trang có khung (CatGameLayout) và màn toàn màn hình (CatGamePlayLayout),
 * để kết quả làm bài cộng vào HUD khi quay lại.
 */
const CatGameShell = () => (
  <CatGameProvider>
    <Outlet />
    <LevelUpDialog />
    <CelebrationDialog />
  </CatGameProvider>
)

export default CatGameShell
