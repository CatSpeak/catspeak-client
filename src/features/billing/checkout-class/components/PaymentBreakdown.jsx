import { AnimatePresence, motion as Motion } from "framer-motion"
import { formatCurrency } from "../../utils/checkoutUtils"
import AnimatedAmount from "./AnimatedAmount"

export default function PaymentBreakdown({
  originalPrice,
  totalDiscount,
  totalPayment,
  isFreeClass,
  layoutMotion,
  fadeMotion,
  tc,
}) {
  return (
    <Motion.section {...layoutMotion} className="border-t border-border pt-4 text-sm text-secondary">
      <dl className="relative">
        <AnimatePresence initial={false} mode="popLayout">
          {totalDiscount > 0 && (
            <Motion.div key="savings" {...fadeMotion} className="flex justify-between gap-2">
              <dt>{tc.totalSavings}</dt>
              <dd className="tabular-nums text-black dark:text-white">
                <AnimatedAmount waitForLayout value={formatCurrency(totalDiscount)} />
              </dd>
            </Motion.div>
          )}
        </AnimatePresence>
        <Motion.div {...layoutMotion} className="flex justify-between gap-2 font-semibold text-black dark:text-white">
          <dt>{tc.totalPayment}</dt>
          <dd className="flex flex-wrap items-baseline justify-end gap-x-1 text-right tabular-nums">
            {totalDiscount > 0 && (
              <span className="whitespace-nowrap font-normal text-secondary dark:text-[#AAAAAA]">
                <span className="sr-only">{tc.originalPrice} </span>
                <s><AnimatedAmount value={formatCurrency(originalPrice)} /></s>
              </span>
            )}
            <span className="whitespace-nowrap">
              {isFreeClass ? tc.free : <AnimatedAmount waitForLayout value={formatCurrency(totalPayment)} />}
            </span>
          </dd>
        </Motion.div>
      </dl>
      {isFreeClass && <p className="mt-1">{tc.freeClassNote}</p>}
    </Motion.section>
  )
}
