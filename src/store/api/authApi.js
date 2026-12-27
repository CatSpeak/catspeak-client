import { baseApi } from "./baseApi"
import { socialApi } from "./social/socialApi"
import { setCredentials, logout } from "../slices/authSlice"
import { getAuthItem } from "@/shared/utils/authStorage"
import {
  clearRegistrationCorrectionToken,
  extractRegistrationCorrectionToken,
  setRegistrationCorrectionToken,
} from "@/features/auth/utils/registrationCorrectionToken"

/**
 * CS-10: keep the short-lived `registrationCorrectionToken` returned by the
 * Core API (register success, or login of an unactivated account) in memory.
 */
function rememberRegistrationCorrectionToken(payload) {
  const token = extractRegistrationCorrectionToken(payload)
  if (token) setRegistrationCorrectionToken(token)
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation({
      query: (credentials) => {
        const { remember: _remember, ...body } = credentials || {}
        return {
          url: "/Auth/login",
          method: "POST",
          body,
        }
      },

      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          const remember = arg?.remember !== undefined ? arg.remember : true
          dispatch(setCredentials({ ...data, remember }))
          dispatch(
            baseApi.util.invalidateTags([
              "PointsOverview",
              "PointsHistory",
              "VoucherTemplates",
              "VoucherInventory",
            ]),
          )
        } catch (error) {
          // CS-10: RTK Query rejects with `{ error: FetchBaseQueryError }`;
          // Track 1 nests the token in `body.data.registrationCorrectionToken`.
          rememberRegistrationCorrectionToken(
            error?.error?.data ?? error?.data,
          )
          // Handled by UI component
        }
      },
    }),
    // TASK-185: Sign in with a Google ID token. Brand-new accounts get the
    // "just registered" flag so the onboarding tour can auto-start.
    googleLogin: builder.mutation({
      query: ({ idToken, deviceInfo }) => ({
        url: "/auth/google-login",
        method: "POST",
        body: { idToken, deviceInfo },
      }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          if (data?.isNewUser === true) {
            try {
              sessionStorage.setItem("catspeak_just_registered", "true")
            } catch {
              // ignore storage errors
            }
          }
          dispatch(setCredentials(data))
          dispatch(
            baseApi.util.invalidateTags([
              "PointsOverview",
              "PointsHistory",
              "VoucherTemplates",
              "VoucherInventory",
            ]),
          )
        } catch {
          // Handled by UI component
        }
      },
    }),
    register: builder.mutation({
      query: (userData) => ({
        url: "/Auth/register",
        method: "POST",
        body: userData,
      }),
      async onQueryStarted(arg, { queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          rememberRegistrationCorrectionToken(data)
        } catch {
          // Handled by UI component
        }
      },
    }),
    refreshToken: builder.mutation({
      query: (tokenData) => ({
        url: "/Auth/refresh-token",
        method: "POST",
        body: tokenData,
      }),
      async onQueryStarted(arg, { dispatch, queryFulfilled, getState }) {
        try {
          const { data } = await queryFulfilled
          const { user } = getState().auth
          // Preserve existing user if not returned by refresh
          dispatch(
            setCredentials({
              ...data,
              user: data.user || user,
            }),
          )
        } catch {
          // Handled by refresh handler / component
        }
      },
    }),
    switchAccountType: builder.mutation({
      query: (body) => ({
        url: "/Auth/switch-account-type",
        method: "POST",
        body,
      }),
      async onQueryStarted(arg, { dispatch, queryFulfilled, getState }) {
        try {
          const { data } = await queryFulfilled
          const { user } = getState().auth
          dispatch(
            setCredentials({
              ...data,
              user: data.user || user,
            }),
          )
          // Reset the whole API cache so every query refetches under the new
          // account instead of serving stale data from the previous account.
          dispatch(baseApi.util.resetApiState())
          dispatch(socialApi.util.resetApiState())
        } catch (error) {
          console.error(error)
        }
      },
    }),

    logout: builder.mutation({
      query: (options) => {
        const refreshToken = options?.refreshToken ?? getAuthItem("refreshToken")
        const body = {}
        if (refreshToken) body.refreshToken = refreshToken
        if (options?.allDevices) body.allDevices = true
        return {
          url: "/Auth/logout",
          method: "POST",
          ...(Object.keys(body).length > 0 ? { body } : {}),
        }
      },

      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled
        } catch (err) {
          // The request is sent before the token is cleared; a failed logout
          // must not block clearing the local session below.
          console.error("Logout API call failed:", err)
        } finally {
          dispatch(logout())
          clearRegistrationCorrectionToken()
          dispatch(baseApi.util.resetApiState())
          dispatch(socialApi.util.resetApiState())
        }
      },
    }),
    getProfile: builder.query({
      query: () => ({
        url: "/Account/profile",
        method: "GET",
      }),
      providesTags: ["User"],
      // ISS-78: a valid token may arrive without a cached `localStorage.user`
      // (cleared storage, another tab, post-reload). Hydrate `state.auth.user`
      // from the real profile response, but never after a logout or role switch
      // replaced the token while this request was in flight.
      async onQueryStarted(arg, { dispatch, queryFulfilled, getState }) {
        const requestToken = getState().auth?.token
        try {
          const { data } = await queryFulfilled
          const currentAuth = getState().auth
          if (
            !requestToken ||
            !currentAuth?.token ||
            currentAuth.token !== requestToken
          ) {
            return
          }

          const rawProfile = data?.data ?? data
          if (!rawProfile || typeof rawProfile !== "object") return
          if (
            !rawProfile.accountId &&
            !rawProfile.id &&
            !rawProfile.email
          ) {
            return
          }

          const existingUser = currentAuth.user || {}
          const resolvedAvatar =
            rawProfile.avatarImageUrl ??
            rawProfile.avatarUrl ??
            existingUser.avatarImageUrl ??
            existingUser.avatarUrl
          const hydratedUser = {
            ...existingUser,
            ...rawProfile,
            accountId:
              rawProfile.accountId ?? rawProfile.id ?? existingUser.accountId,
            accountType:
              rawProfile.accountType ?? existingUser.accountType ?? "Student",
            ...(resolvedAvatar !== undefined
              ? {
                  avatarImageUrl: resolvedAvatar,
                  avatarUrl: resolvedAvatar,
                }
              : {}),
          }

          const CORE_FIELDS = [
            "accountId",
            "accountType",
            "roleName",
            "username",
            "fullName",
            "nickname",
            "avatarImageUrl",
            "avatarUrl",
          ]

          // R1-2: Redux may still hold the user after another tab cleared
          // cached user storage. Re-dispatch so the cached identity is restored.
          let isStorageUserMissing = false
          try {
            isStorageUserMissing = !getAuthItem("user")
          } catch {
            isStorageUserMissing = true
          }

          const needsDispatch =
            !currentAuth.user ||
            isStorageUserMissing ||
            CORE_FIELDS.some(
              (field) => hydratedUser[field] !== currentAuth.user[field],
            )

          if (needsDispatch) {
            dispatch(setCredentials({ user: hydratedUser }))
          }
        } catch {
          // `baseApi` owns 401 refresh/logout; the UI owns retry.
        }
      },
    }),

    // Anonymous endpoint: the latest Catspeak Desktop installer resolved by the
    // API from GitHub Releases / a manifest URL / static fallback links.
    getDesktopLatestRelease: builder.query({
      query: () => ({
        url: "/desktop/latest",
        method: "GET",
      }),
      extraOptions: { skipAuthHeader: true },
    }),

    // Authenticated: whether Catspeak Desktop is enabled for this room. The
    // API resolves the room owner against a user-scoped allowlist.
    getDesktopRoomAccess: builder.query({
      query: (roomId) => ({
        url: `/desktop/room-access?roomId=${encodeURIComponent(roomId)}`,
        method: "GET",
      }),
    }),

    // Authenticated: one-time launch code that hands this browser session to
    // Catspeak Desktop. The API stores only its SHA-256 hash (120s TTL).
    createDesktopLaunchCode: builder.mutation({
      query: (body) => ({
        url: "/auth/desktop-launch-code",
        method: "POST",
        body,
      }),
    }),

    // Anonymous: atomically consumes the launch code and returns a new
    // JWT + refresh token pair for the desktop app.
    exchangeDesktopLaunchCode: builder.mutation({
      query: (body) => ({
        url: "/auth/desktop-launch-exchange",
        method: "POST",
        body,
      }),
    }),

    verifyEmailOtp: builder.mutation({
      query: (body) => ({
        url: "/Auth/verify-email-otp",
        method: "POST",
        body,
      }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          // Account is now activated: the correction token is no longer needed.
          clearRegistrationCorrectionToken()
          if (data?.auth) {
            // BUG-14/TASK-183: flag new registrations BEFORE credentials land so
            // the tour trigger can never observe the authenticated state without
            // the registration flag.
            try {
              sessionStorage.setItem("catspeak_just_registered", "true")
            } catch {
              // ignore storage errors
            }
            dispatch(setCredentials(data.auth))
            dispatch(
              baseApi.util.invalidateTags([
                "PointsOverview",
                "PointsHistory",
                "VoucherTemplates",
                "VoucherInventory",
              ]),
            )
          }
        } catch {
          // Error handled by the component
        }
      },
    }),
    resendEmailOtp: builder.mutation({
      query: (body) => ({
        url: "/Auth/resend-email-otp",
        method: "POST",
        body,
      }),
    }),
    forgotPassword: builder.mutation({
      query: (body) => ({
        url: "/Auth/forgot-password",
        method: "POST",
        body,
      }),
    }),
    verifyResetOtp: builder.mutation({
      query: (body) => ({
        url: "/Auth/verify-reset-otp",
        method: "POST",
        body,
      }),
    }),
    resetPassword: builder.mutation({
      query: (body) => ({
        url: "/Auth/reset-password",
        method: "POST",
        body,
      }),
    }),
  }),
})

export const {
  useLoginMutation,
  useGoogleLoginMutation,
  useRegisterMutation,
  useRefreshTokenMutation,
  useSwitchAccountTypeMutation,

  useLogoutMutation,
  useGetProfileQuery,
  useGetDesktopLatestReleaseQuery,
  useGetDesktopRoomAccessQuery,
  useCreateDesktopLaunchCodeMutation,
  useExchangeDesktopLaunchCodeMutation,

  useVerifyEmailOtpMutation,
  useResendEmailOtpMutation,
  useForgotPasswordMutation,
  useVerifyResetOtpMutation,
  useResetPasswordMutation,
} = authApi
