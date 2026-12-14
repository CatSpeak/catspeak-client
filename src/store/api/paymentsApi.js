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
    checkout: builder.mutation({
      query: ({ idempotencyKey, ...body }) => ({
        url: "v1/Payments/checkout",
        method: "POST",
        body,
        headers: {
          "X-Idempotency-Key":
            idempotencyKey ||
            (typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}`),
        },
      }),
    }),
    repay: builder.mutation({
      query: ({ paymentId, idempotencyKey, ...body }) => ({
        url: `v1/Payments/repay/${paymentId}`,
        method: "POST",
        body,
        headers: {
          "X-Idempotency-Key":
            idempotencyKey ||
            (typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}`),
        },
      }),
    }),
    cancelPayment: builder.mutation({
      query: (paymentId) => ({
        url: `v1/Payments/cancel/${paymentId}`,
        method: "POST",
      }),
      invalidatesTags: ["PaymentHistory"],
    }),
    getPaymentHistory: builder.query({
      query: () => "v1/Payments/history",
      // Provide tags so we can invalidate this query after a successful checkout/repay/report
      providesTags: ["PaymentHistory"],
    }),
    getPaymentResult: builder.query({
      query: (orderCode) => ({
        url: "v1/Payments/result",
        params: { orderCode },
      }),
    }),
    reportPaymentIssue: builder.mutation({
      query: (formData) => ({
        url: "v1/Payments/report",
        method: "POST",
        // When sending FormData, DO NOT set the Content-Type header manually.
        // The browser will automatically set it with the correct boundary.
        body: formData,
      }),
      invalidatesTags: ["PaymentHistory"],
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
  useCheckoutMutation,
  useRepayMutation,
  useCancelPaymentMutation,
  useGetPaymentHistoryQuery,
  useGetPaymentResultQuery,
  useReportPaymentIssueMutation,
  useLookupLearnerQuery,
  useLazyLookupLearnerQuery,
} = paymentsApi
