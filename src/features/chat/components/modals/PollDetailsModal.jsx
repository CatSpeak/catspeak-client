import React, { useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { BarChart3, X } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import { PillButton } from "@/shared/components/ui/buttons"
import {
  useGetConversationMembersQuery,
  useGetPollVotersQuery,
  useLazyGetPollVotersQuery,
} from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"

const PAGE_SIZE = 30

const getOptionVoteCount = (opt) => {
  if (Number.isFinite(opt?.voteCount)) return opt.voteCount
  return Array.isArray(opt?.voterIds) ? opt.voterIds.length : 0
}

/**
 * PollDetailsModal — Shows who voted for each option (avatar + display name),
 * backed by paginated social."ChatPollVotes" for large group chats.
 */
const PollDetailsModal = ({
  open,
  onClose,
  conversationId,
  messageId = null,
  poll,
  initialOptionId = "all",
}) => {
  const { t } = useLanguage()
  const [selectedTab, setSelectedTab] = useState(initialOptionId)
  const [extraByTab, setExtraByTab] = useState({})
  const [pageStateByTab, setPageStateByTab] = useState({})
  const [prevOpen, setPrevOpen] = useState(open)

  if (open && !prevOpen) {
    setPrevOpen(true)
    setSelectedTab(initialOptionId)
    setExtraByTab({})
    setPageStateByTab({})
  } else if (!open && prevOpen) {
    setPrevOpen(false)
  }

  const canQueryApi = Boolean(open && conversationId && messageId)
  const tabKey = String(selectedTab || "all")

  const {
    data: firstPage,
    isFetching: isFetchingFirstPage,
    isSuccess: isFirstPageSuccess,
  } = useGetPollVotersQuery(
    {
      conversationId,
      messageId,
      optionId: tabKey,
      offset: 0,
      limit: PAGE_SIZE,
    },
    { skip: !canQueryApi },
  )

  const [fetchMoreVoters, { isFetching: isFetchingMore }] =
    useLazyGetPollVotersQuery()

  const { data: rawMembers = [] } = useGetConversationMembersQuery(
    conversationId,
    { skip: !open || !conversationId },
  )

  const membersById = useMemo(() => {
    const map = new Map()
    const list = Array.isArray(rawMembers)
      ? rawMembers
      : rawMembers?.data || rawMembers?.members || []
    for (const m of list) {
      const id = Number(m?.accountId ?? m?.id ?? m?.userId)
      if (!Number.isFinite(id) || id <= 0) continue
      map.set(id, {
        id,
        name:
          m?.fullName ||
          m?.displayName ||
          m?.nickname ||
          m?.username ||
          `User #${id}`,
        avatar: m?.avatarImageUrl || m?.avatar || null,
      })
    }
    return map
  }, [rawMembers])

  const rawOptions = poll?.options
  const options = useMemo(
    () => (Array.isArray(rawOptions) ? rawOptions : []),
    [rawOptions],
  )

  const visibleOptions = useMemo(() => {
    if (selectedTab === "all") return options
    return options.filter((o) => String(o.id) === String(selectedTab))
  }, [options, selectedTab])

  const firstPageItems = firstPage?.items
  const extraItemsForTab = extraByTab[tabKey]

  const mergedApiItems = useMemo(() => {
    const base = Array.isArray(firstPageItems) ? firstPageItems : []
    const extra = Array.isArray(extraItemsForTab) ? extraItemsForTab : []
    const seen = new Set()
    const combined = []
    for (const item of [...base, ...extra]) {
      const key = `${item.optionId}:${item.accountId}`
      if (seen.has(key)) continue
      seen.add(key)
      combined.push(item)
    }
    return combined
  }, [firstPageItems, extraItemsForTab])

  const apiVotersByOption = useMemo(() => {
    const grouped = new Map()
    for (const item of mergedApiItems) {
      const optKey = String(item.optionId || "")
      if (!grouped.has(optKey)) grouped.set(optKey, [])
      const accountId = Number(item.accountId)
      const fallbackMember = membersById.get(accountId)
      grouped.get(optKey).push({
        id: accountId,
        name:
          item.fullName ||
          item.username ||
          fallbackMember?.name ||
          `User #${accountId}`,
        avatar: item.avatarImageUrl || fallbackMember?.avatar || null,
      })
    }
    return grouped
  }, [mergedApiItems, membersById])

  const currentTabState = pageStateByTab[tabKey]
  const hasMore =
    currentTabState != null
      ? Boolean(currentTabState.hasMore)
      : Boolean(firstPage?.hasMore)

  const handleLoadMore = async () => {
    if (!canQueryApi || isFetchingMore || !hasMore) return
    const nextOffset =
      currentTabState?.nextOffset ??
      (Array.isArray(firstPageItems) ? firstPageItems.length : PAGE_SIZE)

    try {
      const res = await fetchMoreVoters({
        conversationId,
        messageId,
        optionId: tabKey,
        offset: nextOffset,
        limit: PAGE_SIZE,
      }).unwrap()

      const incoming = Array.isArray(res?.items) ? res.items : []
      setExtraByTab((prev) => ({
        ...prev,
        [tabKey]: [...(prev[tabKey] || []), ...incoming],
      }))
      setPageStateByTab((prev) => ({
        ...prev,
        [tabKey]: {
          nextOffset: nextOffset + incoming.length,
          hasMore: Boolean(res?.hasMore),
        },
      }))
    } catch {
      // Best-effort pagination; existing loaded voters remain visible
    }
  }

  const handleSelectTab = (nextTab) => {
    setSelectedTab(nextTab)
  }

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full h-[100dvh] sm:h-auto sm:max-w-md sm:max-h-[85dvh] flex flex-col rounded-none sm:rounded-2xl bg-white dark:bg-[#212121] border-0 sm:border border-border dark:border-[#3F3F3F] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-gray-200 dark:border-[#3F3F3F] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#990011]/10 text-[#990011] dark:bg-red-500/20 dark:text-red-300">
              <BarChart3 size={16} />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white truncate">
              {t?.chat?.poll?.detailsTitle || "Chi tiết bình chọn"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-[#2F2F2F] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter pills */}
        {options.length > 0 && (
          <div className="flex items-center gap-1.5 px-5 pt-3 pb-1 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTab("all")}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                selectedTab === "all"
                  ? "bg-[#990011] text-white"
                  : "bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-[#363636]"
              }`}
            >
              {t?.chat?.all || "Tất cả"}
            </button>
            {options.map((opt) => {
              const count = getOptionVoteCount(opt)
              const active = String(selectedTab) === String(opt.id)
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectTab(opt.id)}
                  className={`shrink-0 max-w-[160px] truncate rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#990011] text-white"
                      : "bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-[#363636]"
                  }`}
                >
                  {opt.text} ({count})
                </button>
              )
            })}
          </div>
        )}

        {/* Option groups with voters */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {visibleOptions.map((opt) => {
            const totalForOption = getOptionVoteCount(opt)
            const apiList = apiVotersByOption.get(String(opt.id))
            const fallbackVoterIds = Array.isArray(opt.voterIds)
              ? opt.voterIds.map(Number).filter((id) => Number.isFinite(id) && id > 0)
              : []

            const voters =
              canQueryApi && isFirstPageSuccess
                ? apiList || []
                : fallbackVoterIds.map(
                    (voterId) =>
                      membersById.get(voterId) || {
                        id: voterId,
                        name: `User #${voterId}`,
                        avatar: null,
                      },
                  )

            return (
              <section key={opt.id} className="space-y-2.5">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {opt.text}{" "}
                  <span className="text-gray-500 dark:text-neutral-400 font-medium">
                    ({totalForOption})
                  </span>
                </h4>

                {isFetchingFirstPage && voters.length === 0 && totalForOption > 0 ? (
                  <p className="text-xs text-gray-400 dark:text-neutral-500">
                    {t?.chat?.poll?.loadingVoters || "Đang tải..."}
                  </p>
                ) : voters.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-neutral-500 italic">
                    {t?.chat?.poll?.noVotersYet || "Chưa có ai bình chọn"}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {voters.map((info) => {
                      const theme = getParticipantTheme(info.id || info.name)
                      return (
                        <li
                          key={`${opt.id}-${info.id}`}
                          className="flex items-center gap-3 py-1"
                        >
                          <Avatar
                            size={34}
                            src={info.avatar}
                            name={info.name}
                            alt={info.name}
                            className={theme.avatarClass}
                          />
                          <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {info.name}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}

          {canQueryApi && hasMore && (
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                disabled={isFetchingMore}
                onClick={handleLoadMore}
                className="rounded-lg border border-gray-200 dark:border-[#3F3F3F] px-4 py-1.5 text-xs font-semibold text-[#990011] dark:text-red-400 hover:bg-gray-50 dark:hover:bg-[#2C2C2C] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isFetchingMore
                  ? t?.chat?.poll?.loadingVoters || "Đang tải..."
                  : t?.chat?.poll?.loadMoreVoters || "Xem thêm người bình chọn"}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-auto sm:mt-0 flex justify-end px-5 py-3 border-t border-gray-200 dark:border-[#3F3F3F] shrink-0">
          <PillButton
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto"
          >
            {t?.chat?.close || "Đóng"}
          </PillButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default PollDetailsModal
