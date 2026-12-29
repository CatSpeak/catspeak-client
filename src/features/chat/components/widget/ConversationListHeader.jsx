import React, { useMemo } from "react"
import { ArrowLeft } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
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
    <div className="border-b border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shrink-0">
      <div className="flex items-center justify-between px-4 h-14">
        <div className="flex items-center gap-3">
          <IconButton
            onClick={onClose}
            className="min-[426px]:hidden"
            aria-label={t?.messages?.close || "Close"}
            variant="ghost"
          >
            <ArrowLeft />
          </IconButton>

          <h3 className="text-[#990011] dark:text-red-400 font-bold text-lg">
            {t?.messages?.title || t?.chat?.title || "Tin nhắn"}
          </h3>

          {isLoading && (
            <span className="text-xs text-secondary dark:text-[#AAAAAA]">
              {t?.messages?.loading || "..."}
            </span>
          )}
        </div>
      </div>

      {onSearchChange && (
        <div className="px-4 pb-2.5">
          <SearchInput
            placeholder={
              t?.chat?.sidebar?.searchPlaceholder ||
              t?.messages?.search ||
              "Search..."
            }
            value={searchQuery}
            onChange={onSearchChange}
          />
        </div>
      )}

      {onFilterChange && (
        <div
          role="tablist"
          aria-label="Conversation filters"
          className="px-4 pb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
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
                    : "bg-gray-100 dark:bg-[#272727] text-gray-700 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-[#333333]"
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
