import { Link } from "react-router-dom"
import { Lock } from "lucide-react"
import { LEVELS } from "../../constants/catGame"

/**
 * Hàng chip A1–C2 (prototype: .lvls và menu cấp độ trong 156-menu-cap-do-va-muc.js).
 * Trên web là hàng ngang, cuộn ngang khi hẹp. Mỗi chip là một link (`getHref`) để F5 và back/forward giữ đúng cấp.
 * `current` là cấp người học đang ở, có chấm đỏ nhỏ khi không phải chip đang chọn.
 * `lockedLabel(level)` trả nhãn đọc cho cấp còn khoá, rỗng khi cấp đã mở. Cấp khoá vẫn bấm được để xem Challenge.
 */
const LevelChips = ({ value, current, label, getHref, lockedLabel }) => (
  <nav aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-2">
    {LEVELS.map((level) => {
      const locked = lockedLabel?.(level)
      return (
        <Link
          key={level}
          to={getHref(level)}
          replace
          className={`g-lvl inline-flex items-center justify-center gap-1 ${locked ? "opacity-70" : ""}`}
          aria-current={level === value ? "page" : undefined}
          aria-label={locked || undefined}
        >
          {level}
          {locked && <Lock size={12} aria-hidden="true" />}
          {level === current && level !== value && (
            <span className="ml-1 inline-block size-1.5 rounded-full bg-[var(--g-red)]" aria-hidden="true" />
          )}
        </Link>
      )
    })}
  </nav>
)

export default LevelChips
