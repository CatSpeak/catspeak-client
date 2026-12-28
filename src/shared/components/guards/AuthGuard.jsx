import React, { useEffect, useState } from "react"
import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useStore } from "react-redux"
import { useAuth } from "@/features/auth"
import { ensureRefresh } from "@/store/api/baseApi"
import { getAuthItem } from "@/shared/utils/authStorage"
import { useLanguage } from "@/shared/context/LanguageContext"
import VideoCallLoading from "@/features/video-call/components/VideoCallLoading"

const AuthGuard = ({ allowedRoles, children }) => {
  const { isAuthenticated, role } = useAuth()
  const { t } = useLanguage()
  const location = useLocation()
  const store = useStore()

  const isInMeetRoute = location.pathname.includes("/meet/")
  const hasLocalCredentials = Boolean(
    getAuthItem("token") || getAuthItem("refreshToken"),
  )

  const [isRecoveringCallAuth, setIsRecoveringCallAuth] = useState(
    () => !isAuthenticated && isInMeetRoute && hasLocalCredentials,
  )

  useEffect(() => {
    let isMounted = true

    if (!isAuthenticated && isInMeetRoute && hasLocalCredentials) {
      console.info(
        "[AuthGuard] Encountered unauthenticated state on call route — attempting emergency reauth before redirecting",
      )
      ensureRefresh(store, undefined, "emergency-meet-guard")
        .finally(() => {
          if (isMounted) {
            setIsRecoveringCallAuth(false)
          }
        })
    }

    return () => {
      isMounted = false
    }
  }, [isAuthenticated, isInMeetRoute, hasLocalCredentials, store])

  if (isRecoveringCallAuth) {
    return (
      <VideoCallLoading
        message={
          t?.rooms?.videoCall?.provider?.reconnecting ??
          "Reconnecting to call..."
        }
      />
    )
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/"
        state={{
          requireLogin: true,
          redirectTo: location.pathname + location.search + location.hash,
        }}
        replace
      />
    )
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/403" replace />
  }

  return children || <Outlet />
}

export default AuthGuard
