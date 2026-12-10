import React from "react"

import { useAuth } from "@/features/auth"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"

import MyEventsManager from "../workspace-events/MyEventsManager"

/**
 * Embedded "Events" tab inside My Calendar. Shares the exact same manager as
 * the dedicated /workspace/events page to prevent UI drift.
 */
const EventTab = () => {
  const { user } = useAuth()
  const { isTeacher } = useRoleOverride()

  return (
    <div className="w-full min-w-0 rounded-xl border border-border bg-white p-4 dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
      <MyEventsManager
        mode="embedded"
        userId={user?.accountId}
        isTeacher={Boolean(isTeacher)}
      />
    </div>
  )
}

export default EventTab
