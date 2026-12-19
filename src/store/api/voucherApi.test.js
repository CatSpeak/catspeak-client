// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"
import {
  buildLookupVoucherRequest,
  buildVouchersForClassUrl,
  normalizeVoucherLookupResponse,
} from "./voucherApi"

describe("voucherApi class checkout contracts", () => {
  it("passes orderAmount to getVouchersForClass when provided", () => {
    const url = buildVouchersForClassUrl({
      classId: 7,
      learnersCount: 2,
      orderAmount: 500000,
    })

    expect(url).toBe("/vouchers/class/7?learnersCount=2&orderAmount=500000")
  })

  it("omits orderAmount when the caller does not know it yet", () => {
    const url = buildVouchersForClassUrl({
      classId: 7,
      learnersCount: 1,
    })

    expect(url).toBe("/vouchers/class/7?learnersCount=1")
  })

  it("builds a POST lookup for manual and point-redemption codes", () => {
    const request = buildLookupVoucherRequest({
      classId: 7,
      code: "CAT-AB12CD",
      learnersCount: 1,
      orderAmount: 250000,
    })

    expect(request).toEqual({
      url: "/vouchers/class/7/lookup",
      method: "POST",
      body: {
        code: "CAT-AB12CD",
        learnersCount: 1,
        orderAmount: 250000,
      },
    })
  })

  it("normalizes the lookup response including machine error codes", () => {
    const result = normalizeVoucherLookupResponse({
      data: {
        eligible: false,
        voucher: null,
        ineligibleReasonCode: "MIN_ORDER_AMOUNT_NOT_MET",
        ineligibleReason: "Below minimum",
        errorCode: "MIN_ORDER_AMOUNT_NOT_MET",
      },
    })

    expect(result).toEqual({
      eligible: false,
      voucher: null,
      ineligibleReasonCode: "MIN_ORDER_AMOUNT_NOT_MET",
      ineligibleReason: "Below minimum",
      errorCode: "MIN_ORDER_AMOUNT_NOT_MET",
    })
  })
})
