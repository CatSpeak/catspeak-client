// TASK-185: Google Sign-In is only enabled when a real client id is configured.
// The placeholder id must never be treated as a valid configuration.
export const GOOGLE_PLACEHOLDER_CLIENT_ID = "YOUR_GOOGLE_CLIENT_ID_HERE"

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ""

export const isGoogleAuthEnabled = Boolean(
  GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== GOOGLE_PLACEHOLDER_CLIENT_ID,
)

export default isGoogleAuthEnabled
