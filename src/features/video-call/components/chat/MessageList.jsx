import React, { useRef, useEffect, useLayoutEffect, useState } from "react"
import { ArrowDown } from "lucide-react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { EmptyState } from "@/shared/components/ui/indicators"
import MessageBubble from "./MessageBubble"

const DEFAULT_VISIBLE_MESSAGES = 80

const getSenderKey = (msg) =>
  String(
    msg?.from?.identity ??
      msg?.senderId ??
      msg?.userId ??
      msg?.from?.name ??
      "",
  )

const isSameMinuteSenderGroup = (prev, curr) => {
  if (!prev || !curr) return false
  if (
    prev.isSystem ||
    curr.isSystem ||
    prev.type === "system" ||
    curr.type === "system" ||
    prev.isStarterGreeting ||
    curr.isStarterGreeting ||
    prev.isCorrectGuess ||
    curr.isCorrectGuess ||
    prev.isDrawGuessNotice ||
    curr.isDrawGuessNotice ||
    prev.sharedBy ||
    curr.sharedBy
  ) {
    return false
  }
  if (Boolean(prev.isPublic) !== Boolean(curr.isPublic)) return false
  if (Boolean(prev.from?.isLocal) !== Boolean(curr.from?.isLocal)) return false
  const prevKey = getSenderKey(prev)
  const currKey = getSenderKey(curr)
  if (!prevKey || prevKey !== currKey) return false
  if (!prev.timestamp || !curr.timestamp) return false
  const prevTime = new Date(prev.timestamp).getTime()
  const currTime = new Date(curr.timestamp).getTime()
  if (!Number.isFinite(prevTime) || !Number.isFinite(currTime)) return false
  return Math.floor(prevTime / 60000) === Math.floor(currTime / 60000)
}

const MessageList = ({
  messages,
  t,
  emptyText,
  emptyIcon,
  onReplyTo,
  onSendSuggestedSentence,
  onLoadMoreSuggestions,
  onSelectFollowUp,
  onRetryAi,
  onShareSummary,
  retryingInteractionId = null,
  isUserTyping = false,
  currentUser = null,
  canManageExternalAgent = false,
}) => {
  const scrollRef = useRef(null)
  const prevMessagesLength = useRef(0)
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const [visibleCount, setVisibleCount] = useState(DEFAULT_VISIBLE_MESSAGES)
  const loadingOlderRef = useRef(false)
  const prevScrollMetricsRef = useRef(null)
  const isNearBottomRef = useRef(true)
  const shouldReduceMotion = useReducedMotion()

  const hiddenCount = Math.max(0, messages.length - visibleCount)
  const visibleMessages =
    hiddenCount > 0 ? messages.slice(hiddenCount) : messages

  const handleLoadOlder = () => {
    const el = scrollRef.current
    if (el) {
      prevScrollMetricsRef.current = {
        scrollHeight: el.scrollHeight,
        scrollTop: el.scrollTop,
      }
    }
    loadingOlderRef.current = true
    setVisibleCount((prev) => prev + DEFAULT_VISIBLE_MESSAGES)
  }

  useLayoutEffect(() => {
    const prevMetrics = prevScrollMetricsRef.current
    const el = scrollRef.current
    if (!prevMetrics || !el) return
    el.scrollTop = el.scrollHeight - prevMetrics.scrollHeight + prevMetrics.scrollTop
    prevScrollMetricsRef.current = null
  }, [visibleCount])

  const checkScroll = () => {
    if (!scrollRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current
    const isScrolledNearBottom = scrollHeight - scrollTop - clientHeight < 50
    isNearBottomRef.current = isScrolledNearBottom
    setShowScrollBottom(!isScrolledNearBottom)
  }

  useEffect(() => {
    if (scrollRef.current) {
      if (loadingOlderRef.current) {
        loadingOlderRef.current = false
        prevMessagesLength.current = messages.length
        return
      }
      const { scrollHeight } = scrollRef.current
      const isInitialLoad = prevMessagesLength.current === 0
      // If user was near bottom before this update, or this is the first render with messages
      if (isNearBottomRef.current || isInitialLoad) {
        if (isInitialLoad || shouldReduceMotion) {
          scrollRef.current.scrollTop = scrollHeight
        } else {
          scrollRef.current.scrollTo({
            top: scrollHeight,
            behavior: "smooth",
          })
        }
      }
      prevMessagesLength.current = messages.length
      checkScroll()
    }
  }, [messages, shouldReduceMotion])

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      })
    }
  }

  return (
    <div className="relative flex flex-1 flex-col min-h-0 bg-white dark:bg-[#1A1A1A]">
      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-10">
        <AnimatePresence>
          {showScrollBottom && (
            <Motion.div
              key="scroll-to-bottom"
              className="pointer-events-auto"
              initial={
                shouldReduceMotion ? false : { opacity: 0, y: 12 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }
              }
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : {
                      y: M3_MOTION.standard.effects.default,
                      opacity: M3_MOTION.standard.effects.fast,
                    }
              }
            >
              <IconButton
                onClick={scrollToBottom}
                variant="secondary"
                title={t?.rooms?.chatBox?.scrollToBottom || "Scroll to bottom"}
                aria-label={
                  t?.rooms?.chatBox?.scrollToBottom || "Scroll to bottom"
                }
              >
                <ArrowDown />
              </IconButton>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex flex-1 flex-col overflow-y-auto p-4 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-neutral-300 dark:[&::-webkit-scrollbar-thumb]:bg-neutral-700 hover:[&::-webkit-scrollbar-thumb]:bg-neutral-400 dark:hover:[&::-webkit-scrollbar-thumb]:bg-neutral-600 [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb:hover]:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px] bg-white dark:bg-[#1A1A1A] min-h-0"
      >
        {messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState message={emptyText} icon={emptyIcon} />
          </div>
        ) : (
          <>
            <div className="flex-1" />
            {hiddenCount > 0 && (
              <div className="flex justify-center py-2">
                <button
                  type="button"
                  data-testid="chat-load-older"
                  onClick={handleLoadOlder}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-full text-sm font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-[#2A2A2A] hover:bg-neutral-200 dark:hover:bg-[#363636] border border-neutral-200 dark:border-[#3F3F3F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/40"
                >
                  {(t?.rooms?.chatBox?.loadOlder ||
                    "Load older ({{count}})"
                  ).replace("{{count}}", String(hiddenCount))}
                </button>
              </div>
            )}
            <div className="flex flex-col">
              {visibleMessages.map((msg, index) => {
                const globalIndex = hiddenCount + index
                const isGroupedWithPrev = isSameMinuteSenderGroup(
                  messages[globalIndex - 1],
                  msg,
                )
                return (
                  <div
                    key={msg.id || `msg-${globalIndex}`}
                    className={isGroupedWithPrev ? "mt-1" : "mt-4 first:mt-0"}
                  >
                    <MessageBubble
                      msg={msg}
                      index={globalIndex}
                      t={t}
                      isGroupedWithPrev={isGroupedWithPrev}
                      onReplyTo={onReplyTo}
                      onSendSuggestedSentence={onSendSuggestedSentence}
                      onLoadMoreSuggestions={onLoadMoreSuggestions}
                      onSelectFollowUp={onSelectFollowUp}
                      onRetryAi={onRetryAi}
                      onShareSummary={onShareSummary}
                      isRetrying={
                        Boolean(retryingInteractionId) &&
                        (retryingInteractionId === msg.interactionId ||
                          retryingInteractionId === msg.id ||
                          retryingInteractionId ===
                            (msg.promptRaw || msg.message))
                      }
                      isAnyRetrying={Boolean(retryingInteractionId)}
                      isUserTyping={isUserTyping}
                      user={currentUser}
                      canManageExternalAgent={canManageExternalAgent}
                    />
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default MessageList
