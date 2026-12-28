import { Link } from "react-router-dom"
import { AiModeIcon, BooksModeIcon, ExamModeIcon, PathModeIcon, TopicsModeIcon, WritingModeIcon } from "../GameIcons"

const MODE_ICONS = {
  path: PathModeIcon,
  books: BooksModeIcon,
  topics: TopicsModeIcon,
  ai: AiModeIcon,
  exam: ExamModeIcon,
  writing: WritingModeIcon,
}

/**
 * Thẻ một mục học. Prototype là nút nhỏ chỉ có icon và tên (.modes button);
 * trên web đủ chỗ nên thành thẻ ngang có mô tả và số đếm thật từ data, giữ icon và màu riêng (MCOL).
 */
const LearnModeCard = ({ mode, to, name, desc, stat }) => {
  const Icon = MODE_ICONS[mode.key]
  return (
    <Link to={to} className="g-tile h-full gap-3 p-4" style={{ "--tc": mode.color }}>
      <span className="flex w-full items-center gap-3">
        <span className="g-tile-icon" aria-hidden="true">
          <Icon className="h-6 w-6" />
        </span>
        <span className="g-display text-lg font-extrabold leading-tight">{name}</span>
      </span>
      <span className="text-sm text-[var(--g-muted)]">{desc}</span>
      {stat && <span className="g-tag mt-auto">{stat}</span>}
    </Link>
  )
}

export default LearnModeCard
