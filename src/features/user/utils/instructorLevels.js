// Teacher qualifications must clear the minimum tier in every language:
// Chinese HSK 1–3, English A1–B1, Japanese N5–N4 and Vietnamese VNS 1–3 are
// rejected. Native and all qualified tiers stay available.
const DISALLOWED_INSTRUCTOR_LEVEL =
  /^(?:HSK[\s_-]*[123]|A[12]|B1|N[45]|VNS[\s_-]*[123])$/i

export const isAllowedInstructorLevel = (name) => {
  const trimmed = String(name ?? "").trim()
  return Boolean(trimmed) && !DISALLOWED_INSTRUCTOR_LEVEL.test(trimmed)
}
