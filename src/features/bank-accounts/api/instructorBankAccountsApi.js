import { baseApi } from "@/store/api/baseApi"

const unwrapList = (response) => {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  return []
}

export const instructorBankAccountsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // 1. GET /api/v1/billing/banks - CatSpeak-owned NAPAS 247 catalog
    //    (active payout-supported banks only by default).
    getBanks: builder.query({
      query: (arg = {}) => {
        const { search, payoutOnly = true } =
          typeof arg === "string" ? { search: arg } : arg || {}
        return {
          url: "v1/billing/banks",
          params: {
            search: search?.trim() || undefined,
            payoutOnly,
          },
        }
      },
      transformResponse: unwrapList,
      providesTags: [{ type: "InstructorBankAccounts", id: "BANKS" }],
    }),

    // 2. GET /api/v1/billing/instructor/bank-accounts - Masked account history
    //    (`accountNumberMasked` only; the plaintext number never leaves the server).
    getInstructorBankAccounts: builder.query({
      query: () => "v1/billing/instructor/bank-accounts",
      transformResponse: unwrapList,
      providesTags: (result) => {
        const list = Array.isArray(result) ? result : []
        return [
          ...list.map(({ id }) => ({ type: "InstructorBankAccounts", id })),
          { type: "InstructorBankAccounts", id: "LIST" },
        ]
      },
    }),

    // 3. POST /api/v1/billing/instructor/bank-account/request-otp - double-entry
    //    validation + email OTP (60s resend cooldown / 5 failures => 15m lockout => 429).
    requestBankAccountOtp: builder.mutation({
      query: ({
        bankBin,
        accountNumber,
        confirmAccountNumber,
        accountHolderName,
        makePrimary = true,
      }) => ({
        url: "v1/billing/instructor/bank-account/request-otp",
        method: "POST",
        body: {
          bankBin,
          accountNumber,
          confirmAccountNumber,
          accountHolderName,
          makePrimary,
        },
      }),
    }),

    // 4. POST /api/v1/billing/instructor/bank-account/confirm - verify the email OTP
    //    and store the new primary masked account.
    confirmBankAccountChange: builder.mutation({
      query: ({ bankBin, otpCode }) => ({
        url: "v1/billing/instructor/bank-account/confirm",
        method: "POST",
        body: { bankBin, otpCode },
      }),
      invalidatesTags: [
        { type: "InstructorBankAccounts", id: "LIST" },
        { type: "InstructorBankAccounts", id: "BANKS" },
      ],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetBanksQuery,
  useGetInstructorBankAccountsQuery,
  useRequestBankAccountOtpMutation,
  useConfirmBankAccountChangeMutation,
} = instructorBankAccountsApi
