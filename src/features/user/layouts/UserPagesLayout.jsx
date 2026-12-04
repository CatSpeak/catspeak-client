import React from "react"
import { Outlet } from "react-router-dom"

const UserPagesLayout = () => {
  return (
    <div className="w-full min-h-[calc(100vh-70px)] bg-primaryBg dark:bg-[#0F0F0F] mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24">
      <Outlet />
    </div>
  )
}

export default UserPagesLayout
