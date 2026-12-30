import { useState, useMemo } from "react"
import { CirclePlus, Users, BellOff, Search, X } from "lucide-react"
import { IconButton } from "@/shared/components/ui/buttons"
import ListItem from "@/shared/components/ui/ListItem"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import ConversationItem from "./widget/ConversationItem"
import { useLanguage } from "@/shared/context/LanguageContext"

const isGroupConversation = (conversation) =>
  conversation?.isGroup === true ||
  conversation?.isGroup === "true" ||
  conversation?.conversationType === "Group" ||
  conversation?.type === "group"

/**
 * ChatSidebar — left panel with search, filters, and conversation list.
 */
const ChatSidebar = ({
  conversations,
  currentUser,
  friendOnlineStatus,
  selectedId,
  onSelect,
  searchQuery,
  onSearchChange,
  onNewChatClick,
  isLoading,
  isError = false,
  onRetry,
}) => {
  const { t } = useLanguage()
  const [filter, setFilter] = useState("all")

  const filterTabs = useMemo(
    () => [
      { id: "all", label: t?.chat?.sidebar?.all || "Tất cả" },
      { id: "community", label: t?.chat?.sidebar?.community || "Cộng đồng" },
      { id: "groups", label: t?.chat?.sidebar?.groups || "Nhóm" },
      { id: "unread", label: t?.chat?.sidebar?.unread || "Chưa đọc" },
    ],
    [t],
  )

  // Filter + search conversations
  const filtered = useMemo(() => {
    // Normalize group flags so every API shape renders/filters as a group.
    let result = conversations.map((c) =>
      isGroupConversation(c) && c.isGroup !== true ? { ...c, isGroup: true } : c,
    )

    // Filter out empty 1:1 conversations unless they are currently selected/active.
    // Groups (including new ones with only a System message) always stay visible.
    result = result.filter((c) => {
      const cId = c.conversationId ?? c.id
      if (selectedId != null && String(cId) === String(selectedId)) return true
      if (isGroupConversation(c)) return true
      return Boolean(c.lastMessage || c.lastMessageType || c.lastMessageTime)
    })

    // Apply filter
    if (filter === "unread") result = result.filter((c) => c.unreadCount > 0)
    if (filter === "groups") result = result.filter((c) => isGroupConversation(c))

    // Apply search (match both display fullName and username)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((c) => {
        if (c.isGroup) {
          return (c.groupName || "").toLowerCase().includes(q)
        }
        const hay = `${c.friend?.fullName || ""} ${c.friend?.username || ""}`.trim()
        return (hay || "chat user").toLowerCase().includes(q)
      })
    }

    // Sort: latest message timestamp
    result.sort((a, b) => {
      const aTime = a.lastMessageTime || a.createDate || ""
      const bTime = b.lastMessageTime || b.createDate || ""
      return new Date(bTime) - new Date(aTime)
    })

    return result
  }, [conversations, filter, searchQuery, selectedId])

  return (
    <div className="flex flex-col w-full lg:w-[360px] h-full overflow-hidden bg-white dark:bg-[#1A1A1A] lg:border lg:border-border dark:lg:border-[#3F3F3F] lg:rounded-xl">
      {/* ── Header (Figma: Brand red title + divider + red CirclePlus) ── */}
      <div className="h-[64px] px-4 flex items-center justify-between border-b border-border/80 dark:border-[#3F3F3F] shrink-0">
        <h1 className="text-lg font-bold text-[#990011] dark:text-red-400">
          {t?.chat?.title || "Tin nhắn"}
        </h1>
        <IconButton
          onClick={onNewChatClick}
          size="sm"
          variant="ghost"
          aria-label="New chat or group"
          className="text-[#990011] dark:text-red-400"
        >
          <CirclePlus className="text-[#990011] dark:text-red-400" />
        </IconButton>
      </div>
      {/* ── Search (Figma: compact soft-filled rounded-lg with left icon) ── */}
      <div className="px-4 pt-3 mb-3">
        <div className="relative flex items-center h-10 w-full rounded-lg bg-gray-100 dark:bg-[#272727] px-3 transition-colors focus-within:ring-1 focus-within:ring-[#990011]/40 dark:focus-within:ring-red-400/40">
          <Search
            size={16}
            className="shrink-0 text-gray-400 dark:text-[#AAAAAA] mr-2"
          />
          <input
            type="text"
            placeholder={
              t?.chat?.sidebar?.searchPlaceholder || "Search conversations..."
            }
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-[#8E8E8E] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange?.("")}
              aria-label="Clear search"
              className="ml-1 p-0.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-neutral-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* ── 4 Filter Tabs (Figma: active red pill, inactive transparent red tabs) ── */}
      <div
        role="tablist"
        aria-label="Conversation filters"
        className="px-4 pb-3 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar shrink-0"
      >
        {filterTabs.map((tab) => {
          const isActive = filter === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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

      {/* ── Conversation list ────────────────────────── */}
      <div className="flex-1 overflow-y-auto flex flex-col w-0 min-w-full">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <ListItem
              key={idx}
              lines={2}
              leftContent={<Skeleton className="w-10 h-10 rounded-full" />}
              rightContent={
                <div className="flex flex-col items-end gap-2 justify-center">
                  <Skeleton className="h-3 w-8" />
                  <Skeleton className="h-4 w-4 rounded-full" />
                </div>
              }
            >
              <div className="flex flex-col gap-1.5 text-left">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-36" />
              </div>
            </ListItem>
          ))
        ) : isError && !conversations?.length ? (
          <div
            role="alert"
            data-testid="chat-sidebar-error"
            className="flex flex-col items-center gap-3 px-6 py-10 text-center"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
              <BellOff className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              {t?.chat?.sidebar?.loadError || "Không thể tải danh sách cuộc trò chuyện"}
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={() => onRetry()}
                className="rounded-full bg-[#990011] dark:bg-cath-red-700 px-5 py-2 text-sm font-semibold text-white hover:brightness-95"
              >
                {t?.chat?.sidebar?.retry || "Thử lại"}
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            variant="component"
            icon={Users}
            message={
              t?.chat?.sidebar?.noConversations || "No conversations found"
            }
          />
        ) : (
          filtered.map((conv) => {
            const convId = conv.conversationId ?? conv.id
            return (
              <ConversationItem
                key={convId}
                conversation={conv}
                currentUser={currentUser}
                friendOnlineStatus={friendOnlineStatus}
                isSelected={
                  selectedId != null && String(selectedId) === String(convId)
                }
                onClick={() => onSelect(convId)}
              />
            )
          })
        )}
      </div>
    </div>
  )
}

export default ChatSidebar
