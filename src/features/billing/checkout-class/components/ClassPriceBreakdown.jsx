import { formatCurrency } from "../../utils/checkoutUtils"

export default function ClassPriceBreakdown({ unitPrice, learnersCount, tc }) {
  return (
    <section className="text-sm text-secondary">
      <dl>
        <div className="flex justify-between gap-2">
          <dt>{tc.unitPrice}</dt>
          <dd className="tabular-nums text-black dark:text-white">
            {unitPrice === 0 ? tc.free : formatCurrency(unitPrice)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>{tc.learnerCount}</dt>
          <dd className="tabular-nums text-black dark:text-white">
            {learnersCount}
          </dd>
        </div>
      </dl>
    </section>
  )
}
