import React from "react"
import { useAuth } from "@/features/auth"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import WorkspaceGuestPrompt from "./WorkspaceGuestPrompt"

/**
 * Renders private workspace pages only for signed-in users.
 *
 * Guests get a friendly prompt and, critically, the page component is never
 * mounted, so no authenticated API queries are fired on their behalf.
 */
const WorkspaceGuestGate = ({ feature = "default", loadingFallback, children }) => {
  const { isAuthenticated, status } = useAuth()

  if (!isAuthenticated && status === "loading") {
    return (
      loadingFallback || (
        <div className="flex min-h-[240px] items-center justify-center">
          <LoadingSpinner />
        </div>
      )
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="px-4 py-6 sm:px-6">
        <WorkspaceGuestPrompt feature={feature} />
      </div>
    )
  }

  return children
}

export default WorkspaceGuestGate
