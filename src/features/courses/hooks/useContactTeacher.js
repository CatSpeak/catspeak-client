import { useContext } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "react-hot-toast"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useCreatePrivateConversationMutation } from "@/store/api/social/conversationsApi"

const useContactTeacher = () => {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const authModal = useContext(AuthModalContext)
  const { t } = useLanguage()
  const [createConversation, { isLoading } = {}] = useCreatePrivateConversationMutation()
  const errorMessage = t.courses?.studentCourseDetail?.chatOpenFailed || "Không thể mở hộp thoại."

  const contactTeacher = async (teacherId) => {
    if (!isAuthenticated) {
      authModal?.openAuthModal?.("login", window.location.pathname)
      return
    }
    if (!teacherId || isLoading) return
    try {
      const conversation = await createConversation(teacherId).unwrap()
      const id = conversation?.id ?? conversation?.conversationId ?? conversation?.data?.id
      if (id == null) {
        toast.error(errorMessage)
        return
      }
      navigate(`/chat/${encodeURIComponent(String(id))}`)
    } catch {
      toast.error(errorMessage)
    }
  }

  return { contactTeacher, isContacting: isLoading }
}

export default useContactTeacher
