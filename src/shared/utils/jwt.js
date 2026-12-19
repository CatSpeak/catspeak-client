const base64UrlToJson = (value) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/")
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  )
  return JSON.parse(atob(padded))
}

export const decodeJwtPayload = (token) => {
  if (!token || typeof token !== "string") return null
  const parts = token.split(".")
  if (parts.length !== 3) return null

  try {
    return base64UrlToJson(parts[1])
  } catch {
    return null
  }
}

/**
 * Returns whether a token can be used to open a hub connection.
 * Non-JWT tokens keep the previous `Boolean(token)` behaviour; JWTs without
 * an `exp` claim are treated as usable, while expired JWTs are rejected.
 */
export const isTokenUsable = (token) => {
  if (!token) return false

  const payload = decodeJwtPayload(token)
  if (!payload) return true

  if (typeof payload.exp !== "number") return true
  return payload.exp * 1000 > Date.now() + 5000
}
