import React, { useCallback, useEffect, useMemo, useState } from "react"
import { useInRouterContext, useLocation } from "react-router-dom"
import { useSelector } from "react-redux"
import { MessageSquareHeart, X } from "lucide-react"
import {
  selectIsAuthenticated,
  selectCurrentUser,
  selectCurrentToken,
  decodeJwtPayload,
} from "@/store/slices/authSlice"
import { useGetPendingStudentTrustFeedbackQuery } from "@/store/api/teacherTrustApi"
import {
  getLocation,
  subscribeToLocation,
} from "@/features/video-call/hooks/useNavigateRef"
import { useLanguage } from "@/shared/context/LanguageContext"
import TrustFeedbackModal from "@/features/courses/components/TrustFeedbackModal"

const DISMISSED_STORAGE_PREFIX = "catspeak_dismissed_trust_feedback_"

const MEET_ROUTE_PATTERN = /\/meet(?:\/|$)/
const REVIEW_ROUTE_PATTERN = /\/review/
const INLINE_BANNER_ROUTE_PREFIXES = [
  "/workspace/learner-dashboard",
  "/workspace/learning",
]

const getInitialPathname = () =>
  typeof window !== "undefined" &&
  typeof window.location?.pathname === "string"
    ? window.location.pathname
    : ""

const isSuppressedRoute = (pathname) => {
  const path = String(pathname || "")
  if (MEET_ROUTE_PATTERN.test(path)) return true
  if (REVIEW_ROUTE_PATTERN.test(path)) return true
  return INLINE_BANNER_ROUTE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  )
}

const LocationPathnameBridge = ({ onChange }) => {
  const { pathname } = useLocation()
  useEffect(() => {
    onChange(pathname)
  }, [onChange, pathname])
  return null
}

const LocationPathnameSync = ({ onChange }) => {
  const inRouterContext = useInRouterContext()

  useEffect(() => {
    if (inRouterContext || typeof window === "undefined") return undefined
    const sync = () => onChange(getLocation()?.pathname || getInitialPathname())
    sync()
    const unsubscribe = subscribeToLocation(sync)
    window.addEventListener("popstate", sync)
    window.addEventListener("hashchange", sync)
    return () => {
      unsubscribe()
      window.removeEventListener("popstate", sync)
      window.removeEventListener("hashchange", sync)
    }
  }, [inRouterContext, onChange])

  if (!inRouterContext) return null
  return <LocationPathnameBridge onChange={onChange} />
}

const getStorageKey = (userId) =>
  userId ? `${DISMISSED_STORAGE_PREFIX}${userId}` : null

const getSessionStorageSafe = () => {
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage : null
  } catch {
    return null
  }
}

const getDismissedInvites = (userId) => {
  const key = getStorageKey(userId)
  const storage = getSessionStorageSafe()
  if (!key || !storage) return {}
  try {
    const raw = storage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

const isInviteDismissed = (userId, inviteId) => {
  if (!userId || inviteId === undefined || inviteId === null) return false
  const dismissedMap = getDismissedInvites(userId)
  return Boolean(dismissedMap[String(inviteId)])
}

const markInviteDismissed = (userId, inviteId) => {
  const key = getStorageKey(userId)
  const storage = getSessionStorageSafe()
  if (!key || inviteId === undefined || inviteId === null || !storage) return
  try {
    const dismissedMap = getDismissedInvites(userId)
    dismissedMap[String(inviteId)] = true
    storage.setItem(key, JSON.stringify(dismissedMap))
  } catch (e) {
    console.error("Failed to save dismissed trust feedback prompt", e)
  }
}

const isInviteExpired = (invite) => {
  const expiresMs = Date.parse(invite?.expiresAtUtc || "")
  return Number.isFinite(expiresMs) && expiresMs <= Date.now()
}

const getHoursRemaining = (invite) => {
  const expiresMs = Date.parse(invite?.expiresAtUtc || "")
  if (!Number.isFinite(expiresMs)) return null
  const remainingMs = expiresMs - Date.now()
  if (remainingMs <= 0) return 0
  return Math.max(1, Math.ceil(remainingMs / 3600000))
}

const usePendingTrustFeedback = ({ skip = false } = {}) => {
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const currentUser = useSelector(selectCurrentUser)
  const token = useSelector(selectCurrentToken)
  const { t } = useLanguage()
  const ts = t?.trustScore || {}
  const tf = ts.feedback || {}
  const [dismissVersion, setDismissVersion] = useState(0)
  const [activeInvite, setActiveInvite] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)

  const tokenPayload = useMemo(() => {
    if (
      typeof token === "string" &&
      token &&
      typeof decodeJwtPayload === "function"
    ) {
      return decodeJwtPayload(token)
    }
    return null
  }, [token])

  const resolvedUserId = useMemo(() => {
    const directId =
      currentUser?.id ??
      currentUser?.userId ??
      currentUser?.accountId ??
      currentUser?._id
    if (
      directId !== undefined &&
      directId !== null &&
      String(directId).trim()
    ) {
      return String(directId).trim()
    }
    if (tokenPayload) {
      const jwtId =
        tokenPayload?.accountId ??
        tokenPayload?.nameid ??
        tokenPayload?.[
          "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"
        ] ??
        tokenPayload?.sub
      if (jwtId !== undefined && jwtId !== null && String(jwtId).trim()) {
        return String(jwtId).trim()
      }
    }
    return null
  }, [currentUser, tokenPayload])

  const resolvedRole =
    currentUser?.accountType ||
    tokenPayload?.accountType ||
    tokenPayload?.role ||
    tokenPayload?.[
      "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"
    ] ||
    ""
  const isTeacherPersona = Array.isArray(resolvedRole)
    ? resolvedRole.some(
        (role) => String(role || "").trim().toLowerCase() === "teacher",
      )
    : String(resolvedRole).trim().toLowerCase() === "teacher"

  const canQuery =
    !skip && Boolean(isAuthenticated) && !isTeacherPersona

  const { data: pending } = useGetPendingStudentTrustFeedbackQuery(undefined, {
    skip: !canQuery,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  })

  const activeInvites = useMemo(() => {
    const list = Array.isArray(pending) ? pending : []
    return list.filter((invite) => {
      if (!invite || invite.inviteId === undefined || invite.inviteId === null)
        return false
      if (isInviteExpired(invite)) return false
      if (isInviteDismissed(resolvedUserId, invite.inviteId)) return false
      return true
    })
    // dismissVersion intentionally retriggers filtering after local dismiss
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, resolvedUserId, dismissVersion])

  const openModal = useCallback((invite) => {
    setActiveInvite(invite)
    setModalOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setModalOpen(false)
  }, [])

  const dismissInvite = useCallback(
    (inviteId) => {
      if (resolvedUserId && inviteId !== undefined && inviteId !== null) {
        markInviteDismissed(resolvedUserId, inviteId)
      }
      setDismissVersion((v) => v + 1)
    },
    [resolvedUserId],
  )

  const handleSubmitted = useCallback(
    (inviteId) => {
      if (resolvedUserId && inviteId !== undefined && inviteId !== null) {
        markInviteDismissed(resolvedUserId, inviteId)
      }
      setDismissVersion((v) => v + 1)
    },
    [resolvedUserId],
  )

  return {
    ts,
    tf,
    activeInvites,
    activeInvite,
    modalOpen,
    openModal,
    closeModal,
    dismissInvite,
    handleSubmitted,
    canShow: Boolean(isAuthenticated) && !isTeacherPersona,
  }
}

const TrustFeedbackBanner = ({ className = "" }) => {
  const {
    ts,
    tf,
    activeInvites,
    activeInvite,
    modalOpen,
    openModal,
    closeModal,
    dismissInvite,
    handleSubmitted,
    canShow,
  } = usePendingTrustFeedback()

  if (!canShow) return null

  const invite = activeInvites[0] || null
  const showBanner = Boolean(invite)
  if (!showBanner && !modalOpen) return null

  const hours = invite ? getHoursRemaining(invite) : null
  const expiresText =
    hours !== null && hours > 0
      ? (tf.expiresInHours || "Expires in {{hours}} hours").replace(
          "{{hours}}",
          String(hours),
        )
      : ""
  const countText =
    activeInvites.length > 1
      ? (tf.bannerCount || "You have {{count}} sessions waiting for feedback.").replace(
          "{{count}}",
          String(activeInvites.length),
        )
      : ""

  return (
    <>
      {showBanner ? (
        <section
          aria-label={tf.bannerTitle || "Session feedback"}
          className={`w-full rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/20 ${className}`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                <MessageSquareHeart size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {tf.bannerTitle || "Rate your recent session"}
                </h3>
                <p className="mt-0.5 text-sm text-gray-700 dark:text-gray-300">
                  {tf.bannerDesc || "Your feedback helps us improve teaching quality."}
                </p>
                <p className="mt-1 truncate text-sm text-gray-600 dark:text-gray-400">
                  {[invite.classTitle, invite.teacherDisplayName]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                  {expiresText ? (
                    <span className="text-amber-700 dark:text-amber-400">
                      {expiresText}
                    </span>
                  ) : null}
                  {countText ? (
                    <span className="text-gray-600 dark:text-gray-400">
                      {countText}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openModal(invite)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#990011] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#7a000d] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
              >
                {tf.bannerCta || "Give feedback"}
              </button>
              <button
                type="button"
                onClick={() => dismissInvite(invite.inviteId)}
                aria-label={tf.bannerDismiss || "Dismiss"}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border border-transparent px-3 text-sm font-medium text-gray-600 transition-colors hover:bg-amber-100/70 motion-reduce:transition-none dark:text-gray-300 dark:hover:bg-[#2c2c2c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
              >
                <X size={16} aria-hidden="true" />
                <span>{tf.bannerDismiss || "Dismiss"}</span>
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <TrustFeedbackModal
        open={modalOpen}
        invite={activeInvite}
        onClose={closeModal}
        onSubmitted={handleSubmitted}
        ts={ts}
      />
    </>
  )
}

export const TrustFeedbackGlobalPrompt = () => {
  const [pathname, setPathname] = useState(
    () => getLocation()?.pathname || getInitialPathname(),
  )
  const handlePathnameChange = useCallback((nextPathname) => {
    setPathname(nextPathname || "")
  }, [])

  const suppressed = isSuppressedRoute(pathname)
  const {
    ts,
    tf,
    activeInvites,
    activeInvite,
    modalOpen,
    openModal,
    closeModal,
    dismissInvite,
    handleSubmitted,
    canShow,
  } = usePendingTrustFeedback({ skip: suppressed })

  if (!canShow) {
    return <LocationPathnameSync onChange={handlePathnameChange} />
  }

  const invite = suppressed ? null : activeInvites[0] || null
  const showPrompt = Boolean(invite)
  if (!showPrompt && !modalOpen) {
    return <LocationPathnameSync onChange={handlePathnameChange} />
  }

  const hours = invite ? getHoursRemaining(invite) : null
  const expiresText =
    hours !== null && hours > 0
      ? (tf.expiresInHours || "Expires in {{hours}} hours").replace(
          "{{hours}}",
          String(hours),
        )
      : ""

  return (
    <>
      <LocationPathnameSync onChange={handlePathnameChange} />
      {showPrompt ? (
        <aside
          aria-label={tf.bannerTitle || "Session feedback"}
          className="fixed bottom-4 right-4 z-40 w-[min(24rem,calc(100vw-2rem))] max-w-sm rounded-2xl border border-border bg-white p-4 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1A1A1A]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                <MessageSquareHeart size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {tf.bannerTitle || "Rate your recent session"}
                </h3>
                <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">
                  {[invite.classTitle, invite.teacherDisplayName]
                    .filter(Boolean)
                    .join(" · ") || tf.bannerDesc}
                </p>
                {activeInvites.length > 1 ? (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {(tf.bannerCount || "You have {{count}} sessions waiting for feedback.").replace(
                      "{{count}}",
                      String(activeInvites.length),
                    )}
                  </p>
                ) : null}
                {expiresText ? (
                  <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                    {expiresText}
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissInvite(invite.inviteId)}
              aria-label={tf.bannerDismiss || "Dismiss"}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-gray-100 motion-reduce:transition-none dark:text-gray-400 dark:hover:bg-[#2c2c2c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => dismissInvite(invite.inviteId)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 motion-reduce:transition-none dark:text-gray-300 dark:hover:bg-[#2c2c2c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
            >
              {tf.bannerDismiss || "Dismiss"}
            </button>
            <button
              type="button"
              onClick={() => openModal(invite)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#990011] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#7a000d] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
            >
              {tf.bannerCta || "Give feedback"}
            </button>
          </div>
        </aside>
      ) : null}

      <TrustFeedbackModal
        open={modalOpen}
        invite={activeInvite}
        onClose={closeModal}
        onSubmitted={handleSubmitted}
        ts={ts}
      />
    </>
  )
}

export default TrustFeedbackBanner
