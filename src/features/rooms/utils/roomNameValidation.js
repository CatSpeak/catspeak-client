export const ROOM_NAME_MAX_LENGTH = 50

export const validateRoomName = (
  name,
  { required = false, messages = {} } = {},
) => {
  const trimmed = (name || "").trim()
  if (required && !trimmed) {
    return messages.required || "Room name is required"
  }
  if (trimmed.length > ROOM_NAME_MAX_LENGTH) {
    return messages.tooLong || "Room name must be 50 characters or fewer"
  }
  return ""
}

export const resolveDefaultRoomName = (user, t, maxLength = 100) => {
  const displayName =
    user?.fullName?.trim() ||
    user?.nickname?.trim() ||
    user?.username?.trim() ||
    t?.rooms?.createRoom?.defaultUserFallback ||
    "người dùng"

  const template =
    t?.rooms?.createRoom?.defaultNameTemplate || "Phòng họp của {{name}}"
  const resolved = template.replace("{{name}}", displayName).trim()

  return resolved.length > maxLength
    ? resolved.slice(0, maxLength).trimEnd()
    : resolved
}
