import React, { useState } from "react"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import { useGetCatXuTransactionsQuery } from "../../api/catGameApi"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"

/** Một trang lịch sử (GET /v1/games/catxu/transactions). Bấm "Xem thêm" thì hiện trang sau ngay bên dưới. */
const HistoryPage = ({ cursor, num, dateOf }) => {
  const t = useCatGameText().wallet.history
  const page = useGetCatXuTransactionsQuery({ cursor })
  const [more, setMore] = useState(false)
  if (!page.data) {
    return page.error ? (
      <li className="py-2">
        <ServerErrorCard error={page.error} onRetry={page.refetch} retrying={page.isFetching} />
      </li>
    ) : (
      <li className="py-2">
        <LoadState />
      </li>
    )
  }
  const { items, nextCursor } = page.data
  if (!cursor && !items.length) return <li className="py-6 text-center text-sm text-[var(--g-muted)]">{t.empty}</li>
  return (
    <>
      {items.map((tx) => (
        <li key={tx.id} className="flex items-center gap-3 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block text-sm">{tx.noteVi || tx.source}</span>
            <span className="text-xs text-[var(--g-muted)]">{dateOf(tx.createdAtUtc)}</span>
          </span>
          <span className="text-right tabular-nums">
            <b className={`block ${tx.amount < 0 ? "text-[var(--g-red)]" : "text-emerald-700 dark:text-emerald-300"}`}>
              {tx.amount > 0 ? "+" : ""}
              {num(tx.amount)}
            </b>
            <small className="text-[var(--g-muted)]">{fmt(t.after, { n: num(tx.balanceAfter) })}</small>
          </span>
        </li>
      ))}
      {nextCursor &&
        (more ? (
          <HistoryPage cursor={nextCursor} num={num} dateOf={dateOf} />
        ) : (
          <li className="pt-3">
            <button type="button" className="g-btn is-ghost is-small w-full" onClick={() => setMore(true)}>
              {t.more}
            </button>
          </li>
        ))}
    </>
  )
}

/**
 * Lịch sử CatXu của tài khoản, mới nhất trước. Ghi chú (`noteVi`) do server viết bằng tiếng Việt cho mọi ngôn ngữ
 * giao diện.
 */
const CatXuHistory = ({ num }) => {
  const g = useCatGameText()
  const t = g.wallet.history
  const dateFormat = new Intl.DateTimeFormat(g.numberLocale, { dateStyle: "short", timeStyle: "short" })
  const dateOf = (iso) => dateFormat.format(new Date(iso))
  return (
    <section aria-labelledby="wallet-history" className="g-card p-4">
      <h2 id="wallet-history" className="g-display font-extrabold">
        {t.title}
      </h2>
      <ul className="mt-2 divide-y divide-[var(--g-line)]">
        <HistoryPage cursor={null} num={num} dateOf={dateOf} />
      </ul>
    </section>
  )
}

export default CatXuHistory
