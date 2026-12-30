import { Outlet } from "react-router-dom"
import CatGameProvider from "../context/CatGameProvider"
import CatGameServerGate from "../components/CatGameServerGate"
import LevelUpDialog from "../components/LevelUpDialog"
import CelebrationDialog from "../components/CelebrationDialog"
import "../styles/catGame.css"

/**
 * Route cha của toàn bộ /:lang/game. Giữ state game chung cho hai nhánh:
 * trang có khung (CatGameLayout) và màn toàn màn hình (CatGamePlayLayout),
 * để kết quả làm bài cộng vào HUD khi quay lại. Đã đăng nhập thì CatGameServerGate lấy hồ sơ từ server trước.
 */
const CatGameShell = () => (
  <CatGameProvider>
    <CatGameServerGate>
      <Outlet />
      <LevelUpDialog />
      <CelebrationDialog />
    </CatGameServerGate>
  </CatGameProvider>
)

export default CatGameShell
