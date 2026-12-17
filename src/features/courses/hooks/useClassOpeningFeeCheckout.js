import { useCallback, useState } from "react"
import { useDispatch } from "react-redux"
import { useNavigate } from "react-router-dom"
import { toast } from "react-hot-toast"
import { coursesApi } from "@/store/api/coursesApi"
import { useCreateBillingCheckoutMutation } from "@/store/api/paymentsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  CLASS_OPENING_FEE_INVALIDATION_TAGS,
  buildClassOpeningFeeCheckoutBody,
} from "@/features/billing/utils/payosCheckout"

/**
 * Unified ClassOpeningFee checkout. Paid, wallet-only, and 0 VND/free classes
 * all settle through `v1/billing/checkout`; `BillingCheckoutService` returns a
 * Paid order for 0 VND fees and fulfills class creation asynchronously.
 */
export const useClassOpeningFeeCheckout = () => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [createBillingCheckout] = useCreateBillingCheckoutMutation()
  const [order, setOrder] = useState(null)
  const createSuccess = t?.courses?.createClass?.toastCreateSuccess

  const settleClassOpeningFee = useCallback((targetPath) => {
    dispatch(
      coursesApi.util.invalidateTags(CLASS_OPENING_FEE_INVALIDATION_TAGS),
    )
    toast.success(createSuccess || "Class created successfully!")
    navigate(
      typeof targetPath === "string" && targetPath
        ? targetPath
        : "/workspace/classes/all-classes",
    )
  }, [dispatch, navigate, createSuccess])

  const startClassOpeningFeeCheckout = useCallback(
    async (payload) => {
      // Surface the order through `classOpeningFeeOrder` so callers that render
      // `PayOSQrCheckoutPanel` inline (and tests driving this hook directly)
      // don't have to duplicate the state write. Wallet-only orders settle
      // immediately, so only gateway orders are published here.
      const order = await createBillingCheckout(
        buildClassOpeningFeeCheckoutBody(payload),
      ).unwrap()
      const isSettledPaid = String(order?.status || "").toLowerCase() === "paid"
      if (order && !order.isWalletOnly && !isSettledPaid) {
        setOrder(order)
      }
      return order
    },
    [createBillingCheckout],
  )

  const clearClassOpeningFeeOrder = useCallback(() => setOrder(null), [])

  return {
    classOpeningFeeOrder: order,
    setClassOpeningFeeOrder: setOrder,
    startClassOpeningFeeCheckout,
    settleClassOpeningFee,
    clearClassOpeningFeeOrder,
  }
}
