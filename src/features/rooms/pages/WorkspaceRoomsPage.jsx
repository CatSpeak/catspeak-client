import React, { useCallback, useMemo, useState } from "react"
import { useParams, useSearchParams, Outlet } from "react-router-dom"
import { Bookmark, DoorOpen } from "lucide-react"
import { motion as Motion, useReducedMotion } from "framer-motion"
import { useLanguage } from "@/shared/context/LanguageContext"
import Tabs from "@/shared/components/ui/navigation/Tabs"
import PageTitle from "@/shared/components/ui/PageTitle"
import { M3_MOTION } from "@/shared/constants/motion"
import CreatedRoomsTab from "../components/tabs/CreatedRoomsTab"
import BookmarkedRoomsTab from "../components/tabs/BookmarkedRoomsTab"

const WorkspaceRoomsPage = () => {
  const { t } = useLanguage()
  const { id } = useParams()
  const shouldReduceMotion = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab =
    searchParams.get("tab") === "bookmark" ? "bookmark" : "created"
  const [settledTab, setSettledTab] = useState(activeTab)
  const isTransitioning = settledTab !== activeTab

  const handleTabChange = useCallback(
    (nextTab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (nextTab === "created") {
            next.delete("tab")
          } else {
            next.set("tab", nextTab)
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const tabs = useMemo(
    () => [
      {
        id: "created",
        label: t.rooms?.workspace?.customRooms || "Phòng tùy chỉnh",
        icon: DoorOpen,
      },
      {
        id: "bookmark",
        label: t.rooms?.workspace?.bookmarkedRooms || "Phòng đã lưu",
        icon: Bookmark,
      },
    ],
    [t],
  )

  return (
    <div className="flex flex-col min-w-0 text-gray-800 dark:text-neutral-200">
      {id ? (
        <Outlet />
      ) : (
        <>
          <PageTitle className="px-4 pt-4 mb-4">
            {t.nav?.myRooms || "Phòng của tôi"}
          </PageTitle>

          <div className="sticky top-14 z-30 bg-primaryBg/90 dark:bg-[#0F0F0F]/90 backdrop-blur-md">
            <Tabs
              tabs={tabs}
              activeTab={activeTab}
              onChange={handleTabChange}
              variant="secondary"
              fullWidth="responsive"
            />
          </div>

          <div className="relative w-full overflow-x-clip">
            <Motion.div
              initial={false}
              animate={{ x: activeTab === "created" ? "0%" : "-100%" }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { x: M3_MOTION.standard.spatial.default }
              }
              onAnimationComplete={() => {
                if (activeTab === "created") setSettledTab("created")
              }}
              style={{ willChange: isTransitioning ? "transform" : "auto" }}
              aria-hidden={activeTab !== "created"}
              inert={activeTab !== "created"}
              className={
                activeTab === "created"
                  ? "relative w-full p-4"
                  : isTransitioning
                    ? "absolute inset-x-0 top-0 w-full p-4 pointer-events-none"
                    : "absolute inset-x-0 top-0 w-full p-4 h-0 overflow-hidden pointer-events-none invisible"
              }
            >
              <CreatedRoomsTab />
            </Motion.div>

            <Motion.div
              initial={false}
              animate={{ x: activeTab === "bookmark" ? "0%" : "100%" }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { x: M3_MOTION.standard.spatial.default }
              }
              onAnimationComplete={() => {
                if (activeTab === "bookmark") setSettledTab("bookmark")
              }}
              style={{ willChange: isTransitioning ? "transform" : "auto" }}
              aria-hidden={activeTab !== "bookmark"}
              inert={activeTab !== "bookmark"}
              className={
                activeTab === "bookmark"
                  ? "relative w-full p-4"
                  : isTransitioning
                    ? "absolute inset-x-0 top-0 w-full p-4 pointer-events-none"
                    : "absolute inset-x-0 top-0 w-full p-4 h-0 overflow-hidden pointer-events-none invisible"
              }
            >
              <BookmarkedRoomsTab />
            </Motion.div>
          </div>
        </>
      )}
    </div>
  )
}

export default WorkspaceRoomsPage
