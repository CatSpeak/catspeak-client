import React, { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import toast from "react-hot-toast"
import { Check, Loader2, X } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import {
  useGetPendingFriendRequestsQuery,
  useRespondFriendRequestMutation,
} from "@/store/api/social/friendshipApi"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const RequesterAvatar = ({ src, name }) => {
  const safeSrc = getSafeMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState(null)
  const imgError = Boolean(safeSrc) && failedSrc === safeSrc

  if (safeSrc && !imgError) {
    return (
      <img
        src={safeSrc}
        alt={name}
        onError={() => setFailedSrc(safeSrc)}
        className="h-full w-full object-cover"
      />
    )
  }

  return (
    <span className="flex h-full w-full items-center justify-center text-sm font-bold text-slate-500 dark:text-gray-300">
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}

const FriendRequestsModal = ({ open, onClose, t }) => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [pendingIds, setPendingIds] = useState(() => new Set())
  const [handledIds, setHandledIds] = useState(() => new Set())
  const hasLoadedRef = useRef(false)
  const sentinelRef = useRef(null)
  const [respond] = useRespondFriendRequestMutation()

  const { data, isLoading, isFetching } = useGetPendingFriendRequestsQuery(
    { page, pageSize: 12 },
    { skip: !open },
  )

  const allRequests = data?.data || []
  const requests = allRequests.filter(
    (request) => !handledIds.has(request.friendshipId),
  )
  const total = data?.total ?? allRequests.length
  const hasMore = data?.hasMore ?? allRequests.length < total

  useEffect(() => {
    if (open) {
      setPage(1)
      setHandledIds(new Set())
    } else hasLoadedRef.current = false
  }, [open])

  useEffect(() => {
    if (!open) return
    if (!isLoading) hasLoadedRef.current = true
    else hasLoadedRef.current = false
  }, [open, isLoading])

  useEffect(() => {
    if (!open || !hasLoadedRef.current || isLoading) return
    // Don't close while another page is still loading: the list may not be empty.
    if (requests.length === 0 && !isFetching && !hasMore) onClose?.()
  }, [open, isLoading, isFetching, requests.length, hasMore, onClose])

  useEffect(() => {
    if (!open || !hasMore || isFetching) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setPage((prev) => prev + 1)
      },
      { root: null, rootMargin: "120px", threshold: 0.1 },
    )
    const element = sentinelRef.current
    if (element) observer.observe(element)
    return () => {
      if (element) observer.unobserve(element)
    }
  }, [open, hasMore, isFetching])

  const handleRespond = async (friendshipId, action) => {
    if (pendingIds.has(friendshipId)) return
    setPendingIds((prev) => new Set(prev).add(friendshipId))
    try {
      await respond({ friendshipId, action }).unwrap()
      setHandledIds((prev) => new Set(prev).add(friendshipId))
    } catch {
      toast.error(
        t?.profile?.teacherProfile?.actionError ||
          "Có lỗi xảy ra, vui lòng thử lại.",
      )
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev)
        next.delete(friendshipId)
        return next
      })
    }
  }

  // Navigating to the sender's profile must close the request modal first.
  const handleOpenProfile = (accountId) => {
    if (!accountId) return
    onClose?.()
    navigate(`/workspace/profile/${accountId}`)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="text-base font-extrabold text-slate-900 dark:text-white">
          {t?.profile?.teacherProfile?.allRequests || "Lời mời kết bạn"}
        </span>
      }
      className="md:max-w-xl"
      bodyClassName="p-0"
    >
      <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto p-4">
        {isLoading && requests.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-slate-400">
            <Loader2 size={16} className="animate-spin" />
            {t?.profile?.teacherProfile?.loading || "Đang tải..."}
          </div>
        ) : (
          requests.map((request) => {
            const requester = request.requester || {}
            const name = requester.fullName || requester.username || "Người dùng"
            const isPending = pendingIds.has(request.friendshipId)
            return (
              <div
                key={request.friendshipId}
                className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-[#333333] dark:bg-[#222222]"
              >
                <button
                  type="button"
                  onClick={() => handleOpenProfile(requester.accountId)}
                  className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-slate-200 text-left dark:bg-[#2A2A2A]"
                  aria-label={name}
                >
                  <RequesterAvatar src={requester.avatarImageUrl} name={name} />
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleOpenProfile(requester.accountId)}
                    className="block max-w-full truncate text-left text-sm font-bold text-slate-900 hover:underline dark:text-white"
                  >
                    {name}
                  </button>
                  <p className="text-[11px] text-slate-500 dark:text-gray-400">
                    {t?.profile?.teacherProfile?.mutualFriends?.replace(
                      "{{count}}",
                      requester.mutualFriendsCount ?? 0,
                    ) ||
                      `${requester.mutualFriendsCount ?? 0} bạn chung`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRespond(request.friendshipId, "decline")}
                    aria-label={t?.profile?.teacherProfile?.decline || "Từ chối"}
                    title={t?.profile?.teacherProfile?.decline || "Từ chối"}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-60 dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:bg-[#2A2A2A]"
                  >
                    <X size={12} />
                    <span className="hidden sm:inline">
                      {t?.profile?.teacherProfile?.decline || "Từ chối"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRespond(request.friendshipId, "accept")}
                    aria-label={t?.profile?.teacherProfile?.accept || "Chấp nhận"}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#990011] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#80000e] disabled:opacity-60 dark:bg-[#B20514]"
                  >
                    <Check size={12} />
                    {t?.profile?.teacherProfile?.accept || "Chấp nhận"}
                  </button>
                </div>
              </div>
            )
          })
        )}

        <div ref={sentinelRef} className="h-2" />
        {isFetching && requests.length > 0 && (
          <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-slate-400">
            <Loader2 size={14} className="animate-spin" />
          </div>
        )}
      </div>
    </Modal>
  )
}

export default FriendRequestsModal
