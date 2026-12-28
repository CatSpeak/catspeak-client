import React from "react"
import { Link, useParams } from "react-router-dom"
import { Dumbbell } from "lucide-react"
import { useGetSkillDrillsQuery } from "../../api/catGameApi"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useLearnText from "../../hooks/useLearnText"
import { drillPath } from "../../utils/catGamePaths"
import ServerErrorCard from "../ServerErrorCard"

/**
 * Bài Luyện kỹ năng lưu ở server (GET /v1/exams/skill-drills), thêm vào nhóm Luyện kỹ năng của tab Luyện khi đã đăng
 * nhập. Mỗi bài một dòng như các dòng tại chỗ; rỗng thì không hiện gì.
 */
const ServerDrillList = () => {
  const { lang } = useParams()
  const d = useCatGameText().practice.drills
  const c = useLearnText().curriculum
  const list = useGetSkillDrillsQuery({ lang })
  if (list.isError)
    return (
      <li className="md:col-span-2">
        <ServerErrorCard error={list.error} onRetry={list.refetch} />
      </li>
    )
  return (list.data?.items || []).map((drill) => (
    <li key={drill.drillId}>
      <Link
        to={drillPath(lang, drill.drillId)}
        className="g-card flex h-full items-center gap-3 p-4 hover:border-[var(--g-red)]"
      >
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#7a5af8] text-white"
          aria-hidden="true"
        >
          <Dumbbell size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-[var(--g-ink)]">{drill.titleVi}</span>
          <span className="block text-sm text-[var(--g-muted)]">
            {/* Server có thể trả focus rỗng hoặc mã chưa có nhãn (vd. exam_drill): khi đó bỏ hẳn phần focus. */}
            {fmt(c.focus[drill.focus] ? d.sub : d.subNoFocus, {
              skill: c.skills[drill.skill] || drill.skill,
              focus: c.focus[drill.focus],
            })}
          </span>
        </span>
        <span className="g-tag shrink-0 tabular-nums">{drill.stars ? fmt(d.stars, { n: drill.stars }) : d.fresh}</span>
      </Link>
    </li>
  ))
}

export default ServerDrillList
