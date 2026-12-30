// Shared identity helpers for calendar event surfaces.

const normalizeId = (v) => (v == null ? "" : String(v).trim())

export const getIsCreator = (user, event, override) => {
  if (override !== undefined) return override
  if (!user || !event) return false

  const eventCreatorId = normalizeId(event.creatorId)
  const userId = normalizeId(user.id)
  const userAccountId = normalizeId(user.accountId)

  return Boolean(
    eventCreatorId !== "" &&
      (userId === eventCreatorId || userAccountId === eventCreatorId),
  )
}

export const getEventId = (event) =>
  event?.eventId ?? event?.recurringEventId ?? event?.id

export const getWorkspaceOccurrenceId = (event) =>
  event?.occurrenceId ?? event?.id ?? null
