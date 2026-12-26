import { Bomb, Brush, Cat, DoorOpen, Grid3x3, Hexagon, LayoutGrid, Link2 } from "lucide-react"

/**
 * Các minigame (prototype: vMiniSec trong 222-khu-minigame-va-nen.js). Tên tạm "Minigame N" nằm trong i18n
 * (`minigame.<id>.name`), chờ đặt tên chính thức. `group`: chơi nhiều người trên một thiết bị (chuyền tay).
 * `server`: chỉ có bản chạy bằng API, nên chỉ hiện ở chế độ API.
 */
export const MINIGAMES = Object.freeze([
  { id: "word", icon: Grid3x3, color: "#2e9d4b", group: false },
  { id: "spell", icon: Hexagon, color: "#d99a00", group: false },
  { id: "chain", icon: Link2, color: "#1e63d6", group: false },
  { id: "escape", icon: DoorOpen, color: "#5b3aa8", group: false },
  { id: "lost", icon: Cat, color: "#d9531e", group: false, server: true },
  { id: "bomb", icon: Bomb, color: "#2b2b38", group: true },
  { id: "board", icon: LayoutGrid, color: "#8e44ad", group: true },
  { id: "draw", icon: Brush, color: "#e3222f", group: true },
])

/** Minigame chơi được ở chế độ này: chế độ API bỏ game nhóm (chưa có API), chế độ tại chỗ bỏ game chỉ có bản server. */
export const minigamesFor = (server) => MINIGAMES.filter((m) => (server ? !m.group : !m.server))
