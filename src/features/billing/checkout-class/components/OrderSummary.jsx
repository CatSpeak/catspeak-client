import { AnimatePresence, motion as Motion, useReducedMotion } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import AnimatedAmount from "./AnimatedAmount"
import CheckoutAction from "./CheckoutAction"
import ClassPriceBreakdown from "./ClassPriceBreakdown"
import PaymentBreakdown from "./PaymentBreakdown"
import {
  calculateVoucherDiscountsSequential,
  formatCurrency,
} from "../../utils/checkoutUtils"

const OrderSummary = ({
  unitPrice,
  learnersCount,
  selectedVouchers,
  onCheckout,
  isProcessing,
  t,
}) => {
  const tc = t.billing.checkoutClass
  const reduceMotion = useReducedMotion()
  const layoutMotion = {
    layout: reduceMotion ? false : "position",
    transition: reduceMotion
      ? { duration: 0 }
      : {
          layout: M3_MOTION.standard.spatial.fast,
          opacity: M3_MOTION.standard.effects.fast,
        },
  }
  const fadeMotion = {
    ...layoutMotion,
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  }
  const isFreeClass = unitPrice === 0
  const subtotal = unitPrice * learnersCount
  const { details, totalDiscount } = calculateVoucherDiscountsSequential(
    selectedVouchers,
    subtotal,
  )
  const totalPayment = Math.max(0, subtotal - totalDiscount)

  return (
    <section className="relative flex flex-col gap-4 text-foreground dark:text-white">
      <h2 className="text-base font-bold">{tc.orderSummary}</h2>
      <ClassPriceBreakdown {...{ unitPrice, learnersCount, tc }} />
      <AnimatePresence initial={false} mode="popLayout">
        {!isFreeClass && details.length > 0 && (
          <Motion.dl key="deductions" {...fadeMotion} className="relative text-sm text-secondary dark:text-[#AAAAAA]">
            <AnimatePresence initial={false} mode="popLayout">
              {details.map(({ id, code, discountAmount }) => (
                <Motion.div key={id} {...fadeMotion} className="flex justify-between gap-2">
                  <dt className="min-w-0 break-words">{code}</dt>
                  <dd className="shrink-0 tabular-nums text-black dark:text-white">
                    <AnimatedAmount waitForLayout value={formatCurrency(discountAmount ? -discountAmount : 0)} />
                  </dd>
                </Motion.div>
              ))}
            </AnimatePresence>
          </Motion.dl>
        )}
      </AnimatePresence>
      <PaymentBreakdown
        originalPrice={subtotal}
        layoutMotion={layoutMotion}
        fadeMotion={fadeMotion}
        {...{ totalDiscount, totalPayment, isFreeClass, tc }}
      />
      <Motion.div {...layoutMotion}>
        <CheckoutAction {...{ onCheckout, isProcessing, isFreeClass, tc }} />
      </Motion.div>
    </section>
  )
}

export default OrderSummary
