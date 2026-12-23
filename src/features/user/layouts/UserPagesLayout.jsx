import React from "react"
import { Outlet, useLocation } from "react-router-dom"
import SettingsSubNav from "@/features/settings/components/SettingsSubNav"

const UserPagesLayout = () => {
  const { pathname = "" } = useLocation()
  const isSettingsRoute =
    pathname === "/setting" || pathname.startsWith("/setting/")

  return (
    <div className="w-full min-h-[calc(100vh-70px)] bg-primaryBg dark:bg-[#0F0F0F] mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24">
      {isSettingsRoute && <SettingsSubNav />}
      <Outlet />
    </div>
  )
}

export default UserPagesLayout
