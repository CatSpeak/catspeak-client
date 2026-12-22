import { baseApi } from "./baseApi";
import { executeBlobDownloadQuery } from "./coursesApi";

const URL_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const PATH_TRAVERSAL_RE = /(?:^|\/)\.\.(?:\/|$)/;

function hasControlChar(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function sanitizeSafeRelativePath(url, fallback = null) {
  if (typeof url !== "string") return fallback;
  if (!url.trim()) return fallback;

  // Validate raw input before trimming/normalizing so encoded or padded
  // schemes, protocol-relative paths, backslashes and control chars are rejected.
  if (
    hasControlChar(url) ||
    url.includes("\\") ||
    url.startsWith("//") ||
    URL_SCHEME_RE.test(url)
  ) {
    return fallback;
  }

  const trimmed = url.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    hasControlChar(trimmed) ||
    PATH_TRAVERSAL_RE.test(trimmed) ||
    URL_SCHEME_RE.test(trimmed)
  ) {
    return fallback;
  }

  return trimmed;
}

export function buildTrustAppealEvidenceUrl(appealId, index, download = false) {
  return `/teacher/trust-score/appeals/${encodeURIComponent(
    appealId,
  )}/evidence/${encodeURIComponent(index)}?download=${download ? "true" : "false"}`;
}

const cleanParams = (params) => {
  const cleaned = {};
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (typeof value === "string" && value.trim() === "") return;
    cleaned[key] = value;
  });
  return cleaned;
};

export const teacherTrustApi = baseApi.injectEndpoints({
  overrideExisting: false,
  endpoints: (builder) => ({
    getTeacherTrustSummary: builder.query({
      query: () => ({
        url: "/teacher/trust-score/summary",
        method: "GET",
      }),
      providesTags: ["TeacherTrustScore"],
    }),
    getTeacherTrustHistory: builder.query({
      query: ({
        fromUtc,
        toUtc,
        criteriaGroup,
        changeType,
        page = 1,
        pageSize = 20,
      } = {}) => ({
        url: "/teacher/trust-score/history",
        method: "GET",
        params: cleanParams({
          fromUtc,
          toUtc,
          criteriaGroup,
          changeType,
          page,
          pageSize,
        }),
      }),
      providesTags: ["TeacherTrustHistory"],
    }),
    getTeacherTrustAppeals: builder.query({
      query: ({ status, page = 1, pageSize = 20 } = {}) => ({
        url: "/teacher/trust-score/appeals",
        method: "GET",
        params: cleanParams({ status, page, pageSize }),
      }),
      providesTags: ["TeacherTrustAppeals"],
    }),
    submitTeacherTrustAppeal: builder.mutation({
      query: (formData) => ({
        url: "/teacher/trust-score/appeals",
        method: "POST",
        body: formData,
        formData: true,
      }),
      invalidatesTags: [
        "TeacherTrustAppeals",
        "TeacherTrustHistory",
        "TeacherTrustScore",
      ],
    }),
    downloadTeacherTrustAppealEvidence: builder.query({
      queryFn: (
        { appealId, index, download = false },
        _api,
        _extra,
        baseQuery,
      ) =>
        executeBlobDownloadQuery(
          {
            url: buildTrustAppealEvidenceUrl(appealId, index, download),
            method: "GET",
          },
          baseQuery,
        ),
    }),
    getPendingStudentTrustFeedback: builder.query({
      query: () => ({
        url: "/student/trust-feedback/pending",
        method: "GET",
      }),
      providesTags: ["StudentTrustFeedback"],
    }),
    submitStudentTrustFeedback: builder.mutation({
      query: (arg = {}) => {
        const {
          inviteId,
          clarityScore,
          organizationScore,
          interactionScore,
          supportScore,
        } = arg || {};
        return {
          url: `/student/trust-feedback/${encodeURIComponent(
            inviteId,
          )}/submit`,
          method: "POST",
          body: {
            clarityScore,
            organizationScore,
            interactionScore,
            supportScore,
          },
        };
      },
      invalidatesTags: ["StudentTrustFeedback"],
    }),
  }),
});

export const {
  useGetTeacherTrustSummaryQuery,
  useGetTeacherTrustHistoryQuery,
  useGetTeacherTrustAppealsQuery,
  useSubmitTeacherTrustAppealMutation,
  useLazyDownloadTeacherTrustAppealEvidenceQuery,
  useGetPendingStudentTrustFeedbackQuery,
  useSubmitStudentTrustFeedbackMutation,
} = teacherTrustApi;
