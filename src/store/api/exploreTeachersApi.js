import { baseApi } from "./baseApi"

export const exploreTeachersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getExploreTeachers: builder.query({
      query: (params) => ({
        url: "/explore/teachers",
        method: "GET",
        params: {
          page: params?.page || 1,
          pageSize: params?.pageSize || 6,
          search: params?.search ? params.search.trim() : undefined,
          language:
            params?.language && params.language !== "all"
              ? params.language
              : undefined,
          sort:
            params?.sort && params.sort !== "default"
              ? params.sort
              : undefined,
        },
      }),
      providesTags: ["ExploreTeachers"],
    }),

    getExploreTeacherDetail: builder.query({
      query: (slugOrId) => ({
        url: `/explore/teachers/${encodeURIComponent(slugOrId)}`,
        method: "GET",
      }),
      providesTags: (result, error, slugOrId) => [
        { type: "ExploreTeachers", id: slugOrId },
      ],
    }),

    getExploreTeacherCompetency: builder.query({
      query: (slugOrId) => ({
        url: `/explore/teachers/${encodeURIComponent(slugOrId)}/competency`,
        method: "GET",
      }),
      providesTags: (result, error, slugOrId) => [
        { type: "ExploreTeachers", id: `competency-${slugOrId}` },
      ],
    }),

    getExploreTeacherReviews: builder.query({
      query: ({ slugOrId, ...params }) => ({
        url: `/explore/teachers/${encodeURIComponent(slugOrId)}/reviews`,
        method: "GET",
        params: {
          stars: params?.stars && params.stars !== 0 ? params.stars : undefined,
          tag:
            params?.tag && params.tag !== "ALL"
              ? params.tag
              : undefined,
          sort: params?.sort && params.sort !== "newest" ? params.sort : undefined,
          keyword: params?.keyword ? params.keyword.trim() : undefined,
          page: params?.page || 1,
          pageSize: params?.pageSize || 10,
        },
      }),
      providesTags: (result, error, arg) => [
        { type: "ExploreTeachers", id: `reviews-${arg?.slugOrId}` },
      ],
    }),

    toggleTeacherReviewLike: builder.mutation({
      query: ({ reviewId }) => ({
        url: `/explore/teachers/reviews/${reviewId}/like`,
        method: "POST",
      }),
      async onQueryStarted(
        { slugOrId, reviewId },
        { dispatch, getState, queryFulfilled },
      ) {
        let payload
        try {
          const { data } = await queryFulfilled
          payload = data
        } catch {
          return
        }

        const next = {
          isLiked: Boolean(payload?.isLiked),
          likeCount: Number(payload?.likeCount || 0),
        }

        const patchList = (list) => {
          if (!Array.isArray(list)) return
          list.forEach((review) => {
            if (review?.reviewId !== reviewId) return
            review.isLiked = next.isLiked
            review.likeCount = next.likeCount
          })
        }

        // Page 2+ of the reviews modal keeps its own accumulated copy, so the
        // cache patch here keeps RTK Query state consistent while the modal
        // applies the same payload to its local list.
        dispatch(
          exploreTeachersApi.util.updateQueryData(
            "getExploreTeacherDetail",
            slugOrId,
            (draft) => patchList(draft?.featuredReviews),
          ),
        )

        const entries = exploreTeachersApi.util.selectInvalidatedBy(getState(), [
          { type: "ExploreTeachers", id: `reviews-${slugOrId}` },
        ])
        entries.forEach(({ endpointName, originalArgs }) => {
          if (endpointName !== "getExploreTeacherReviews") return
          dispatch(
            exploreTeachersApi.util.updateQueryData(
              endpointName,
              originalArgs,
              (draft) => patchList(draft?.data),
            ),
          )
        })
      },
      invalidatesTags: (result, error, { slugOrId }) => [
        { type: "ExploreTeachers", id: `reviews-${slugOrId}` },
        { type: "ExploreTeachers", id: slugOrId },
      ],
    }),

    getExploreTeacherCourses: builder.query({
      query: (slugOrId) => ({
        url: `/explore/teachers/${encodeURIComponent(slugOrId)}/courses`,
        method: "GET",
      }),
      providesTags: (result, error, slugOrId) => [
        { type: "ExploreTeachers", id: `courses-${slugOrId}` },
      ],
    }),

    getExploreTeacherClasses: builder.query({
      query: (arg) => {
        const slugOrId = typeof arg === "string" ? arg : arg?.slugOrId
        const enrollingOnly = typeof arg === "object" ? Boolean(arg?.enrollingOnly) : false
        return {
          url: `/explore/teachers/${encodeURIComponent(slugOrId)}/classes`,
          method: "GET",
          params: enrollingOnly ? { enrollingOnly: true } : undefined,
        }
      },
      providesTags: (result, error, arg) => [
        {
          type: "ExploreTeachers",
          id: `classes-${typeof arg === "string" ? arg : arg?.slugOrId}`,
        },
      ],
    }),
  }),
})

export const {
  useGetExploreTeachersQuery,
  useGetExploreTeacherDetailQuery,
  useGetExploreTeacherCompetencyQuery,
  useGetExploreTeacherReviewsQuery,
  useGetExploreTeacherClassesQuery,
  useToggleTeacherReviewLikeMutation,
  useGetExploreTeacherCoursesQuery,
} = exploreTeachersApi
