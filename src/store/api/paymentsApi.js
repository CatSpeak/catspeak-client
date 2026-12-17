import { baseApi } from "./baseApi"

const buildIdempotencyKey = (idempotencyKey) =>
  idempotencyKey ||
  (typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export const paymentsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Ticket 23D: unified PayOS/wallet checkout (WalletTopUp, VoucherDeposit,
    // ClassOpeningFee, ClassEnrollment, Subscription).
    createBillingCheckout: builder.mutation({
      query: ({ idempotencyKey, ...body }) => ({
        url: "v1/billing/checkout",
        method: "POST",
        body,
        headers: {
          "X-Idempotency-Key": buildIdempotencyKey(idempotencyKey),
        },
      }),
      invalidatesTags: [
        "Wallet",
        "BillingOrders",
        "PaymentHistory",
        "BillingSubscriptions",
        "PlanUsage",
      ],
    }),
    getBillingOrder: builder.query({
      query: (orderCode) => ({
        url: `v1/billing/orders/${encodeURIComponent(String(orderCode))}`,
      }),
      providesTags: (result, error, orderCode) => [
        { type: "BillingOrders", id: String(orderCode) },
        "BillingOrders",
      ],
    }),
    getBillingOrders: builder.query({
      query: (params = {}) => ({
        url: "v1/billing/orders",
        params,
      }),
      providesTags: ["BillingOrders"],
    }),
    getLearnerWallet: builder.query({
      query: () => "v1/billing/wallet",
      providesTags: ["Wallet"],
    }),
    // Ticket #25: cached FX snapshot used by the PayPal presentment currency
    // selector. Reads `[{ currency, rateToVnd, source, fetchedAtUtc, isStale }]`.
    getBillingFxRates: builder.query({
      query: () => "v1/billing/fx-rates",
    }),
    getPaymentHistory: builder.query({
      query: () => "v1/Payments/history",
      providesTags: ["PaymentHistory"],
    }),
    getPaymentResult: builder.query({
      query: (orderCode) => ({
        url: "v1/Payments/result",
        params: { orderCode },
      }),
    }),
    lookupLearner: builder.query({
      query: ({ email, classId, currentAccountIds }) => {
        const params = new URLSearchParams()
        if (email) params.append("email", email)
        if (classId) params.append("classId", classId)
        if (currentAccountIds?.length > 0) params.append("currentAccountIds", currentAccountIds.join(","))
        
        return {
          url: `v1/Payments/checkout/lookup-learner?${params.toString()}`,
          method: "GET",
        }
      },
    }),
  }),
  overrideExisting: false,
})

export const {
  useCreateBillingCheckoutMutation,
  useGetBillingOrderQuery,
  useGetBillingOrdersQuery,
  useGetLearnerWalletQuery,
  useGetBillingFxRatesQuery,
  useGetPaymentHistoryQuery,
  useGetPaymentResultQuery,
  useLookupLearnerQuery,
  useLazyLookupLearnerQuery,
} = paymentsApi
