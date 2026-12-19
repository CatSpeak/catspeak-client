import { baseApi } from "./baseApi"

export const buildVouchersForClassUrl = ({
  classId,
  learnersCount = 1,
  orderAmount,
}) => {
  const params = new URLSearchParams()
  params.append("learnersCount", String(learnersCount))
  if (orderAmount !== undefined && orderAmount !== null) {
    params.append("orderAmount", String(orderAmount))
  }
  return `/vouchers/class/${classId}?${params.toString()}`
}

export const buildLookupVoucherRequest = ({
  classId,
  code,
  learnersCount = 1,
  orderAmount,
}) => ({
  url: `/vouchers/class/${classId}/lookup`,
  method: "POST",
  body: {
    code,
    learnersCount,
    orderAmount,
  },
})

export const normalizeVoucherLookupResponse = (response) => {
  const data = response?.data ?? response
  return {
    eligible: Boolean(data?.eligible),
    voucher: data?.voucher ?? null,
    ineligibleReasonCode: data?.ineligibleReasonCode ?? null,
    ineligibleReason: data?.ineligibleReason ?? null,
    errorCode: data?.errorCode ?? null,
  }
}

export const voucherApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // GET /api/vouchers/class/{classId}
    getVouchersForClass: builder.query({
      query: buildVouchersForClassUrl,
      transformResponse: (response) => {
        // Normalize: response may already be unwrapped by baseApi
        const data = response?.data ?? response
        return {
          availableVouchers: data?.availableVouchers ?? [],
          suggestedTags: data?.suggestedTags ?? [],
          notApplicableForClass: data?.notApplicableForClass ?? [],
          notEligible: data?.notEligible ?? [],
          expired: data?.expired ?? [],
          exhausted: data?.exhausted ?? [],
        }
      },
    }),

    // POST /api/vouchers/class/{classId}/lookup
    // Validates a manually entered code (standard voucher or CAT-XXXXXX
    // point-redemption code) without mutating the checkout selection.
    lookupVoucherForClass: builder.mutation({
      query: buildLookupVoucherRequest,
      transformResponse: normalizeVoucherLookupResponse,
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetVouchersForClassQuery,
  useLookupVoucherForClassMutation,
} = voucherApi
