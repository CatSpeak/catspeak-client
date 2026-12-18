/**
 * Canonical user identity helpers.
 *
 * Centralizes display name (`fullName`, falling back to `username`),
 * handle (`username`), and avatar (`avatarImageUrl`) resolution across the UI.
 */

const pickTrimmed = (value) => {
  if (typeof value !== "string") return ""
  return value.trim()
}

/**
 * Returns the primary display name for a user or profile object.
 * Prefers `fullName`, falling back to `username`, then `fallback`.
 */
export const getUserDisplayName = (user, fallback = "") => {
  if (!user || typeof user !== "object") return fallback
  return (
    pickTrimmed(user.fullName) ||
    pickTrimmed(user.FullName) ||
    pickTrimmed(user.username) ||
    pickTrimmed(user.Username) ||
    fallback
  )
}

/**
 * Returns the user's handle (`username`) when present.
 */
export const getUserHandle = (user) => {
  if (!user || typeof user !== "object") return ""
  return pickTrimmed(user.username) || pickTrimmed(user.Username) || ""
}

/**
 * Returns the canonical `avatarImageUrl` from a user/profile object.
 */
export const getUserAvatarUrl = (user) => {
  if (!user || typeof user !== "object") return null
  return pickTrimmed(user.avatarImageUrl) || pickTrimmed(user.AvatarImageUrl) || null
}

/**
 * DTO boundary adapter for external/legacy endpoints that may still return
 * `avatarUrl` or `avatar` alongside or instead of `avatarImageUrl`.
 * Always prefers `avatarImageUrl` first so backend migrations work seamlessly.
 */
export const getDtoAvatarUrl = (dto) => {
  if (!dto || typeof dto !== "object") return null
  return (
    pickTrimmed(dto.avatarImageUrl) ||
    pickTrimmed(dto.AvatarImageUrl) ||
    pickTrimmed(dto.avatarUrl) ||
    pickTrimmed(dto.AvatarUrl) ||
    pickTrimmed(dto.avatar) ||
    null
  )
}

/**
 * DTO boundary adapter for external/legacy endpoints that may return
 * `fullName`, `name`, or `username`.
 */
export const getDtoDisplayName = (dto, fallback = "") => {
  if (!dto || typeof dto !== "object") return fallback
  return (
    pickTrimmed(dto.fullName) ||
    pickTrimmed(dto.FullName) ||
    pickTrimmed(dto.name) ||
    pickTrimmed(dto.Name) ||
    pickTrimmed(dto.username) ||
    pickTrimmed(dto.Username) ||
    fallback
  )
}
