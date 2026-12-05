import { useCallback } from "react"
import { useInRouterContext, useLocation, useNavigate } from "react-router-dom"
import { toast } from "react-hot-toast"
import { useEnsureClassChatGroupMutation } from "@/store/api/coursesApi"
import { useLanguage } from "@/shared/context/LanguageContext"

// Mirrors ChatPage's `?from=` contract: only a same-origin class detail route
// is accepted, so the back target can never become an open redirect.
const CLASS_BACK_TARGET_PATTERN = /^\/workspace\/(?:learning|courses)\/class\/\d+$/

const getCurrentPathname = () =>
  typeof window !== "undefined" && typeof window.location?.pathname === "string"
    ? window.location.pathname
    : null

const buildChatPath = (chatGroupId, fromPath) => {
  const path = `/chat/${chatGroupId}`
  if (
    typeof fromPath !== "string" ||
    !CLASS_BACK_TARGET_PATTERN.test(fromPath)
  ) {
    return path
  }
  return `${path}?from=${encodeURIComponent(fromPath)}`
}

/**
 * Open a class group chat.
 *
 * Uses the class' cached chatGroupId when present; otherwise asks the backend
 * to ensure the group exists and navigates with the returned id. Never falls
 * back to the empty "/chat" route — a missing id is surfaced as an error toast.
 *
 * When invoked from a class detail route, forwards the originating pathname as
 * `?from=` so ChatPage can render its "Quay lại lớp" (back to class) action.
 * Inside a Router the pathname comes from `useLocation`; outside one it falls
 * back to `window.location` so isolated renders (component tests) stay safe.
 */
const useOpenClassChat = () => {
  const navigate = useNavigate()
  const inRouterContext = useInRouterContext()
  // Router context is fixed for the lifetime of a mounted component, so this
  // conditional call is stable; it keeps the hook renderable in isolated
  // renders that have no <Router> (e.g. component tests).
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const routerPathname = inRouterContext ? useLocation().pathname : null
  const { t } = useLanguage()
  const [ensureClassChatGroup] = useEnsureClassChatGroupMutation()

  return useCallback(
    async ({ classId, chatGroupId, isTeacher = false, from } = {}) => {
      const fromPath = from ?? routerPathname ?? getCurrentPathname()
      const existingId = Number(chatGroupId)
      if (Number.isSafeInteger(existingId) && existingId > 0) {
        navigate(buildChatPath(existingId, fromPath))
        return
      }

      if (classId == null || classId === "") {
        toast.error(
          t?.chat?.classChat?.openFailed ||
            "Không thể mở nhóm chat của lớp. Vui lòng thử lại.",
          { id: "class-chat-open-error" },
        )
        return
      }

      try {
        const response = await ensureClassChatGroup({
          classId,
          isTeacher: Boolean(isTeacher),
        }).unwrap()
        const ensuredId = Number(response?.chatGroupId ?? response?.data?.chatGroupId)
        if (!Number.isSafeInteger(ensuredId) || ensuredId <= 0) {
          throw new Error("Missing chatGroupId")
        }
        navigate(buildChatPath(ensuredId, fromPath))
      } catch (err) {
        toast.error(
          err?.data?.message ||
            t?.chat?.classChat?.openFailed ||
            "Không thể mở nhóm chat của lớp. Vui lòng thử lại.",
          { id: "class-chat-open-error" },
        )
      }
    },
    [navigate, ensureClassChatGroup, t, routerPathname],
  )
}

export default useOpenClassChat
