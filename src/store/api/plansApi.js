import { baseApi } from "./baseApi"

const buildIdempotencyKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const plansApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPlans: builder.query({
      query: () => "v1/Plans",
      providesTags: ["Plans"],
    }),
    getMyUsage: builder.query({
      query: () => "v1/Plans/my-usage",
      providesTags: ["PlanUsage"],
    }),
    // Same source the AI API enforces before starting a placement session
    // (GET /api/v1/Plans/placement-permission). my-usage derives features
    // differently and can disagree for Pro-tier accounts without an active
    // subscription.
    getPlacementPermission: builder.query({
      query: () => "v1/Plans/placement-permission",
      providesTags: ["PlanUsage"],
    }),
    // Ticket #26 / ADR-0006: plan-family subscription catalog + member overview.
    getBillingSubscriptionCatalog: builder.query({
      query: () => "v1/billing/subscriptions/plans",
      providesTags: ["Plans"],
    }),
    getBillingSubscriptionOverview: builder.query({
      query: () => "v1/billing/subscriptions/me",
      providesTags: ["BillingSubscriptions", "PlanUsage"],
    }),
    setWalletAutoDebit: builder.mutation({
      query: ({ subscriptionId, enabled }) => ({
        url: `v1/billing/subscriptions/${subscriptionId}/wallet-auto-debit`,
        method: "POST",
        body: { enabled },
      }),
      invalidatesTags: ["BillingSubscriptions", "PlanUsage"],
    }),
    previewSubscriptionUpgrade: builder.query({
      query: ({ subscriptionId, targetPlanId }) =>
        `v1/billing/subscriptions/${subscriptionId}/upgrade-preview?targetPlanId=${targetPlanId}`,
    }),
    upgradeSubscription: builder.mutation({
      query: ({ subscriptionId, targetPlanId }) => ({
        url: `v1/billing/subscriptions/${subscriptionId}/upgrade`,
        method: "POST",
        body: { targetPlanId },
        headers: {
          "X-Idempotency-Key": buildIdempotencyKey(),
        },
      }),
      invalidatesTags: ["BillingSubscriptions", "PlanUsage", "Wallet"],
    }),
    downgradeSubscription: builder.mutation({
      query: ({ subscriptionId, targetPlanId }) => ({
        url: `v1/billing/subscriptions/${subscriptionId}/downgrade`,
        method: "POST",
        body: { targetPlanId },
      }),
      invalidatesTags: ["BillingSubscriptions", "PlanUsage"],
    }),
    cancelSubscriptionAtPeriodEnd: builder.mutation({
      query: (arg) => {
        const subscriptionId =
          typeof arg === "object" ? arg.subscriptionId : arg
        return {
          url: `v1/billing/subscriptions/${subscriptionId}/cancel-at-period-end`,
          method: "POST",
        }
      },
      invalidatesTags: ["BillingSubscriptions", "PlanUsage"],
    }),
    resumeSubscription: builder.mutation({
      query: (arg) => {
        const subscriptionId =
          typeof arg === "object" ? arg.subscriptionId : arg
        return {
          url: `v1/billing/subscriptions/${subscriptionId}/resume`,
          method: "POST",
        }
      },
      invalidatesTags: ["BillingSubscriptions", "PlanUsage"],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetPlansQuery,
  useGetMyUsageQuery,
  useGetPlacementPermissionQuery,
  useGetBillingSubscriptionCatalogQuery,
  useGetBillingSubscriptionOverviewQuery,
  useSetWalletAutoDebitMutation,
  usePreviewSubscriptionUpgradeQuery,
  useUpgradeSubscriptionMutation,
  useDowngradeSubscriptionMutation,
  useCancelSubscriptionAtPeriodEndMutation,
  useResumeSubscriptionMutation,
} = plansApi
