/**
 * Pure client preview financial calculation contracts matching `spec.md` §10.
 * Authoritative financial math executes identically inside `cath-billing`.
 */

/**
 * Computes split-tender wallet allocation (FIFO active promo lots by earliest
 * expiration, then paid credit) and remaining gateway due in VND.
 */
export function computeSplitTender(
  orderVnd,
  promoLots = [],
  paidVnd = 0,
  useWallet = false,
  isTopUp = false,
) {
  if (!useWallet || isTopUp) {
    return { promoUsedVnd: 0, paidUsedVnd: 0, gatewayDueVnd: orderVnd, lotBurns: [] }
  }
  const activeLots = [...(Array.isArray(promoLots) ? promoLots : [])]
    .filter((l) => l && l.status === "Active" && l.remainingVnd > 0)
    .sort((a, b) => new Date(a.expiresAtUtc) - new Date(b.expiresAtUtc))
  let remaining = orderVnd
  let promoUsedVnd = 0
  const lotBurns = []
  for (const lot of activeLots) {
    if (remaining <= 0) break
    const take = Math.min(remaining, lot.remainingVnd)
    promoUsedVnd += take
    remaining -= take
    lotBurns.push({ lotId: lot.id, usedVnd: take })
  }
  const paidUsedVnd = Math.min(remaining, paidVnd)
  return {
    promoUsedVnd,
    paidUsedVnd,
    gatewayDueVnd: remaining - paidUsedVnd,
    lotBurns,
  }
}

/**
 * Computes cash-basis subscription upgrade proration (excluding promo credit and vouchers).
 */
export function computeProration(
  remainingDays,
  totalDays,
  gatewayVnd,
  paidWalletVnd,
  newPlanVnd,
) {
  const ratio = totalDays > 0 ? Math.max(0, Math.min(1, remainingDays / totalDays)) : 0
  const prorationCreditVnd = Math.floor((gatewayVnd + paidWalletVnd) * ratio) // excludes Promo & vouchers
  return {
    prorationCreditVnd,
    netDueVnd: Math.max(0, newPlanVnd - prorationCreditVnd),
    surplusToPaidVnd: Math.max(0, prorationCreditVnd - newPlanVnd),
  }
}

/**
 * Computes proportional split-tender refund amounts for selected seats and refund rate in bps.
 */
export function computeProportionalRefund(order, selectedSeatIds, refundPercentBps) {
  const seats = order.seats.filter((s) => selectedSeatIds.includes(s.id))
  const seatRatio = order.seats.length
    ? seats.reduce((a, s) => a + s.grossVnd, 0) / order.grossVnd
    : 1
  const factor = (seatRatio * refundPercentBps) / 10000
  const targetTotalVnd = Math.floor(order.paidTotalVnd * factor)
  const maxGatewayAvail = Math.max(0, order.gatewayVnd - (order.refundedGatewayVnd || 0))
  let gw = Math.min(maxGatewayAvail, Math.floor(order.gatewayVnd * factor))
  let paid = Math.floor(order.paidWalletVnd * factor)
  const promo = Math.floor(order.promoWalletVnd * factor)
  const rem = Math.max(0, targetTotalVnd - (gw + paid + promo))
  const gwTop = Math.min(rem, maxGatewayAvail - gw)
  gw += gwTop
  paid += rem - gwTop
  return {
    gatewayRefundVnd: gw,
    paidWalletRefundVnd: paid,
    promoWalletRefundVnd: promo,
    totalRefundVnd: gw + paid + promo,
  }
}

/**
 * Normalizes a wallet API DTO (`activeLots` or summary `promoBalanceVnd`) into
 * `computeSplitTender`-compatible promo lots.
 */
export function resolveWalletPromoLots(wallet) {
  if (!wallet) return []
  if (Array.isArray(wallet.activeLots) && wallet.activeLots.length > 0) {
    return wallet.activeLots.map((lot, index) => ({
      id: lot.id ?? index + 1,
      status: lot.status || "Active",
      remainingVnd: Math.max(0, Number(lot.remainingVnd ?? lot.remainingAmountVnd ?? 0)),
      expiresAtUtc: lot.expiresAtUtc || "9999-12-31T23:59:59Z",
    }))
  }
  const promoBalanceVnd = Math.max(0, Number(wallet.promoBalanceVnd || 0))
  if (promoBalanceVnd > 0) {
    return [
      {
        id: "wallet-promo-summary",
        status: "Active",
        remainingVnd: promoBalanceVnd,
        expiresAtUtc: "9999-12-31T23:59:59Z",
      },
    ]
  }
  return []
}
