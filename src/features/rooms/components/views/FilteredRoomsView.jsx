import React, { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { ArrowLeft, X, SlidersHorizontal, Trash2, SearchX } from "lucide-react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import CommunityRoomCard from "../CommunityRoomCard"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import { useLanguage } from "@/shared/context/LanguageContext"
import { categoryFriendlyNames } from "../../config/communicateTabConfig"
import Pagination from "@/shared/components/ui/navigation/Pagination"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import ChipFilter from "@/shared/components/ChipFilter"
import RoomFilterModal from "../navigation/RoomFilterModal"

const FilteredRoomsView = ({
  rooms = [],
  selectedCategories,
  page = 1,
  totalPages = 1,
  totalCount,
  setPage,
  onBackToOverview,
  isLoading = false,
}) => {
  const { t, language } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const [isFilterOpen, setIsFilterOpen] = useState(false)

  const search = searchParams.get("search")?.trim()
  const topics = searchParams.getAll("topics")
  const requiredLevels = searchParams.getAll("requiredLevels")

  const categoriesParam = searchParams.get("categories")
  const categoriesList = categoriesParam
    ? categoriesParam
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : selectedCategories || []

  const categoryTitle =
    categoriesList.length > 0
      ? categoriesList
          .map((catKey) => {
            const lowerKey = catKey.toLowerCase()
            return (
              t.rooms?.filters?.categories?.[lowerKey] ||
              t.rooms?.filters?.categories?.others ||
              categoryFriendlyNames[catKey] ||
              catKey
            )
          })
          .join(", ")
      : null

  const isSingleCategoryTitle = !search && categoriesList.length === 1
  const visibleCategories = isSingleCategoryTitle ? [] : categoriesList

  // Show chips only when there are visible facet filters to display.
  const showChips =
    visibleCategories.length > 0 ||
    topics.length > 0 ||
    requiredLevels.length > 0

  const handleRemoveCategory = (catToRemove) => {
    const updated = categoriesList.filter((c) => c !== catToRemove)
    const newParams = new URLSearchParams(searchParams)
    if (updated.length > 0) {
      newParams.set("categories", updated.join(","))
    } else {
      newParams.delete("categories")
    }
    newParams.set("page", "1")
    setSearchParams(newParams, { preventScrollReset: true })
  }

  const handleRemoveTopic = (topicToRemove) => {
    const newParams = new URLSearchParams(searchParams)
    newParams.delete("topics")
    topics
      .filter((top) => top !== topicToRemove)
      .forEach((top) => newParams.append("topics", top))
    newParams.set("page", "1")
    setSearchParams(newParams, { preventScrollReset: true })
  }

  const handleRemoveLevel = (levelToRemove) => {
    const newParams = new URLSearchParams(searchParams)
    newParams.delete("requiredLevels")
    requiredLevels
      .filter((lvl) => lvl !== levelToRemove)
      .forEach((lvl) => newParams.append("requiredLevels", lvl))
    newParams.set("page", "1")
    setSearchParams(newParams, { preventScrollReset: true })
  }

  const handleClearAll = () => {
    const newParams = new URLSearchParams(searchParams)
    if (!isSingleCategoryTitle) {
      newParams.delete("categories")
    }
    newParams.delete("topics")
    newParams.delete("requiredLevels")
    newParams.set("page", "1")
    setSearchParams(newParams, { preventScrollReset: true })
    if (!search && !isSingleCategoryTitle && onBackToOverview) {
      onBackToOverview()
    }
  }

  const activeFilterChips = [
    ...visibleCategories.map((catKey) => ({
      key: `category:${catKey}`,
      label:
        t.rooms?.filters?.categories?.[catKey.toLowerCase()] ||
        categoryFriendlyNames[catKey] ||
        catKey,
      endIcon: <X />,
      onRemove: () => handleRemoveCategory(catKey),
    })),
    ...topics.map((topic) => ({
      key: `topic:${topic}`,
      label: topic,
      endIcon: <X />,
      onRemove: () => handleRemoveTopic(topic),
    })),
    ...requiredLevels.map((lvl) => ({
      key: `level:${lvl}`,
      label: lvl,
      endIcon: <X />,
      onRemove: () => handleRemoveLevel(lvl),
    })),
  ]

  const handleRemoveChip = (chipKey) => {
    activeFilterChips.find((chip) => chip.key === chipKey)?.onRemove()
  }

  const resultsCount = totalCount ?? rooms.length
  const [displayCount, setDisplayCount] = useState(resultsCount)
  const [hasLoaded, setHasLoaded] = useState(!isLoading)

  React.useEffect(() => {
    if (!isLoading) {
      setDisplayCount(resultsCount)
      setHasLoaded(true)
    }
  }, [isLoading, resultsCount])

  const resultsTemplate = t.header?.resultsFound
    ? t.header.resultsFound
    : language === "en"
      ? `{{count}} ${displayCount === 1 ? "room" : "rooms"} found`
      : "Tìm thấy {{count}} phòng"
  const [resultsPrefix, resultsSuffix] = resultsTemplate.split("{{count}}")

  return (
    <div className="w-full flex flex-col gap-4">
      {/* ── Search / Filter Header ── */}
      {/* ── Context Title Row ── */}
      <div className="h-16 sm:h-auto flex sm:flex-col items-center sm:items-start gap-1 sm:gap-2 min-w-0 pl-1 pr-4 sm:px-4 sm:pl-0 sm:pr-0 sm:pt-0">
        <div className="sm:pl-1 sm:pt-2">
          <IconButton
            variant="ghost"
            onClick={onBackToOverview}
            aria-label={t.back || t.common?.back || "Quay lại"}
            title={t.back || t.common?.back || "Quay lại"}
            className="shrink-0"
          >
            <ArrowLeft className="text-gray-700 dark:text-[#AAAAAA]" />
          </IconButton>
        </div>

        <div className="min-w-0 flex-1 sm:px-4 sm:gap-1 lg:gap-2 sm:flex sm:flex-col">
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold dark:text-white truncate flex items-center gap-2">
            {search ? (
              <>
                <span>{t.rooms?.filters?.search || "Tìm kiếm"}:</span>
                <span className="text-cath-red-700 dark:text-red-400">
                  &ldquo;{search}&rdquo;
                </span>
              </>
            ) : categoryTitle ? (
              categoryTitle
            ) : (
              t.rooms?.filters?.title || "Danh sách phòng"
            )}
          </h2>

          <p
            className="text-xs sm:text-sm lg:text-base text-secondary"
            aria-live="polite"
          >
            {resultsPrefix}
            <span className="inline-flex relative overflow-hidden align-bottom tabular-nums">
              <AnimatePresence mode="popLayout" initial={false}>
                <Motion.span
                  key={displayCount}
                  className="inline-block"
                  initial={
                    shouldReduceMotion ? false : { y: "100%", opacity: 0 }
                  }
                  animate={{ y: 0, opacity: 1 }}
                  exit={
                    shouldReduceMotion ? undefined : { y: "-100%", opacity: 0 }
                  }
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : M3_MOTION.standard.effects.fast
                  }
                >
                  {displayCount}
                </Motion.span>
              </AnimatePresence>
            </span>
            {resultsSuffix}
          </p>
        </div>
      </div>

      {/* ── Filters Toolbar & Active Chips ── */}
      <div className="flex flex-col gap-2 px-4">
        <div className="flex items-center gap-2 flex-wrap">
          <PillButton
            variant="secondary"
            onClick={() => setIsFilterOpen(true)}
            startIcon={<SlidersHorizontal />}
            className="shrink-0"
          >
            <span>{t.rooms?.filters?.filterTooltip || "Bộ lọc"}</span>
          </PillButton>

          {showChips && (
            <PillButton
              variant="secondary"
              onClick={handleClearAll}
              startIcon={<Trash2 />}
              className="shrink-0"
            >
              <span>{t.rooms?.filters?.clearAll || "Xoá tất cả"}</span>
            </PillButton>
          )}
        </div>

        {(showChips || !shouldReduceMotion) && (
          <ChipFilter
            animateItems={!shouldReduceMotion}
            options={activeFilterChips}
            onChange={handleRemoveChip}
            wrap
          />
        )}
      </div>

      {/* ── Room Cards Grid ── */}
      {isLoading && !hasLoaded && rooms.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5 gap-2 w-full px-4 pb-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={`room-skeleton-${idx}`}
              className="w-full rounded-xl overflow-hidden border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] flex flex-col"
            >
              <div className="aspect-video w-full bg-gray-200 dark:bg-[#272727] animate-pulse" />
              <div className="p-3 sm:p-4 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-[#272727] animate-pulse shrink-0" />
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="w-3/4 h-3.5 bg-gray-200 dark:bg-[#272727] animate-pulse rounded" />
                    <div className="w-1/2 h-3 bg-gray-200 dark:bg-[#272727] animate-pulse rounded" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="w-16 h-4 bg-gray-200 dark:bg-[#272727] animate-pulse rounded" />
                  <div className="w-20 h-4 bg-gray-200 dark:bg-[#272727] animate-pulse rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : rooms.length > 0 ? (
        <div
          className={`flex flex-col gap-4 px-4 pb-4 transition-opacity duration-200 ${
            isLoading ? "opacity-60 pointer-events-none" : "opacity-100"
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5 gap-2 w-full">
            {rooms.map((room, index) => (
              <Motion.div
                key={room.roomId || room.id || index}
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.3,
                  ease: [0.22, 1, 0.36, 1],
                  delay: Math.min(index * 0.035, 0.25),
                }}
                className="w-full h-full"
              >
                <CommunityRoomCard room={room} />
              </Motion.div>
            ))}
          </div>

          {/* ── Unified Reusable Pagination ── */}
          <Pagination
            page={page}
            totalPages={totalPages}
            onChangePage={setPage}
          />
        </div>
      ) : (
        <Motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="px-4 pb-4"
        >
          <EmptyState
            icon={SearchX}
            message={
              t.rooms?.filters?.noRoomsFound || "Không tìm thấy phòng phù hợp"
            }
          />
        </Motion.div>
      )}

      {/* ── Room Filter Modal ── */}
      <RoomFilterModal
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        hideCategories={isSingleCategoryTitle}
      />
    </div>
  )
}

export default FilteredRoomsView
