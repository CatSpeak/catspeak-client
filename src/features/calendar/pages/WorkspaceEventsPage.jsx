import React from "react"

import { useAuth } from "@/features/auth"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"

import MyEventsManager from "../components/workspace-events/MyEventsManager"

/**
 * Dedicated /workspace/events hub. The guest gate and role resolution happen in
 * the route/layout layer; this page only composes the shared manager.
 */
const WorkspaceEventsPage = () => {
  const { user } = useAuth()
  const { isTeacher } = useRoleOverride()
  const userId = user?.accountId

  return (
    <div className="w-full min-w-0 overflow-x-hidden">
      <div className="w-full rounded-2xl border border-border bg-white p-4 text-gray-800 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-200 sm:p-6">
        <MyEventsManager
          key={userId || "anonymous"}
          mode="page"
          userId={userId}
          isTeacher={isTeacher}
        />
      </div>
    </div>
  )
}

export default WorkspaceEventsPage
