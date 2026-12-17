import { store } from "@/store"
import { baseApi, ensureRefresh } from "@/store/api/baseApi"
import { triggerFileDownloadFromResult } from "@/shared/utils/fileDownload"
import { isTrustedApiOrigin } from "@/shared/utils/authenticatedMedia"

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

const generateIdempotencyKey = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const buildPitCertificateFileName = (certificate = {}) => {
  const series = String(certificate?.seriesSymbol || "").replace(/[^A-Za-z0-9]/g, "_")
  const sequential = Number(certificate?.sequentialNumber)
  const sequence =
    Number.isFinite(sequential) && sequential > 0
      ? String(sequential).padStart(7, "0")
      : ""
  const safeId = String(certificate?.id ?? "").replace(/[^A-Za-z0-9_-]/g, "")
  return `03_TNCN_${series || "CERT"}_${sequence || safeId || "certificate"}.xml`
}

const getAccessToken = () => {
  const reduxToken = store.getState?.()?.auth?.token
  if (reduxToken) return reduxToken
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem("token") : null
  } catch {
    return null
  }
}

export const downloadInstructorPitCertificateXml = async (certificateId, certificate) => {
  if (certificateId == null || certificateId === "") {
    throw new Error("Missing certificate id")
  }
  const baseUrl = String(import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "")
  const targetUrl = `${baseUrl}/${TAX_BASE_URL}/pit-certificates/${encodeURIComponent(certificateId)}/download`
  if (!isTrustedApiOrigin(targetUrl)) {
    throw new Error("Untrusted API origin for PIT certificate download")
  }
  const performFetch = async () => {
    const token = getAccessToken()
    const headers = {}
    if (token) headers.Authorization = `Bearer ${token}`
    return fetch(targetUrl, {
      method: "GET",
      headers,
      credentials: "include",
    })
  }
  const initialToken = getAccessToken()
  let response = await performFetch()
  if (response?.status === 401 && initialToken) {
    const refreshed = await ensureRefresh(
      { getState: store.getState, dispatch: store.dispatch },
      {},
      "pit-certificate-401",
      initialToken,
    )
    if (refreshed) {
      response = await performFetch()
    }
  }
  if (!response?.ok) {
    throw new Error(`PIT certificate download failed (${response?.status || "network"})`)
  }
  const blob = await response.blob()
  triggerFileDownloadFromResult(
    blob,
    buildPitCertificateFileName(certificate || { id: certificateId }),
  )
  return blob
}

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
    // Ticket #31: instructor payout readiness, overview, items, on-demand & self-cancel.
    getInstructorPayoutOverview: builder.query({
      query: () => `${TAX_BASE_URL}/payout-overview`,
      providesTags: [
        "InstructorPayouts",
        "InstructorBankAccounts",
        "InstructorTaxProfile",
      ],
    }),
    getInstructorPayoutItems: builder.query({
      query: ({ page = 1, pageSize = 20 } = {}) => ({
        url: `${TAX_BASE_URL}/payout-items`,
        params: { page, pageSize },
      }),
      providesTags: ["InstructorPayouts"],
    }),
    createOnDemandPayout: builder.mutation({
      query: ({ sourceType }) => ({
        url: `${TAX_BASE_URL}/payouts/on-demand`,
        method: "POST",
        body: { sourceType },
        headers: { "Idempotency-Key": generateIdempotencyKey() },
      }),
      invalidatesTags: ["InstructorPayouts"],
    }),
    cancelOnDemandPayout: builder.mutation({
      query: ({ itemId, reason }) => ({
        url: `${TAX_BASE_URL}/payouts/${encodeURIComponent(itemId)}/cancel`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: ["InstructorPayouts"],
    }),
    getInstructorPayoutStatement: builder.query({
      query: (payoutItemId) => `${TAX_BASE_URL}/payouts/${payoutItemId}/statement`,
      providesTags: ["InstructorPayouts"],
    }),
    getInstructorPitCertificates: builder.query({
      query: ({ taxYear } = {}) => ({
        url: `${TAX_BASE_URL}/pit-certificates`,
        params: taxYear ? { taxYear } : undefined,
      }),
      providesTags: ["InstructorTaxProfile", "InstructorPayouts"],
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
  useGetInstructorPayoutOverviewQuery,
  useGetInstructorPayoutItemsQuery,
  useCreateOnDemandPayoutMutation,
  useCancelOnDemandPayoutMutation,
  useGetInstructorPayoutStatementQuery,
  useGetInstructorPitCertificatesQuery,
} = payoutsApi
