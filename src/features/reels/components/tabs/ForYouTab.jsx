import React, { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { Hash, Upload, Users, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import ReelGrid from "../grid/ReelGrid"
import ReelGridSkeleton from "../grid/ReelGridSkeleton"
import {
  useLazyGetReelsFeedQuery,
  useGetCreatorCountQuery,
} from "@/store/api/reelsApi"
import { mapReelDtoToFrontend } from "../../utils/mappers"
import { Loader2 } from "lucide-react"

const PAGE_SIZE = 20

export default function ForYouTab({
  onReelClick,
  onUploadClick,
  searchQuery = "",
  onClearSearch,
}) {
  const { t } = useLanguage()
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  // Accumulate reels across pages to avoid relying solely on RTK merge
  const [allReels, setAllReels] = useState([])
  const seenIdsRef = useRef(new Set())
  // Sentinel element at the bottom — watched by IntersectionObserver
  const sentinelRef = useRef(null)
  // Guard: track whether a page-increment request is already in-flight
  const isFetchingNextRef = useRef(false)

  // Reset everything when searchQuery changes
  useEffect(() => {
    setAllReels([])
    setHasMore(true)
    setHasLoadedOnce(false)
    seenIdsRef.current = new Set()
    isFetchingNextRef.current = false
  }, [searchQuery])

  const [fetchReels, { isLoading, isFetching }] =
    useLazyGetReelsFeedQuery()

  const requestNextReels = useCallback(
    async (excludeIds) => {
      if (isFetchingNextRef.current || !hasMore) return

      isFetchingNextRef.current = true

      try {
        const response = await fetchReels({
          page: 1,
          pageSize: PAGE_SIZE,
          search: searchQuery,
          excludeReelIds: excludeIds,
        }).unwrap()

        const incoming = Array.isArray(response?.data) ? response.data : []

        const mapped = incoming.map(mapReelDtoToFrontend).filter((reel) => {
          const id = String(reel.id ?? reel.reelId)

          if (seenIdsRef.current.has(id)) return false

          seenIdsRef.current.add(id)
          return true
        })

        if (mapped.length > 0) {
          setAllReels((previous) => [...previous, ...mapped])
        }

        // BE trả ít hơn PAGE_SIZE nghĩa là đã hết dữ liệu
        setHasMore(incoming.length === PAGE_SIZE)
        setHasLoadedOnce(true)
      } catch (error) {
        console.error("Load reels failed:", error)
      } finally {
        isFetchingNextRef.current = false
      }
    },
    [fetchReels, searchQuery, hasMore],
  )

  useEffect(() => {
    if (!hasLoadedOnce && allReels.length === 0 && hasMore) {
      requestNextReels([])
    }
  }, [hasLoadedOnce, allReels.length, hasMore, requestNextReels])

  // Accumulate incoming reels; detect end-of-feed
  // useEffect(() => {
  //   if (!feedResponse?.data) return;

  //   const incoming = feedResponse.data || [];
  //   const lastPageCount = feedResponse.lastPageCount ?? incoming.length;

  //   const mapped = incoming.map(mapReelDtoToFrontend).filter((r) => {
  //     const key = String(r.id ?? r.reelId);
  //     if (seenIdsRef.current.has(key)) return false;
  //     seenIdsRef.current.add(key);
  //     return true;
  //   });

  //   if (page === 1) {
  //     setAllReels(mapped);
  //   } else {
  //     setAllReels((prev) => [...prev, ...mapped]);
  //   }

  //   // If server returned fewer items than requested → no more pages
  //   if (lastPageCount < PAGE_SIZE) {
  //     setHasMore(false);
  //   } else {
  //     setHasMore(true);
  //   }

  //   isFetchingNextRef.current = false;
  // }, [feedResponse, page]);

  // IntersectionObserver — fires once when sentinel enters viewport
  const loadMore = useCallback(() => {
    if (isFetchingNextRef.current || isFetching || !hasMore) return

    const excludeIds = allReels
      .map((reel) => reel.reelId ?? reel.id)
      .filter(Boolean)

    requestNextReels(excludeIds)
  }, [allReels, isFetching, hasMore, requestNextReels])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore()
        }
      },
      {
        // Trigger 400 px before the sentinel reaches the viewport edge
        rootMargin: "0px 0px 400px 0px",
        threshold: 0,
      },
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMore])

  const dateParams = useMemo(() => {
    const now = new Date()
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const to = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    ).toISOString()
    return { from, to }
  }, [])
  const { data: creatorCount } = useGetCreatorCountQuery(dateParams)

  return (
    <div className="w-full">
      {/* Dynamic Page Banner */}
      <div className="bg-gradient-to-r from-[#FFF1F2] to-[#FFF6ED] dark:from-[#241719] dark:to-[#221c17] border border-[#f3d6a9] dark:border-[#443322] rounded-xl p-4 mb-4 flex flex-col md:flex-row justify-between shadow-sm relative overflow-hidden transition-all duration-300">
        {/* Left Side */}
        <div className="flex flex-col flex-1 z-10 w-full">
          <h2 className="text-xl md:text-2xl font-semibold text-headingColor dark:text-white mb-2 tracking-wide">
            {t.catSpeak.reels.createOwnReels ||
              "Sáng tạo nội dung của riêng bạn"}
          </h2>
          <p className="text-[13px] md:text-[14px] text-gray-700 dark:text-neutral-300 mb-5 md:mb-8">
            {t.catSpeak.reels.shareKnowledge ||
              "Chia sẻ kiến thức và luyện tập nhập vai cùng cộng đồng Cat Speak."}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 mt-auto">
            <span className="text-[12px] md:text-[13px] font-medium text-textColor dark:text-neutral-200 bg-white dark:bg-[#1A1A1A] px-3.5 md:px-4 py-1.5 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.02)] border border-border">
              {t.catSpeak.reels.formatLimit || "Định dạng MP4, MOV"}
            </span>
            <span className="text-[12px] md:text-[13px] font-medium text-textColor dark:text-neutral-200 bg-white dark:bg-[#1A1A1A] px-3.5 md:px-4 py-1.5 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.02)] border border-border">
              {t.catSpeak.reels.sizeLimit || "Tối đa 5 phút, 150MB"}
            </span>
          </div>
        </div>

        {/* Right Side */}
        <div className="flex flex-col justify-between items-end mt-6 md:mt-0 z-10 shrink-0 min-w-[200px] w-full md:w-auto">
          <div className="flex flex-row justify-between items-center md:flex-col md:items-end mb-4 md:mb-6 w-full md:w-auto">
            <span className="text-[13px] text-lighttextGray dark:text-neutral-400 mb-0 md:mb-1">
              {t.catSpeak.reels.monthlyCreator || "Monthly creator"}
            </span>
            <div className="flex items-center text-[#fbbf24] font-medium text-[15px] space-x-1.5">
              <Users size={16} />
              <span>{creatorCount?.count ?? "..."}</span>
            </div>
          </div>
          <button
            onClick={onUploadClick}
            className="bg-cath-red-700 text-white w-full md:w-auto justify-center px-6 py-2.5 rounded-full font-medium hover:bg-cath-red-600 transition-colors flex items-center space-x-2 shadow-sm"
          >
            <Upload size={16} />
            <span>{t.catSpeak.reels.uploadReel || "Đăng tải Reel"}</span>
          </button>
        </div>
      </div>

      {searchQuery ? (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0 text-sm text-slate-700 dark:text-neutral-200">
            <Hash className="h-4 w-4 shrink-0 text-cath-red-700 dark:text-red-400" />
            <span className="truncate font-semibold">{searchQuery}</span>
          </div>
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label={t?.news?.clearSearch || "Xóa tìm kiếm"}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-[#3F3F3F] px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-[#272727] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t?.news?.clearSearch || "Xóa lọc"}</span>
            </button>
          )}
        </div>
      ) : null}

      {isLoading && allReels.length === 0 ? (
        <ReelGridSkeleton />
      ) : (
        <>
          <ReelGrid reels={allReels} onReelClick={onReelClick} />

          {/* Spinner shown while fetching next page */}
          {isFetching && allReels.length > 0 && (
            <div className="flex justify-center my-6">
              <Loader2 className="w-8 h-8 animate-spin text-cath-red-700 dark:text-red-400" />
            </div>
          )}

          {/* Sentinel: IntersectionObserver target — invisible placeholder */}
          {hasMore && !isFetching && (
            <div ref={sentinelRef} className="h-1 w-full" aria-hidden="true" />
          )}

          {/* {!hasMore && allReels.length > 0 && (
            <p className="text-center text-sm text-lighttextGray py-8">
              {t.catSpeak?.reels?.endOfFeed ||
                "Bạn đã xem hết tất cả nội dung 🎉"}
            </p>
          )} */}
        </>
      )}
    </div>
  )
}
