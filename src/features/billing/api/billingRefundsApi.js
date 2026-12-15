import { baseApi } from "@/store/api/baseApi"

/**
 * Ticket #27D: billing refunds API surface (`v1/billing/refunds`).
 *
 * The backend (Ticket #27B) owns every authoritative amount, split-tender
 * allocation and eligibility decision. The client only renders the
 * `RefundPreviewResponse` it receives; it never derives refund math locally.
 */

const buildIdempotencyKey = (idempotencyKey) =>
  idempotencyKey ||
  (typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

/** Canonical refund statuses (wire values). */
export const REFUND_STATUS = Object.freeze({
  T0Pending: "T0Pending",
  AwaitingDestinationChoice: "AwaitingDestinationChoice",
  PendingApproval: "PendingApproval",
  PendingSecondApproval: "PendingSecondApproval",
  ApprovedForDisbursement: "ApprovedForDisbursement",
  Disbursing: "Disbursing",
  NeedsBankCorrection: "NeedsBankCorrection",
  Succeeded: "Succeeded",
  Rejected: "Rejected",
  CancelledByUser: "CancelledByUser",
  Failed: "Failed",
})

/** Canonical refund destination types (wire values). */
export const REFUND_DESTINATION = Object.freeze({
  WalletPaidCredit: "WalletPaidCredit",
  OriginalGateway: "OriginalGateway",
  PayOsBankTransfer: "PayOsBankTransfer",
})

/**
 * Normalizes a bank account holder name the way NAPAS compensation expects:
 * uppercase ASCII letters, digits and single spaces, max 70 chars.
 */
export const normalizeBankHolderName = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 70)

/** NAPAS beneficiary account numbers are 6-19 alphanumeric characters. */
export const isValidNapasAccountNumber = (value) =>
  /^[A-Za-z0-9]{6,19}$/.test(String(value ?? ""))

export const billingRefundsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    previewBillingRefund: builder.mutation({
      query: ({ paymentOrderId, enrollmentIds, destinationType }) => ({
        url: "v1/billing/refunds/preview",
        method: "POST",
        body: { paymentOrderId, enrollmentIds, destinationType },
      }),
    }),

    createBillingRefund: builder.mutation({
      query: ({ idempotencyKey, ...body }) => ({
        url: "v1/billing/refunds",
        method: "POST",
        body,
        headers: {
          "X-Idempotency-Key": buildIdempotencyKey(idempotencyKey),
        },
      }),
      invalidatesTags: [
        "RefundHistory",
        "Wallet",
        "BillingOrders",
        "BillingSubscriptions",
      ],
    }),

    getBillingRefunds: builder.query({
      query: ({ status, page, pageSize } = {}) => ({
        url: "v1/billing/refunds",
        params: {
          status: status || undefined,
          page,
          pageSize,
        },
      }),
      providesTags: ["RefundHistory"],
    }),

    getBillingRefundDetail: builder.query({
      query: (refundId) => ({
        url: `v1/billing/refunds/${encodeURIComponent(String(refundId))}`,
      }),
      providesTags: (result, error, refundId) => [
        { type: "RefundHistory", id: refundId },
        "RefundHistory",
      ],
    }),

    withdrawBillingRefund: builder.mutation({
      query: ({ refundId, reason }) => ({
        url: `v1/billing/refunds/${encodeURIComponent(String(refundId))}/withdraw`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: [
        "RefundHistory",
        "Wallet",
        "BillingOrders",
        "BillingSubscriptions",
      ],
    }),

    selectBillingRefundDestination: builder.mutation({
      query: ({
        refundId,
        destinationType,
        bankBin,
        accountNumber,
        confirmAccountNumber,
        accountHolderName,
      }) => ({
        url: `v1/billing/refunds/${encodeURIComponent(String(refundId))}/destination`,
        method: "POST",
        body: {
          destinationType,
          bankBin,
          accountNumber,
          confirmAccountNumber,
          accountHolderName,
        },
      }),
      invalidatesTags: [
        "RefundHistory",
        "Wallet",
        "BillingOrders",
        "BillingSubscriptions",
      ],
    }),

    resubmitBillingRefundBankDetails: builder.mutation({
      query: ({
        refundId,
        bankBin,
        accountNumber,
        confirmAccountNumber,
        accountHolderName,
      }) => ({
        url: `v1/billing/refunds/${encodeURIComponent(String(refundId))}/bank-details`,
        method: "POST",
        body: {
          bankBin,
          accountNumber,
          confirmAccountNumber,
          accountHolderName,
        },
      }),
      invalidatesTags: [
        "RefundHistory",
        "Wallet",
        "BillingOrders",
        "BillingSubscriptions",
      ],
    }),

    convertBillingRefundToWallet: builder.mutation({
      query: ({ refundId }) => ({
        url: `v1/billing/refunds/${encodeURIComponent(String(refundId))}/convert-to-wallet`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: [
        "RefundHistory",
        "Wallet",
        "BillingOrders",
        "BillingSubscriptions",
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  usePreviewBillingRefundMutation,
  useCreateBillingRefundMutation,
  useGetBillingRefundsQuery,
  useGetBillingRefundDetailQuery,
  useWithdrawBillingRefundMutation,
  useSelectBillingRefundDestinationMutation,
  useResubmitBillingRefundBankDetailsMutation,
  useConvertBillingRefundToWalletMutation,
} = billingRefundsApi
