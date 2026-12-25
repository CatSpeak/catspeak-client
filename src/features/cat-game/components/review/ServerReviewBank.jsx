import React from "react"
import { Link } from "react-router-dom"
import { Heart } from "lucide-react"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useLearnText from "../../hooks/useLearnText"
import useServerReviewBank from "../../hooks/useServerReviewBank"
import { playPath, practicePath } from "../../utils/catGamePaths"
import { SERVER_REVIEW_MASTERED, SERVER_REVIEW_SIZE } from "../../utils/catGameServer"
import LoadState from "../LoadState"
import SectionHeader from "../SectionHeader"
import ServerErrorCard from "../ServerErrorCard"

/** Tên kỹ năng: 4 kỹ năng, hoặc trọng tâm Từ vựng / Ngữ pháp. */
const skillName = (c, sk) => c.skills[sk] || c.focus[sk] || sk

/**
 * Review Bank đọc từ server (GET /v1/learn/review/bank), cho /:lang/game/practice/review khi Lộ trình học ở server.
 * Server chưa có lịch ôn ngắt quãng (ngày đến hạn) và không trả các mục đã thành thạo, nên trang chỉ có Review
 * Challenge, điểm yếu theo kỹ năng và danh sách tối đa 50 mục sai gần nhất.
 */
const ServerReviewBank = ({ lang }) => {
  const g = useCatGameText()
  const b = g.practice.bank
  const s = b.server
  const c = useLearnText().curriculum
  const { query } = useServerReviewBank(lang)
  const data = query.data
  const header = (
    <SectionHeader
      title={b.title}
      subtitle={data ? fmt(s.summary, { n: data.total }) : undefined}
      backTo={practicePath(lang)}
      backLabel={g.tabs.practice}
    />
  )
  if (!data) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        {query.error ? (
          <ServerErrorCard error={query.error} onRetry={query.refetch} retrying={query.isFetching} />
        ) : (
          <LoadState />
        )}
      </div>
    )
  }

  const areas = [...(data.bySkill || [])].sort((x, y) => y.count - x.count)
  const top = Math.max(1, ...areas.map((a) => a.count))
  const items = data.items || []

  return (
    <div className="flex flex-col gap-5">
      {header}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <section className="g-card p-4" aria-labelledby="rv-challenge">
            <h2 id="rv-challenge" className="g-display font-extrabold">
              {b.challenge.title}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--g-muted)]">
              <Heart size={14} className="shrink-0 text-[var(--g-red)]" aria-hidden="true" />
              {fmt(s.challenge, { size: SERVER_REVIEW_SIZE, max: GAME_RULES.maxLives })}
            </p>
            <p className="mt-1 text-sm text-[var(--g-muted)]">{fmt(s.rule, { n: SERVER_REVIEW_MASTERED })}</p>
            {data.total ? (
              <Link to={playPath(lang, "practice", "review")} className="g-btn mt-3 w-full">
                {b.challenge.start}
              </Link>
            ) : (
              <button type="button" className="g-btn mt-3 w-full" disabled>
                {b.challenge.start}
              </button>
            )}
          </section>

          <section className="g-card p-4" aria-labelledby="rv-weak">
            <h2 id="rv-weak" className="g-display font-extrabold">
              {b.weak.title}
            </h2>
            {areas.length ? (
              <ul className="mt-2 flex flex-col gap-2">
                {areas.map((a) => (
                  <li
                    key={a.skill}
                    className="flex items-center gap-3 rounded-xl border border-[var(--g-line)] px-3 py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">{skillName(c, a.skill)}</span>
                      <span className="g-bar mt-1.5 block" aria-hidden="true">
                        <i style={{ width: `${(a.count / top) * 100}%` }} />
                      </span>
                    </span>
                    <span className="text-sm tabular-nums text-[var(--g-muted)]">{a.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-[var(--g-muted)]">{s.empty}</p>
            )}
          </section>
        </div>

        <section className="g-card p-4" aria-labelledby="rv-list">
          <h2 id="rv-list" className="g-display font-extrabold">
            {b.list.title}
          </h2>
          {items.length ? (
            <>
              <ul className="mt-3 divide-y divide-[var(--g-line)]">
                {items.map((it) => (
                  <li key={it.reviewItemId} className="flex items-start gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block text-sm" lang={lang}>
                        {it.previewText || b.challenge.title}
                      </span>
                      <span className="text-xs text-[var(--g-muted)]">{skillName(c, it.skill)}</span>
                    </span>
                    <span className="g-tag shrink-0 tabular-nums">
                      {fmt(s.streak, { n: it.consecutiveCorrect, max: SERVER_REVIEW_MASTERED })}
                    </span>
                  </li>
                ))}
              </ul>
              {data.total > items.length && (
                <p className="mt-2 text-xs text-[var(--g-muted)]">
                  {fmt(s.more, { shown: items.length, n: data.total })}
                </p>
              )}
            </>
          ) : (
            <p className="py-8 text-center text-sm text-[var(--g-muted)]">{s.empty}</p>
          )}
        </section>
      </div>
    </div>
  )
}

export default ServerReviewBank
