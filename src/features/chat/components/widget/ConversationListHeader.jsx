import React, { useMemo } from "react"
import { ArrowLeft, Search, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import IconButton from "@/shared/components/ui/buttons/IconButton"

const ConversationListHeader = ({
  onClose,
  isLoading,
  searchQuery = "",
  onSearchChange,
  filter = "all",
  onFilterChange,
}) => {
  const { t } = useLanguage()

  const filterTabs = useMemo(
    () => [
      { id: "all", label: t?.chat?.sidebar?.all || "Tất cả" },
      { id: "community", label: t?.chat?.sidebar?.community || "Cộng đồng" },
      { id: "groups", label: t?.chat?.sidebar?.groups || "Nhóm" },
      { id: "unread", label: t?.chat?.sidebar?.unread || "Chưa đọc" },
    ],
    [t],
  )

  return (
    <div className="bg-white dark:bg-[#1A1A1A] shrink-0">
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2.5">
          <IconButton
            onClick={onClose}
            className="min-[426px]:hidden"
            aria-label={t?.messages?.close || "Close"}
            variant="ghost"
          >
            <ArrowLeft />
          </IconButton>

          <h3 className="text-gray-900 dark:text-white font-semibold text-base">
            {t?.messages?.title || t?.chat?.title || "Tin nhắn"}
          </h3>

          {isLoading && (
            <span className="text-xs text-secondary dark:text-[#AAAAAA]">
              {t?.messages?.loading || "..."}
            </span>
          )}
        </div>
      </div>

      {/* Figma: compact soft-filled rounded-lg search bar with left search icon */}
      {onSearchChange && (
        <div className="px-4 pb-3">
          <div className="relative flex items-center h-9 w-full rounded-lg bg-gray-100 dark:bg-[#272727] px-3 transition-colors focus-within:ring-1 focus-within:ring-[#990011]/40 dark:focus-within:ring-red-400/40">
            <Search
              size={15}
              className="shrink-0 text-gray-400 dark:text-[#AAAAAA] mr-2"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                t?.chat?.sidebar?.searchPlaceholder ||
                t?.messages?.search ||
                "Search"
              }
              className="flex-1 min-w-0 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-[#8E8E8E] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="ml-1 p-0.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Figma: active red pill, inactive transparent red-tinted tabs spaced evenly */}
      {onFilterChange && (
        <div
          role="tablist"
          aria-label="Conversation filters"
          className="px-4 pb-2.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar"
        >
          {filterTabs.map((tab) => {
            const isActive = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onFilterChange(tab.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#990011] dark:bg-cath-red-700 text-white shadow-xs"
                    : "bg-transparent text-[#990011] dark:text-red-400/90 hover:bg-[#990011]/8 dark:hover:bg-red-400/10"
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ConversationListHeader
