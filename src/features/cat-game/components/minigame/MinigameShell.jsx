import React from "react"
import { Link, useParams } from "react-router-dom"
import { X } from "lucide-react"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameState from "../../context/useCatGameState"
import { catGamePath } from "../../utils/catGamePaths"

/**
 * Khung toàn màn hình của một minigame (prototype: mgTop): thanh trên có nút thoát về trang Minigame,
 * tên game, ngôn ngữ và một ô phụ (`extra`, ví dụ điểm, mạng). Nội dung nằm giữa, rộng tối đa `width`.
 * Đã đăng nhập mà chơi bản không lưu (game chưa có API, hoặc server không ra được đề) thì có nhãn "Không lưu";
 * bản server truyền `saved`.
 */
const MinigameShell = ({ name, extra, saved = false, width = "max-w-lg", children }) => {
  const { lang } = useParams()
  const g = useCatGameText()
  const unsaved = useCatGameState().source === "server" && !saved
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-[var(--g-line)] bg-[var(--g-bg)]">
        <div className={`mx-auto flex ${width} items-center gap-3 px-4 py-3`}>
          <Link
            to={catGamePath(lang, "minigames")}
            aria-label={g.minigame.exit}
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--g-muted)] hover:bg-[var(--g-chip)]"
          >
            <X size={22} aria-hidden="true" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-bold">
            {name} · {g.langNames[lang]}
          </h1>
          {unsaved && <span className="g-tag shrink-0">{g.minigame.server.unsaved}</span>}
          {extra}
        </div>
      </header>
      <main className={`mx-auto flex w-full ${width} flex-1 flex-col gap-4 px-4 py-6`}>{children}</main>
    </div>
  )
}

export default MinigameShell
