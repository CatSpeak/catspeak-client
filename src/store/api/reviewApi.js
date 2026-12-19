import { baseApi } from "./baseApi"

export const normalizePendingReviewResponse = (response) => {
  if (!response) return null
  const data = response?.data ?? response
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null
  }
  return data.classId || data.id ? data : null
}

export const reviewApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPendingReview: builder.query({
      query: () => "/student/reviews/pending",
      providesTags: ["Reviews"],
      transformResponse: normalizePendingReviewResponse,
    }),
    getReviewContext: builder.query({
      query: (classId) => `/student/reviews/${classId}/context`,
      providesTags: (result, error, classId) => [
        { type: "Reviews", id: classId },
      ],
    }),
    createReview: builder.mutation({
      query: ({ classId, body }) => ({
        url: `/student/reviews/${classId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        "Reviews",
        "StudentClasses",
        "PointsOverview",
        "PointsHistory",
        "ExploreTeachers",
        "Courses",
        "Classes",
      ],
    }),
    createTeacherReview: builder.mutation({
      query: ({ classId, body }) => ({
        url: `/student/reviews/${classId}/teacher`,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        "Reviews",
        "StudentClasses",
        "PointsOverview",
        "PointsHistory",
        "ExploreTeachers",
        "Courses",
        "Classes",
      ],
    }),
    getMyReviews: builder.query({
      query: (classId) => `/student/reviews/${classId}/my`,
      providesTags: (result, error, classId) => [
        { type: "Reviews", id: `my-${classId}` },
        "Reviews",
      ],
    }),
    getReviewSummary: builder.query({
      query: (classId) => `/student/reviews/${classId}/summary`,
      providesTags: (result, error, classId) => [
        { type: "Reviews", id: classId },
      ],
    }),
    getCompletedClasses: builder.query({
      query: () => "/student/classes/completed",
      providesTags: ["StudentClasses"],
      transformResponse: (response) => response?.data ?? response ?? [],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetPendingReviewQuery,
  useGetReviewContextQuery,
  useCreateReviewMutation,
  useCreateTeacherReviewMutation,
  useGetMyReviewsQuery,
  useLazyGetMyReviewsQuery,
  useGetReviewSummaryQuery,
  useGetCompletedClassesQuery,
} = reviewApi
