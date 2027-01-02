import React, { useMemo, useState } from "react"
import { BarChart3, Check, ChevronRight, Lock, Pencil } from "lucide-react"
import toast from "react-hot-toast"
import {
  useVotePollMutation,
  useClosePollMutation,
} from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import CreatePollModal from "../modals/CreatePollModal"
import PollDetailsModal from "../modals/PollDetailsModal"

const getOptionVoteCount = (opt) => {
  if (Number.isFinite(opt?.voteCount)) return opt.voteCount
  return Array.isArray(opt?.voterIds) ? opt.voterIds.length : 0
}

/**
 * PollMessageCard — Clear, high-contrast Zalo-style group poll card.
 */
const PollMessageCard = ({
  poll,
  conversationId,
  messageId,
  currentUserId,
  isOwn = false,
}) => {
  const { t } = useLanguage()
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [detailsOptionId, setDetailsOptionId] = useState(null)
  const [myVotedOptionIds, setMyVotedOptionIds] = useState(null)
  const [votePoll, { isLoading: isVoting }] = useVotePollMutation()
  const [closePoll, { isLoading: isClosing }] = useClosePollMutation()

  const myId = Number(currentUserId)
  const rawOptions = poll?.options
  const options = useMemo(
    () => (Array.isArray(rawOptions) ? rawOptions : []),
    [rawOptions],
  )
  const isClosed = Boolean(poll?.isClosed)
  const allowMultiple = Boolean(poll?.allowMultiple)
  const isCreator =
    isOwn ||
    (Number.isFinite(myId) && myId > 0 && Number(poll?.createdById) === myId)

  const rawTotalVoters = poll?.totalVoters
  const totalVotes = useMemo(
    () => options.reduce((sum, opt) => sum + getOptionVoteCount(opt), 0),
    [options],
  )

  const uniqueVoterCount = useMemo(() => {
    if (Number.isFinite(rawTotalVoters)) return rawTotalVoters
    const set = new Set()
    for (const opt of options) {
      if (Array.isArray(opt.voterIds)) {
        for (const id of opt.voterIds) set.add(Number(id))
      }
    }
    return set.size
  }, [options, rawTotalVoters])

  const handleToggleOption = async (optionId) => {
    if (isClosed || isVoting || !conversationId || !messageId) return

    const currentSelected =
      myVotedOptionIds !== null
        ? myVotedOptionIds.filter((id) => options.some((opt) => opt.id === id))
        : options
            .filter(
              (opt) =>
                Array.isArray(opt.voterIds) &&
                opt.voterIds.some((id) => Number(id) === myId),
            )
            .map((opt) => opt.id)

    let nextSelected
    if (allowMultiple) {
      nextSelected = currentSelected.includes(optionId)
        ? currentSelected.filter((id) => id !== optionId)
        : [...currentSelected, optionId]
    } else {
      nextSelected = currentSelected.includes(optionId) ? [] : [optionId]
    }

    try {
      await votePoll({
        conversationId,
        messageId,
        optionIds: nextSelected,
      }).unwrap()
      setMyVotedOptionIds(nextSelected)
    } catch (err) {
      console.error("Failed to vote poll:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.poll?.voteFailed ||
          "Không thể bình chọn",
      )
    }
  }

  const handleClosePoll = async () => {
    if (isClosed || isClosing || !conversationId || !messageId) return
    try {
      await closePoll({ conversationId, messageId }).unwrap()
      toast.success(t?.chat?.poll?.closedSuccess || "Đã đóng bình chọn")
    } catch (err) {
      console.error("Failed to close poll:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.poll?.closeFailed ||
          "Không thể đóng bình chọn",
      )
    }
  }

  return (
    <div
      className="w-full space-y-3 text-left"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Question & metadata */}
      <div className="space-y-1">
        <div className="flex items-start gap-2">
          <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#990011]/10 text-[#990011] dark:bg-red-500/20 dark:text-red-300">
            <BarChart3 size={14} />
          </div>
          <p className="text-[15px] font-bold leading-snug break-words text-gray-900 dark:text-white">
            {poll?.question}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-gray-500 dark:text-neutral-400">
          {allowMultiple && (
            <span>{t?.chat?.poll?.multiChoice || "Chọn nhiều phương án"}</span>
          )}
          {isClosed && (
            <span className="inline-flex items-center gap-1 font-medium text-gray-600 dark:text-neutral-300">
              <Lock size={11} />
              {t?.chat?.poll?.closed || "Đã kết thúc"}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDetailsOptionId("all")}
          className="inline-flex items-center gap-0.5 text-xs font-medium text-[#990011] dark:text-red-400 hover:underline pt-0.5 cursor-pointer"
        >
          <span>
            {(t?.chat?.poll?.votersCount || "{{count}} người đã bình chọn").replace(
              "{{count}}",
              String(uniqueVoterCount),
            )}
          </span>
          <ChevronRight size={13} />
        </button>
      </div>

      {/* Options with right-aligned vote count column */}
      <div className="space-y-2">
        {options.map((opt) => {
          const votes = getOptionVoteCount(opt)
          const isSelected =
            myVotedOptionIds !== null
              ? myVotedOptionIds.includes(opt.id)
              : Number.isFinite(myId) &&
                myId > 0 &&
                Array.isArray(opt.voterIds) &&
                opt.voterIds.some((id) => Number(id) === myId)
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0

          return (
            <div key={opt.id} className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isClosed || isVoting}
                onClick={() => handleToggleOption(opt.id)}
                className={`relative flex-1 min-w-0 overflow-hidden rounded-lg border px-3 py-2.5 text-left text-sm transition-all ${
                  isClosed
                    ? "cursor-default"
                    : "cursor-pointer hover:border-[#990011]/50"
                } ${
                  isSelected
                    ? "border-[#990011]/50 bg-[#990011]/8 text-gray-900 dark:border-red-400/50 dark:bg-red-500/15 dark:text-white"
                    : "border-gray-200 dark:border-[#3F3F3F] bg-gray-100/70 dark:bg-[#1B1B1B] text-gray-900 dark:text-white"
                }`}
              >
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                    isSelected
                      ? "bg-[#990011]/20 dark:bg-red-500/25"
                      : "bg-gray-200/80 dark:bg-white/10"
                  }`}
                  style={{ width: `${pct}%` }}
                />
                <span className="relative z-10 flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-[#990011] bg-[#990011] text-white"
                        : "border-gray-300 dark:border-neutral-500 bg-white dark:bg-transparent"
                    }`}
                  >
                    {isSelected && <Check size={10} strokeWidth={3} />}
                  </span>
                  <span className="truncate font-medium">{opt.text}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDetailsOptionId(opt.id)}
                title={t?.chat?.poll?.detailsTitle || "Chi tiết bình chọn"}
                className="w-7 shrink-0 text-right tabular-nums text-xs font-semibold text-gray-700 dark:text-neutral-200 hover:text-[#990011] dark:hover:text-red-400 hover:underline cursor-pointer"
              >
                {votes}
              </button>
            </div>
          )
        })}
      </div>

      {/* Prominent creator action buttons */}
      {!isClosed && isCreator && (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 dark:border-[#3F3F3F] py-2 text-xs font-semibold text-gray-800 dark:text-neutral-100 hover:bg-gray-50 dark:hover:bg-[#303030] transition-colors cursor-pointer"
          >
            <Pencil size={12} />
            {t?.chat?.poll?.editAction || "Sửa"}
          </button>
          <button
            type="button"
            disabled={isClosing}
            onClick={handleClosePoll}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#990011]/40 dark:border-red-400/40 py-2 text-xs font-semibold text-[#990011] dark:text-red-400 hover:bg-[#990011]/5 dark:hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Lock size={12} />
            {t?.chat?.poll?.closeAction || "Đóng"}
          </button>
        </div>
      )}

      {isEditOpen && (
        <CreatePollModal
          open={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          conversationId={conversationId}
          mode="edit"
          messageId={messageId}
          initialPoll={poll}
        />
      )}

      {detailsOptionId !== null && (
        <PollDetailsModal
          open={detailsOptionId !== null}
          onClose={() => setDetailsOptionId(null)}
          conversationId={conversationId}
          messageId={messageId}
          poll={poll}
          initialOptionId={detailsOptionId}
        />
      )}
    </div>
  )
}

export default PollMessageCard
