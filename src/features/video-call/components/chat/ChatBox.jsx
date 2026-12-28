import React, { useEffect, useState } from "react"
import { Bot, MessageSquare, X } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { M3_MOTION, tabSlideVariants } from "@/shared/constants/motion"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useAiSend } from "@/features/video-call/hooks/useAiSend"
import MessageList from "./MessageList"
import ChatInput from "./ChatInput"
import AiSummaryQuickBar from "./AiSummaryQuickBar"
import Tabs, { TabContent } from "@/shared/components/ui/navigation/Tabs"
import { IconButton } from "@/shared/components/ui/buttons"

const ChatBox = ({
  messages,
  onSendMessage,
  isConnected,
  className = "",
  onClose,
  hideTitle = false,
}) => {
  const { t } = useLanguage()
  const {
    user,
    aiMessages = [],
    setIsChatCollapsed,
    setIsAiCollapsed,
    unreadRoomChat,
    unreadAiChat,
    activeChatTab,
    setActiveChatTab,
    room,
    triggerStarterGreeting,
    loadMoreMeetingSuggestions,
    isAISession,
    isExternalAgentSupported = false,
    canManageExternalAgent = false,
    connectedExternalAgents = [],
    setShowExternalAgentModal,
    isCurrentUserPrompting,
  } = useGlobalVideoCall()

  const { sendAiMessage, sendExternalAgentSummary, shareSummaryMessage } = useAiSend()
  const [aiReplyTarget, setAiReplyTarget] = useState(null)
  const [roomReplyTarget, setRoomReplyTarget] = useState(null)
  const [isUserTyping, setIsUserTyping] = useState(false)
  const [retryingInteractionId, setRetryingInteractionId] = useState(null)

  const roomTopic =
    room?.topic ||
    (Array.isArray(room?.topics) && room?.topics.length > 0 ? room?.topics[0] : null)
  const roomLanguage = room?.languageType || room?.language || "en"

  // Bridge tab state → collapse state so useUnreadTracking works correctly
  useEffect(() => {
    if (activeChatTab === "room") {
      setIsChatCollapsed(false)
      setIsAiCollapsed(true)
    } else {
      setIsChatCollapsed(true)
      setIsAiCollapsed(false)
      // FR-001, BR-004: Trigger starter greeting once per session when opening AI tab
      if (typeof triggerStarterGreeting === "function") {
        triggerStarterGreeting(roomTopic, roomLanguage)
      }
    }
  }, [
    activeChatTab,
    setIsChatCollapsed,
    setIsAiCollapsed,
    triggerStarterGreeting,
    roomTopic,
    roomLanguage,
  ])

  const roomLabel = t.rooms?.chatBox?.title || "Tin nhắn phòng"
  const aiLabel = t.rooms?.chatBox?.aiAssistant || "Trợ lý Cat Speak"

  const chatTabs = [
    {
      id: "room",
      label: roomLabel,
      badge:
        activeChatTab !== "room" && unreadRoomChat > 0
          ? unreadRoomChat > 9
            ? "9+"
            : unreadRoomChat
          : null,
      badgeColor: "cath-red",
    },
    {
      id: "ai",
      label: aiLabel,
      badge:
        activeChatTab !== "ai" && unreadAiChat > 0
          ? unreadAiChat > 9
            ? "9+"
            : unreadAiChat
          : null,
      badgeColor: "cath-red",
    },
  ]

  // Handler when user clicks a suggested sentence -> ask AI about vocabulary (FR-001)
  const handleSendSuggestedSentence = (sentenceText, item) => {
    if (!sentenceText && !item) return
    const textToAsk = item?.targetText || sentenceText
    const template =
      t.rooms?.chatBox?.aiAskVocabularyPrompt ||
      'Gợi ý cho tôi các từ vựng phù hợp thường được sử dụng cho câu: "{{sentence}}"'
    const prompt = template.includes("{{sentence}}")
      ? template.replace("{{sentence}}", textToAsk)
      : `${template} "${textToAsk}"`
    sendAiMessage(prompt, { isPrivateAi: true })
  }

  // Handler to load more suggestions from dataset (FR-007)
  const handleLoadMoreSuggestions = () => {
    if (typeof loadMoreMeetingSuggestions === "function") {
      loadMoreMeetingSuggestions(roomTopic, roomLanguage)
    }
  }

  const externalAiCopy = t?.rooms?.videoCall?.externalAiAgent || {}
  const externalAgentNotConnectedMessage =
    externalAiCopy.agentNotConnectedError ||
    "Chưa có AI Agent nào đang kết nối trong phòng."

  const resolveExternalAgentTarget = (identity) =>
    (identity != null
      ? connectedExternalAgents.find(
          (agent) => String(agent.agentIdentity) === String(identity),
        )
      : null) ||
    connectedExternalAgents[0] ||
    null

  // Handler when user clicks a follow-up question button (FR-002, FR-005)
  // The parent message is forwarded so the thread (and therefore
  // `conversations`) continues instead of resetting to an empty array.
  const handleSelectFollowUp = (questionText, parentMessage = null) => {
    if (!questionText) return
    if (parentMessage?.isSummary) {
      // Strict Zero-Cost BYO isolation: external-agent summaries and their
      // follow-ups never fall back to catspeak-ai / sendAiMessage.
      const targetAgent = resolveExternalAgentTarget(
        parentMessage.agentIdentity || parentMessage.targetAgentIdentity,
      )
      if (connectedExternalAgents.length > 0 && canManageExternalAgent && targetAgent) {
        sendExternalAgentSummary("follow_up", targetAgent, {
          question: questionText,
          isPublic: Boolean(parentMessage?.isPublic),
        })
        return
      }
      toast.error(externalAgentNotConnectedMessage)
      return
    }
    sendAiMessage(questionText, {
      isPrivateAi: !parentMessage?.isPublic,
      replyTarget: parentMessage,
    })
  }

  // Handler to retry a failed AI prompt (E-003)
  const handleRetryAi = async (promptText, interactionId, options = {}) => {
    if (retryingInteractionId) return
    const retryTarget =
      options?.message || options?.interaction || options || {}
    const isSummaryRetry = Boolean(
      retryTarget?.isSummary || retryTarget?.summaryMode,
    )

    if (isSummaryRetry) {
      setRetryingInteractionId(
        interactionId || retryTarget?.id || promptText || "external-agent-retry",
      )
      try {
        // Strict Zero-Cost BYO isolation: never fall back to sendAiMessage.
        const targetAgent = resolveExternalAgentTarget(
          retryTarget.agentIdentity ||
            retryTarget.targetAgentIdentity ||
            retryTarget.from?.agentIdentity ||
            retryTarget.from?.targetAgentIdentity,
        )
        if (connectedExternalAgents.length > 0 && canManageExternalAgent && targetAgent) {
          const mode = retryTarget.summaryMode || "catch_up"
          const question =
            retryTarget.question ||
            (mode === "follow_up" || mode === "custom_question"
              ? retryTarget.promptRaw || promptText || null
              : null)
          await sendExternalAgentSummary(mode, targetAgent, {
            question,
            isPublic: Boolean(retryTarget.isPublic),
          })
        } else {
          toast.error(externalAgentNotConnectedMessage)
        }
      } finally {
        setRetryingInteractionId(null)
      }
      return
    }

    if (!promptText) return
    setRetryingInteractionId(interactionId || promptText)
    try {
      await sendAiMessage(promptText, {
        isPrivateAi: options.isPrivateAi !== undefined ? options.isPrivateAi : true,
        retryInteractionId: interactionId,
      })
    } finally {
      setRetryingInteractionId(null)
    }
  }

  return (
    <div className={`relative flex h-full flex-col overflow-hidden bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white ${className}`}>
      {/* Desktop Header */}
      {!hideTitle && (
        <div className="shrink-0 flex items-center justify-between h-16 gap-1 pl-4 pr-1 bg-white dark:bg-[#1A1A1A]">
          <h2 className="text-xl font-bold truncate flex-1 min-w-0">
            {t.rooms?.videoCall?.controls?.chat || "Trò chuyện"}
          </h2>
          {onClose && (
            <IconButton
              variant="ghost"
              onClick={onClose}
              title={t?.close || "Close"}
              aria-label={t?.close || "Close"}
            >
              <X />
            </IconButton>
          )}
        </div>
      )}

      {/* Tab Bar */}
      <div className="shrink-0 flex items-center border-b border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A]">
        <Tabs
          tabs={chatTabs}
          activeTab={activeChatTab}
          onChange={setActiveChatTab}
          fullWidth={true}
          className="flex-1 min-w-0 border-b-0"
        />
      </div>

      {/* Tab Content */}
      <TabContent
        activeTab={activeChatTab}
        tabs={chatTabs}
        variants={tabSlideVariants}
        transition={{ x: M3_MOTION.standard.spatial.fast }}
        className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-[#1A1A1A]"
        containerClassName="flex-1 flex flex-col min-h-0 overflow-hidden"
      >
        {/* AI Tab Content */}
        {activeChatTab === "ai" && (
          <>
            <MessageList
              messages={aiMessages}
              t={t}
              emptyText={
                t.rooms?.chatBox?.aiEmptyText ||
                "Ask the AI by typing @public-ai or @private-ai in the chat."
              }
              emptyIcon={Bot}
              onReplyTo={(msg) => setAiReplyTarget(msg)}
              onSendSuggestedSentence={handleSendSuggestedSentence}
              onLoadMoreSuggestions={handleLoadMoreSuggestions}
              onSelectFollowUp={handleSelectFollowUp}
              onRetryAi={handleRetryAi}
              onShareSummary={shareSummaryMessage}
              retryingInteractionId={retryingInteractionId}
              isUserTyping={isUserTyping}
              currentUser={user}
              canManageExternalAgent={canManageExternalAgent}
            />
            {!isAISession &&
              isExternalAgentSupported &&
              canManageExternalAgent &&
              connectedExternalAgents.length > 0 && (
                <AiSummaryQuickBar
                  connectedExternalAgents={connectedExternalAgents}
                  disabled={isCurrentUserPrompting}
                  onTriggerSummary={(mode, agent) =>
                    sendExternalAgentSummary(mode, agent)
                  }
                  onOpenAgentModal={() => setShowExternalAgentModal?.(true)}
                  t={t}
                />
              )}
            <ChatInput
              onSendMessage={onSendMessage}
              isConnected={isConnected}
              isAiInput={true}
              replyTarget={aiReplyTarget}
              onCancelReply={() => setAiReplyTarget(null)}
              onTypingChange={setIsUserTyping}
            />
          </>
        )}

        {/* Room Chat Tab Content */}
        {activeChatTab === "room" && (
          <>
            <MessageList
              messages={messages}
              t={t}
              emptyText={t.rooms?.chatBox?.empty || "No messages yet"}
              emptyIcon={MessageSquare}
              onReplyTo={(msg) => setRoomReplyTarget(msg)}
              currentUser={user}
              canManageExternalAgent={canManageExternalAgent}
            />
            <ChatInput
              onSendMessage={(text) => {
                onSendMessage(text, roomReplyTarget)
                setRoomReplyTarget(null)
              }}
              isConnected={isConnected}
              replyTarget={roomReplyTarget}
              onCancelReply={() => setRoomReplyTarget(null)}
            />
          </>
        )}
      </TabContent>
    </div>
  )
}

export default ChatBox
