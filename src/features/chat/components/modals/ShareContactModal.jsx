import React, { useState, useMemo } from "react"
import { Check, Share2, Send } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import Avatar from "@/shared/components/ui/Avatar"
import GroupAvatar from "../GroupAvatar"
import { PillButton } from "@/shared/components/ui/buttons"
import {
  useGetConversationsQuery,
  useSendMessageMutation,
} from "@/store/api/social/conversationsApi"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { useLanguage } from "@/shared/context/LanguageContext"
import toast from "react-hot-toast"

const ShareContactModal = ({ open, onClose, contact, excludeConversationId }) => {
  const { t } = useLanguage()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { data: rawConversations = [], isLoading } = useGetConversationsQuery(
    undefined,
    { skip: !open },
  )
  const [sendMessage] = useSendMessageMutation()

  const conversations = useMemo(() => {
    const list = Array.isArray(rawConversations)
      ? rawConversations
      : rawConversations?.data || rawConversations?.items || []
    return list.filter((c) => {
      const cId = c.conversationId ?? c.id
      if (
        excludeConversationId != null &&
        String(cId) === String(excludeConversationId)
      ) {
        return false
      }
      return true
    })
  }, [rawConversations, excludeConversationId])

  const filteredConversations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return conversations
    return conversations.filter((c) => {
      const name = c.isGroup
        ? c.groupName || c.name || ""
        : c.friend?.username || c.friend?.name || c.name || ""
      return name.toLowerCase().includes(q)
    })
  }, [conversations, searchQuery])

  const toggleSelect = (convId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(convId)) next.delete(convId)
      else next.add(convId)
      return next
    })
  }

  const handleClose = () => {
    if (isSubmitting) return
    setSearchQuery("")
    setSelectedIds(new Set())
    onClose?.()
  }

  const contactId = contact?.accountId || contact?.id
  const contactName =
    contact?.nickname || contact?.username || contact?.name || "User"
  const contactAvatar = contact?.avatarImageUrl || contact?.avatar || null

  const handleShare = async () => {
    if (!contactId || selectedIds.size === 0) return
    setIsSubmitting(true)
    const payloadStr = JSON.stringify({
      type: "contact",
      accountId: Number(contactId),
      username: contact?.username || contactName,
      nickname: contact?.nickname || null,
      avatarImageUrl: contactAvatar,
      level: contact?.level || null,
    })

    const targets = Array.from(selectedIds).map(Number)
    try {
      await Promise.all(
        targets.map((targetId) =>
          sendMessage({
            conversationId: targetId,
            messageData: {
              messageContent: payloadStr,
              messageType: 8,
            },
          }).unwrap(),
        ),
      )

      const successMsg = t?.chat?.userPanel?.shareContactSuccess
        ? t.chat.userPanel.shareContactSuccess.replace(
            "{{count}}",
            String(targets.length),
          )
        : `Đã chia sẻ liên hệ tới ${targets.length} cuộc trò chuyện`
      toast.success(successMsg)
      setSearchQuery("")
      setSelectedIds(new Set())
      onClose?.()
    } catch (err) {
      console.error("Failed to share contact:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.userPanel?.shareContactFailed ||
          "Không thể chia sẻ liên hệ",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open || !contact) return null

  return (
    <Modal
      open={open}
      onClose={handleClose}
      className="md:max-w-md w-full"
      showCloseButton={true}
      title={
        <div className="flex items-center gap-2">
          <Share2 size={18} className="text-[#990011] dark:text-red-400" />
          <span>
            {t?.chat?.userPanel?.shareContactTitle || "Chia sẻ liên hệ"}
          </span>
        </div>
      }
      bodyClassName="p-0 flex-1 overflow-hidden flex flex-col"
      footer={
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border dark:border-[#3F3F3F]">
          <PillButton
            variant="secondary"
            size="sm"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            {t?.chat?.cancel || "Hủy"}
          </PillButton>
          <PillButton
            variant="primary"
            size="sm"
            onClick={handleShare}
            disabled={selectedIds.size === 0 || isSubmitting}
            loading={isSubmitting}
            startIcon={<Send size={15} />}
          >
            {t?.chat?.userPanel?.shareContactAction || "Chia sẻ"}
            {selectedIds.size > 0 ? ` (${selectedIds.size})` : ""}
          </PillButton>
        </div>
      }
    >
      {/* Contact Preview Card */}
      <div className="px-4 pt-3 pb-2">
        <div className="flex items-center gap-3 rounded-xl border border-border dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#242424] p-3">
          <Avatar
            size={44}
            name={contactName}
            src={contactAvatar}
            accountId={contactId}
            className={getParticipantTheme(contactId || contactName).avatarClass}
          />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm text-gray-900 dark:text-white truncate">
              {contactName}
            </p>
            <p className="text-xs text-secondary dark:text-[#AAAAAA]">
              {t?.chat?.contactCardLabel || "Danh thiếp liên hệ"}
            </p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="px-4 py-2">
        <SearchInput
          placeholder={
            t?.chat?.sidebar?.searchPlaceholder || "Tìm kiếm cuộc trò chuyện..."
          }
          value={searchQuery}
          onChange={(e) =>
            setSearchQuery(typeof e === "string" ? e : e?.target?.value ?? "")
          }
        />
      </div>

      {/* Conversation List */}
      <div className="max-h-[280px] min-h-[180px] overflow-y-auto px-2 pb-2">
        {isLoading ? (
          <p className="py-8 text-center text-xs text-secondary dark:text-[#AAAAAA]">
            {t?.chat?.loading || "Đang tải..."}
          </p>
        ) : filteredConversations.length === 0 ? (
          <p className="py-8 text-center text-xs text-secondary dark:text-[#AAAAAA]">
            {t?.chat?.sidebar?.noConversations ||
              "Không tìm thấy cuộc trò chuyện nào"}
          </p>
        ) : (
          filteredConversations.map((conv) => {
            const convId = conv.conversationId ?? conv.id
            const isSelected = selectedIds.has(convId)
            const convName = conv.isGroup
              ? conv.groupName || conv.name
              : conv.friend?.username || conv.name || "Chat"

            return (
              <button
                key={convId}
                type="button"
                onClick={() => toggleSelect(convId)}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#990011]/8 dark:bg-red-400/10"
                    : "hover:bg-itemHover dark:hover:bg-[#272727]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {conv.isGroup ? (
                    <GroupAvatar conversation={conv} size={36} />
                  ) : (
                    <Avatar
                      size={36}
                      name={convName}
                      src={conv.friend?.avatarImageUrl}
                      accountId={conv.friend?.accountId}
                      className={
                        getParticipantTheme(
                          conv.friend?.accountId || convName,
                        ).avatarClass
                      }
                    />
                  )}
                  <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                    {convName}
                  </span>
                </div>

                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isSelected
                      ? "border-[#990011] bg-[#990011] text-white"
                      : "border-gray-300 dark:border-neutral-600"
                  }`}
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                </span>
              </button>
            )
          })
        )}
      </div>
    </Modal>
  )
}

export default ShareContactModal
