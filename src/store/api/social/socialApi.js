import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react"
import { createReauthBaseQuery } from "../baseApi"
import { getBrowserTimeZone } from "@/shared/constants/timezones"
import { defaultParamsSerializer } from "../utils/paramsSerializer"

// Public-only read endpoints that intentionally omit Authorization so logged-in
// users also receive Cloudflare Edge Cache (Cache-Control: public, s-maxage).
const PUBLIC_CACHEABLE_ENDPOINTS = new Set([
  "getLandingPosts",
  "getPublicPostBySlug",
])

const socialRawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_SOCIAL_API_BASE_URL || "/api/social",
  paramsSerializer: defaultParamsSerializer,
  prepareHeaders: (headers, { getState, endpoint }) => {
    const token = getState().auth.token
    if (token && !PUBLIC_CACHEABLE_ENDPOINTS.has(endpoint)) {
      headers.set("authorization", `Bearer ${token}`)
    }

    // Extract community language from URL (e.g., /zh/cat-speak/...)
    const match = window.location.pathname.match(/^\/([a-z]{2})(?:\/|$)/i)
    if (match) {
      headers.set("X-Community-Lang", match[1])
    }

    // Attach user timezone (e.g. "Asia/Ho_Chi_Minh")
    const userTz = getState()?.auth?.user?.timeZone || getBrowserTimeZone()
    headers.set("X-Time-Zone", userTz)

    // Attach local timezone offset in minutes
    headers.set("X-Timezone-Offset", (-new Date().getTimezoneOffset()).toString())

    return headers
  },
})

export const socialApi = createApi({
  reducerPath: "socialApi",
  baseQuery: createReauthBaseQuery(socialRawBaseQuery),
  // Lazy per-tab: keep cache 2min so switching back doesn't refetch.
  // No polling anywhere; refresh via refetchOnFocus + invalidation after mutations.
  keepUnusedDataFor: 120,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  tagTypes: [
    "Post",
    "PostReactions",
    "Topic",
    "Trending",
    "RecentSearch",
    "PostComment",
    "PostMedia",
    "Conversations",
    "Members",
    "Messages",
    "Friendship",
    "Friend",
    "Follower",
    "Following",
    "Recommendation",
    "FriendRequest",
    "SentFriendRequest",
    "FriendshipCounts",
    "Stories",
    "MyStories",
    "GroupInviteLink",
    "PinnedMessages",
    "PollVoters",
  ],
  endpoints: () => ({}),
})
