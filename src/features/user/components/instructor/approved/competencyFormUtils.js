let clientKeyCounter = 0

/**
 * Generates a stable client-only key for repeater items.
 */
export const createClientKey = () => {
  const uuid = globalThis.crypto?.randomUUID?.()
  if (uuid) return uuid
  return `key-${Date.now()}-${clientKeyCounter++}`
}

/**
 * Attaches a `_clientKey` to every item without mutating the source list.
 */
export const withClientKeys = (list) =>
  (Array.isArray(list) ? list : []).map((item) => ({
    ...item,
    _clientKey: item?._clientKey || createClientKey(),
  }))

/**
 * Removes the client-only `_clientKey` before API submission.
 */
export const stripClientKeys = (list) =>
  (Array.isArray(list) ? list : []).map((item) => {
    if (!item || typeof item !== "object") return item
    const rest = { ...item }
    delete rest._clientKey
    return rest
  })

export const buildEmptyCertificate = () => ({
  _clientKey: createClientKey(),
  name: "",
  scoreDetails: "",
  issuedBy: "",
  issuedYear: "",
})

export const buildEmptyEducation = () => ({
  _clientKey: createClientKey(),
  school: "",
  major: "",
  period: "",
  degreeGrade: "",
})

export const buildEmptyExperience = () => ({
  _clientKey: createClientKey(),
  role: "",
  organization: "",
  period: "",
  yearsCount: undefined,
  isCurrent: false,
  location: "",
  description: "",
})

/**
 * Builds the exact payload expected by useUpdateInstructorCompetencyMutation.
 */
export const buildCompetencyPayload = ({
  headline = "",
  teachingMotto = "",
  education = [],
  experience = [],
  certificates = [],
  teachingMethods = null,
} = {}) => {
  const cleanEducation = stripClientKeys(education)
    .filter((item) => item.school?.trim())
    .map((item) => ({
      school: item.school.trim(),
      major: item.major?.trim() || null,
      period: item.period?.trim() || null,
      degreeGrade: item.degreeGrade?.trim() || null,
    }))

  const cleanExperience = stripClientKeys(experience)
    .filter((item) => item.role?.trim() || item.organization?.trim())
    .map((item) => ({
      role: item.role?.trim() || null,
      organization: item.organization?.trim() || null,
      period: item.period?.trim() || null,
      yearsCount: item.yearsCount ? Number(item.yearsCount) : null,
      isCurrent: Boolean(item.isCurrent),
      location: item.location?.trim() || null,
      description: item.description?.trim() || null,
    }))

  const cleanCertificates = stripClientKeys(certificates)
    .filter((item) => item.name?.trim())
    .map((item) => ({
      name: item.name.trim(),
      scoreDetails: item.scoreDetails?.trim() || null,
      issuedBy: item.issuedBy?.trim() || null,
      issuedYear: item.issuedYear?.trim() || null,
    }))

  const tags = Array.isArray(teachingMethods?.tags)
    ? teachingMethods.tags
    : []
  const methodDescription = teachingMethods?.description?.trim() || ""
  const cleanTeachingMethods =
    tags.length > 0 || methodDescription
      ? {
          tags,
          description: methodDescription || null,
        }
      : null

  return {
    headline: headline.trim() || null,
    teachingMotto: teachingMotto.trim() || null,
    education: cleanEducation,
    experience: cleanExperience,
    certificates: cleanCertificates,
    teachingMethods: cleanTeachingMethods,
  }
}
