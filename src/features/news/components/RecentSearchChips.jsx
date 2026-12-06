import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { History, X } from "lucide-react"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth"
import {
  useGetRecentSearchesQuery,
  useDeleteRecentSearchMutation,
} from "@/store/api/social/searchApi"

const LONG_PRESS_MS = 5000

const normalizeKeyword = (item) => {
  if (typeof item === "string") return item
  if (item && typeof item === "object") return item.keyword || ""
  return ""
}

const RecentSearchChips = ({ onSelectKeyword, activeKeyword = "" }) => {
  const { t } = useLanguage()
  const { isAuthenticated } = useAuth()

  const { data, isLoading } = useGetRecentSearchesQuery(undefined, {
    skip: !isAuthenticated,
  })
  const [deleteRecentSearch, { isLoading: isDeleting }] =
    useDeleteRecentSearchMutation()

  const [targetToDelete, setTargetToDelete] = useState(null)
  const timerRef = useRef(null)
  const isLongPressRef = useRef(false)

  const recentSearches = useMemo(() => {
    const raw = Array.isArray(data) ? data : data?.data
    if (!Array.isArray(raw)) return []
    return raw
      .map(normalizeKeyword)
      .filter((keyword) => keyword && keyword.trim().length > 0)
  }, [data])

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    },
    [],
  )

  const clearPressTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const handlePressStart = useCallback(
    (keyword) => {
      isLongPressRef.current = false
      clearPressTimer()
      timerRef.current = setTimeout(() => {
        isLongPressRef.current = true
        setTargetToDelete(keyword)
      }, LONG_PRESS_MS)
    },
    [clearPressTimer],
  )

  const handleClick = (keyword) => {
    if (isLongPressRef.current) {
      isLongPressRef.current = false
      return
    }
    onSelectKeyword?.(keyword)
  }

  const handleConfirmDelete = async () => {
    if (!targetToDelete) return
    try {
      await deleteRecentSearch(targetToDelete).unwrap()
    } catch {
      // Keep the chip in place; the next query refetch reconciles state.
    } finally {
      setTargetToDelete(null)
    }
  }

  if (!isAuthenticated || isLoading || recentSearches.length === 0) {
    return null
  }

  return (
    <>
      <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none w-full">
        <div className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-neutral-400 shrink-0">
          <History className="w-3.5 h-3.5" />
          <span>
            {t.news?.recentSearchesLabel || t.news?.recent || "Gần đây:"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-nowrap">
          {recentSearches.slice(0, 8).map((keyword) => {
            const isSelected =
              Boolean(activeKeyword) &&
              activeKeyword.toLowerCase() === keyword.toLowerCase()

            return (
              <div
                key={keyword}
                onMouseDown={() => handlePressStart(keyword)}
                onMouseUp={clearPressTimer}
                onMouseLeave={clearPressTimer}
                onTouchStart={() => handlePressStart(keyword)}
                onTouchEnd={clearPressTimer}
                onClick={() => handleClick(keyword)}
                title={
                  t.news?.recentSearchHint ||
                  "Nhấp để tìm kiếm, nhấn giữ 5s để xóa"
                }
                className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-all shrink-0 select-none ${
                  isSelected
                    ? "bg-rose-50 dark:bg-rose-950/40 border-cath-red-700 text-cath-red-700 font-semibold"
                    : "border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-600"
                }`}
              >
                <span>{keyword}</span>
                <button
                  type="button"
                  onMouseDown={(event) => event.stopPropagation()}
                  onTouchStart={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    setTargetToDelete(keyword)
                  }}
                  className="opacity-70 hover:opacity-100 focus:opacity-100 hover:text-red-500 transition-opacity p-0.5 rounded-full"
                  title={
                    t.news?.deleteFromHistory || "Xóa khỏi lịch sử"
                  }
                  aria-label={`${t.news?.deleteFromHistory || "Xóa khỏi lịch sử"}: ${keyword}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <ConfirmationModal
        open={Boolean(targetToDelete)}
        onClose={() => setTargetToDelete(null)}
        onConfirm={handleConfirmDelete}
        title={t.news?.deleteSearchHistoryTitle || "Xóa lịch sử tìm kiếm"}
        message={(
          t.news?.deleteSearchHistoryMessage ||
          'Bạn có chắc chắn muốn xóa từ khóa "{{keyword}}" khỏi lịch sử tìm kiếm không?'
        ).replace("{{keyword}}", targetToDelete || "")}
        confirmText={t.news?.delete || "Xóa"}
        cancelText={t.news?.cancel || "Hủy"}
        confirmVariant="destructive"
        isPending={isDeleting}
      />
    </>
  )
}

export default RecentSearchChips
