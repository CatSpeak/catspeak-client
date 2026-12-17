import { describe, expect, it } from "vitest"
import {
  computeProration,
  computeProportionalRefund,
  computeSplitTender,
  resolveWalletPromoLots,
} from "../billingMath"

describe("billingMath pure financial contracts (spec.md §10)", () => {
  describe("computeSplitTender", () => {
    const lots = [
      {
        id: "lot-later",
        status: "Active",
        remainingVnd: 40000,
        expiresAtUtc: "2027-03-01T00:00:00Z",
      },
      {
        id: "lot-expired",
        status: "Expired",
        remainingVnd: 99000,
        expiresAtUtc: "2026-01-01T00:00:00Z",
      },
      {
        id: "lot-empty",
        status: "Active",
        remainingVnd: 0,
        expiresAtUtc: "2026-12-01T00:00:00Z",
      },
      {
        id: "lot-soonest",
        status: "Active",
        remainingVnd: 30000,
        expiresAtUtc: "2026-12-20T00:00:00Z",
      },
    ]

    it("burns active promo lots in earliest-expiry FIFO order before paid credit", () => {
      const result = computeSplitTender(120000, lots, 35000, true, false)

      expect(result).toEqual({
        promoUsedVnd: 70000,
        paidUsedVnd: 35000,
        gatewayDueVnd: 15000,
        lotBurns: [
          { lotId: "lot-soonest", usedVnd: 30000 },
          { lotId: "lot-later", usedVnd: 40000 },
        ],
      })
    })

    it("stops burning once the order total is covered without touching later lots or paid credit", () => {
      const result = computeSplitTender(25000, lots, 50000, true, false)

      expect(result).toEqual({
        promoUsedVnd: 25000,
        paidUsedVnd: 0,
        gatewayDueVnd: 0,
        lotBurns: [{ lotId: "lot-soonest", usedVnd: 25000 }],
      })
    })

    it("returns full gatewayDueVnd when useWallet is false", () => {
      expect(computeSplitTender(120000, lots, 50000, false, false)).toEqual({
        promoUsedVnd: 0,
        paidUsedVnd: 0,
        gatewayDueVnd: 120000,
        lotBurns: [],
      })
    })

    it("forces wallet usage to zero when isTopUp is true even if useWallet is true", () => {
      expect(computeSplitTender(200000, lots, 50000, true, true)).toEqual({
        promoUsedVnd: 0,
        paidUsedVnd: 0,
        gatewayDueVnd: 200000,
        lotBurns: [],
      })
    })
  })

  describe("computeProration", () => {
    it("floors cash-basis proration credit and calculates netDueVnd", () => {
      // ratio = 10 / 30 = 0.3333..., (199000 + 0) * (10/30) = 66333.33 -> 66333
      const result = computeProration(10, 30, 150000, 49000, 299000)

      expect(result).toEqual({
        prorationCreditVnd: 66333,
        netDueVnd: 232667,
        surplusToPaidVnd: 0,
      })
    })

    it("returns zero proration credit when totalDays is zero or negative", () => {
      expect(computeProration(5, 0, 100000, 50000, 199000)).toEqual({
        prorationCreditVnd: 0,
        netDueVnd: 199000,
        surplusToPaidVnd: 0,
      })
      expect(computeProration(5, -3, 100000, 50000, 199000)).toEqual({
        prorationCreditVnd: 0,
        netDueVnd: 199000,
        surplusToPaidVnd: 0,
      })
    })

    it("clamps ratio to [0, 1] and emits surplusToPaidVnd when credit exceeds newPlanVnd", () => {
      expect(computeProration(45, 30, 200000, 100000, 150000)).toEqual({
        prorationCreditVnd: 300000,
        netDueVnd: 0,
        surplusToPaidVnd: 150000,
      })
      expect(computeProration(-5, 30, 200000, 100000, 150000)).toEqual({
        prorationCreditVnd: 0,
        netDueVnd: 150000,
        surplusToPaidVnd: 0,
      })
    })
  })

  describe("computeProportionalRefund", () => {
    it("allocates integer rounding remainder to gateway first up to available gateway cap", () => {
      const order = {
        grossVnd: 300000,
        paidTotalVnd: 300000,
        gatewayVnd: 100000,
        refundedGatewayVnd: 0,
        paidWalletVnd: 100000,
        promoWalletVnd: 100000,
        seats: [
          { id: 1, grossVnd: 100000 },
          { id: 2, grossVnd: 100000 },
          { id: 3, grossVnd: 100000 },
        ],
      }

      // 1 seat out of 3 at 10000 bps -> factor = 1/3
      // targetTotalVnd = floor(300000 * 1/3) = 100000
      // gw = floor(33333.33)=33333, paid=33333, promo=33333 -> rem = 1 -> gw gets +1
      const result = computeProportionalRefund(order, [1], 10000)

      expect(result).toEqual({
        gatewayRefundVnd: 33334,
        paidWalletRefundVnd: 33333,
        promoWalletRefundVnd: 33333,
        totalRefundVnd: 100000,
      })
    })

    it("caps gateway refund at gatewayVnd - refundedGatewayVnd and routes remainder to paidWalletRefundVnd", () => {
      const order = {
        grossVnd: 300000,
        paidTotalVnd: 300000,
        gatewayVnd: 100000,
        refundedGatewayVnd: 70000,
        paidWalletVnd: 100000,
        promoWalletVnd: 100000,
        seats: [
          { id: 1, grossVnd: 100000 },
          { id: 2, grossVnd: 100000 },
          { id: 3, grossVnd: 100000 },
        ],
      }

      // maxGatewayAvail = 30000; gw = min(30000, 33333) = 30000;
      // paid = 33333, promo = 33333; rem = 100000 - 96666 = 3334;
      // gwTop = min(3334, 0) = 0; paid += 3334 -> 36667
      const result = computeProportionalRefund(order, [2], 10000)

      expect(result).toEqual({
        gatewayRefundVnd: 30000,
        paidWalletRefundVnd: 36667,
        promoWalletRefundVnd: 33333,
        totalRefundVnd: 100000,
      })
      expect(result.gatewayRefundVnd).toBeLessThanOrEqual(
        order.gatewayVnd - order.refundedGatewayVnd,
      )
    })

    it("handles non-seat orders with partial refundPercentBps", () => {
      const order = {
        grossVnd: 200000,
        paidTotalVnd: 200000,
        gatewayVnd: 150000,
        refundedGatewayVnd: 0,
        paidWalletVnd: 50000,
        promoWalletVnd: 0,
        seats: [],
      }

      expect(computeProportionalRefund(order, [], 5000)).toEqual({
        gatewayRefundVnd: 75000,
        paidWalletRefundVnd: 25000,
        promoWalletRefundVnd: 0,
        totalRefundVnd: 100000,
      })
    })
  })

  describe("resolveWalletPromoLots", () => {
    it("normalizes activeLots and falls back to summary promoBalanceVnd", () => {
      expect(
        resolveWalletPromoLots({
          activeLots: [
            { id: 5, remainingAmountVnd: 25000, expiresAtUtc: "2027-01-01T00:00:00Z" },
          ],
        }),
      ).toEqual([
        {
          id: 5,
          status: "Active",
          remainingVnd: 25000,
          expiresAtUtc: "2027-01-01T00:00:00Z",
        },
      ])

      expect(resolveWalletPromoLots({ promoBalanceVnd: 50000 })).toEqual([
        {
          id: "wallet-promo-summary",
          status: "Active",
          remainingVnd: 50000,
          expiresAtUtc: "9999-12-31T23:59:59Z",
        },
      ])
    })
  })
})
