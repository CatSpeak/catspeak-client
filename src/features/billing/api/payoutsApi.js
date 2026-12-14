import { baseApi } from "@/store/api/baseApi"

/**
 * Normalizes GET /api/v1/payouts/history responses into a plain array.
 * The endpoint may return a bare array or an envelope ({ data } / { items }).
 */
export const normalizePayoutHistory = (response) => {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.items)) return response.items
  return []
}

/**
 * Normalizes GET /api/v1/billing/instructor/b2b-invoices into a plain array,
 * tolerating the same bare-array / envelope shapes as the payout history.
 */
export const normalizeB2BInvoices = (response) => normalizePayoutHistory(response)

const TAX_BASE_URL = "v1/billing/instructor"

export const payoutsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPayoutHistory: builder.query({
      query: () => "v1/payouts/history",
      transformResponse: normalizePayoutHistory,
    }),
    // Ticket #30: teacher tax profile & B2B e-invoice surface (BillingInstructorTaxController).
    getInstructorTaxProfile: builder.query({
      query: () => `${TAX_BASE_URL}/tax-profile`,
      providesTags: ["InstructorTaxProfile"],
    }),
    submitInstructorTaxProfile: builder.mutation({
      query: (body) => ({
        url: `${TAX_BASE_URL}/tax-profile`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["InstructorTaxProfile"],
    }),
    uploadTaxCommitmentDocument: builder.mutation({
      query: (formData) => ({
        url: `${TAX_BASE_URL}/tax-profile/commitment-document`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["InstructorTaxProfile"],
    }),
    getInstructorB2BInvoices: builder.query({
      query: () => `${TAX_BASE_URL}/b2b-invoices`,
      transformResponse: normalizeB2BInvoices,
      providesTags: ["InstructorB2BInvoices"],
    }),
    submitInstructorB2BInvoice: builder.mutation({
      query: (formData) => ({
        url: `${TAX_BASE_URL}/b2b-invoices`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["InstructorB2BInvoices"],
    }),
    getInstructorTaxPreview: builder.query({
      query: ({ grossPayoutVnd }) => ({
        url: `${TAX_BASE_URL}/tax-preview`,
        params: { grossPayoutVnd },
      }),
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetPayoutHistoryQuery,
  useGetInstructorTaxProfileQuery,
  useSubmitInstructorTaxProfileMutation,
  useUploadTaxCommitmentDocumentMutation,
  useGetInstructorB2BInvoicesQuery,
  useSubmitInstructorB2BInvoiceMutation,
  useGetInstructorTaxPreviewQuery,
  useLazyGetInstructorTaxPreviewQuery,
} = payoutsApi
