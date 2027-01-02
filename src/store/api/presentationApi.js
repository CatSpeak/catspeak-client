import { baseApi } from "./baseApi"
import {
  getSafeMediaUrl,
  isSafeSameOriginBlobUrl,
} from "../../shared/utils/imageUtils"
import { hasControlCharacter } from "../../shared/utils/safeUrl"

export const PRESENTATION_SOURCE_TYPE = {
  AD_HOC: 1,
  CLASS_MATERIAL: 2,
  PERSONAL_MATERIAL: 3,
}

export const INSTRUCTOR_SOURCE_TYPE = {
  CLASS_MATERIAL: 1,
  PERSONAL_MATERIAL: 2,
}

export const PRESENTATION_DECK_STATUS = {
  PROCESSING: 1,
  READY: 2,
  FAILED: 3,
}

export const PRESENTATION_ALLOWED_EXTENSIONS = [".pdf", ".pptx", ".ppt"]
export const PRESENTATION_MAX_FILE_BYTES = 50 * 1024 * 1024
export const PRESENTATION_MAX_PAGES = 100

/** Unwrap `ApiResponse<T>` envelopes while passing bare payloads through. */
export const unwrapApiData = (response) => response?.data ?? response

export const sanitizeSlideImageSrc = (src) => {
  if (typeof src !== "string") return null
  const trimmed = src.trim()
  if (!trimmed || hasControlCharacter(trimmed) || trimmed.includes("\\")) {
    return null
  }
  if (isSafeSameOriginBlobUrl(trimmed)) return trimmed
  return getSafeMediaUrl(trimmed)
}

const presentationPageUrl = ({ sessionId, pageIndex, deckId }) => {
  const baseUrl = String(import.meta.env.VITE_API_BASE_URL || "/api").replace(
    /\/+$/,
    "",
  )
  const session = encodeURIComponent(String(sessionId))
  const query =
    deckId !== undefined && deckId !== null && deckId !== ""
      ? `?deckId=${encodeURIComponent(String(deckId))}`
      : ""
  return `${baseUrl}/livekit/sessions/${session}/presentation/pages/${pageIndex}${query}`
}

export const fetchPresentationPageBlobUrl = async ({
  sessionId,
  pageIndex,
  deckId,
  token,
  signal,
} = {}) => {
  if (typeof token !== "string" || !token.trim()) {
    throw new Error("PRESENTATION_AUTH_REQUIRED")
  }
  if (
    sessionId === undefined ||
    sessionId === null ||
    String(sessionId).trim() === ""
  ) {
    throw new Error("PRESENTATION_SESSION_REQUIRED")
  }
  if (!Number.isInteger(pageIndex) || pageIndex < 1) {
    throw new Error("PRESENTATION_PAGE_INVALID")
  }

  const url = presentationPageUrl({ sessionId, pageIndex, deckId })
  const init = {
    method: "GET",
    headers: { Authorization: `Bearer ${token.trim()}` },
  }
  if (signal !== undefined) init.signal = signal

  const response = await fetch(url, init)
  if (!response || !response.ok) {
    const error = new Error("PRESENTATION_PAGE_FETCH_FAILED")
    error.status = response?.status ?? 0
    throw error
  }

  const contentType = String(
    response.headers?.get?.("content-type") || "",
  )
    .split(";")[0]
    .trim()
    .toLowerCase()
  if (
    !contentType.startsWith("image/") ||
    contentType.startsWith("image/svg+xml")
  ) {
    throw new Error("PRESENTATION_PAGE_INVALID_CONTENT_TYPE")
  }

  const blob = await response.blob()
  const blobType = String(blob?.type || "")
    .split(";")[0]
    .trim()
    .toLowerCase()
  if (
    blobType &&
    (!blobType.startsWith("image/") || blobType.startsWith("image/svg+xml"))
  ) {
    throw new Error("PRESENTATION_PAGE_INVALID_CONTENT_TYPE")
  }

  return URL.createObjectURL(blob)
}

const readNested = (value, key) =>
  value && typeof value === "object" ? value[key] : undefined

export const extractPresentationErrorCode = (err) => {
  if (!err || typeof err !== "object") return null
  const data = readNested(err, "data")
  const error = readNested(err, "error")
  const candidates = [
    readNested(err, "errorCode"),
    readNested(data, "errorCode"),
    readNested(data, "code"),
    readNested(err, "code"),
    readNested(error, "errorCode"),
    readNested(error, "code"),
  ]
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim()
    }
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return String(candidate)
    }
  }
  return null
}

const readParam = (arg, key) =>
  arg !== null && typeof arg === "object" ? arg[key] : arg

const sessionPath = (arg) => {
  const sessionId = readParam(arg, "sessionId")
  return encodeURIComponent(String(sessionId))
}

export const presentationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    uploadRoomPresentation: builder.mutation({
      query: ({ sessionId, file }) => {
        const formData = new FormData()
        formData.append("file", file)
        return {
          url: `/livekit/sessions/${encodeURIComponent(String(sessionId))}/presentation/upload`,
          method: "POST",
          body: formData,
        }
      },
      extraOptions: { presentationTimeout: true },
      invalidatesTags: ["RoomState"],
      transformResponse: unwrapApiData,
    }),
    startPresentation: builder.mutation({
      query: ({ sessionId, sourceType, deckId, sourceId }) => ({
        url: `/livekit/sessions/${encodeURIComponent(String(sessionId))}/presentation/start`,
        method: "POST",
        body: { sourceType, deckId, sourceId },
      }),
      invalidatesTags: ["RoomState"],
      transformResponse: unwrapApiData,
    }),
    takeoverPresentation: builder.mutation({
      query: ({ sessionId, sourceType, deckId, sourceId }) => ({
        url: `/livekit/sessions/${encodeURIComponent(String(sessionId))}/presentation/takeover`,
        method: "POST",
        body: { sourceType, deckId, sourceId },
      }),
      invalidatesTags: ["RoomState"],
      transformResponse: unwrapApiData,
    }),
    changePresentationPage: builder.mutation({
      query: ({ sessionId, page }) => ({
        url: `/livekit/sessions/${encodeURIComponent(String(sessionId))}/presentation/page`,
        method: "POST",
        body: { page },
      }),
      invalidatesTags: ["RoomState"],
      transformResponse: unwrapApiData,
    }),
    closePresentation: builder.mutation({
      query: (arg) => ({
        url: `/livekit/sessions/${sessionPath(arg)}/presentation/close`,
        method: "POST",
      }),
      invalidatesTags: ["RoomState"],
      transformResponse: unwrapApiData,
    }),
    getPresentationState: builder.query({
      query: (arg) => ({
        url: `/livekit/sessions/${sessionPath(arg)}/presentation/state`,
        method: "GET",
      }),
      providesTags: ["RoomState"],
      transformResponse: unwrapApiData,
    }),

    getPresentableClassMaterials: builder.query({
      query: ({ classId }) => ({
        url: `/teacher/classes/${encodeURIComponent(String(classId))}/materials/presentable`,
        method: "GET",
      }),
      providesTags: ["ClassMaterials"],
      transformResponse: unwrapApiData,
    }),
    getPresentablePersonalMaterials: builder.query({
      query: () => ({
        url: "/personal-materials/presentable",
        method: "GET",
      }),
      providesTags: ["PersonalMaterials"],
      transformResponse: unwrapApiData,
    }),
    ensureClassMaterialDeck: builder.mutation({
      query: ({ classId, materialId }) => ({
        url: `/teacher/classes/${encodeURIComponent(String(classId))}/materials/${encodeURIComponent(String(materialId))}/presentation-deck`,
        method: "POST",
      }),
      extraOptions: { presentationTimeout: true },
      invalidatesTags: ["ClassMaterials"],
      transformResponse: unwrapApiData,
    }),
    ensurePersonalMaterialDeck: builder.mutation({
      query: (arg) => {
        const materialId = readParam(arg, "materialId")
        return {
          url: `/personal-materials/${encodeURIComponent(String(materialId))}/presentation-deck`,
          method: "POST",
        }
      },
      extraOptions: { presentationTimeout: true },
      invalidatesTags: ["PersonalMaterials"],
      transformResponse: unwrapApiData,
    }),
  }),
})

export const {
  useUploadRoomPresentationMutation,
  useStartPresentationMutation,
  useTakeoverPresentationMutation,
  useChangePresentationPageMutation,
  useClosePresentationMutation,
  useGetPresentationStateQuery,
  useLazyGetPresentationStateQuery,
  useGetPresentableClassMaterialsQuery,
  useGetPresentablePersonalMaterialsQuery,
  useEnsureClassMaterialDeckMutation,
  useEnsurePersonalMaterialDeckMutation,
} = presentationApi
