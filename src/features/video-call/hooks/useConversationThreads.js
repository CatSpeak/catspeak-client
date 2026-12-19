import { useCallback } from "react"

/**
 * Manages multi-turn conversation threads for AI interactions.
 *
 * Each thread is an array of { role: "user" | "assistant", content } entries
 * keyed by interactionId. When users reply to an AI response, the parent
 * thread is copied and extended so the backend receives full context.
 *
 * The store is module-scoped (one per browser tab) on purpose: `useAiMessages`
 * owns the transcript while `useAiSend` appends the assistant turn as soon as
 * the HTTP 200 arrives, and both hook instances must observe the same threads.
 * Interaction ids are time-based and unique per prompt, so buckets never
 * collide across rooms or sessions.
 */
const threadsByInteractionId = {}

export const useConversationThreads = () => {
  /**
   * Start a brand-new conversation thread for a fresh prompt.
   * @param {string} interactionId - The optimistic interaction ID
   * @param {string} prompt - The user's message text
   * @param {Array} initialContext - Optional existing messages to prepend
   */
  const startNewThread = useCallback((interactionId, prompt, initialContext = []) => {
    threadsByInteractionId[interactionId] = [
      ...initialContext,
      { role: "user", content: prompt },
    ]
  }, [])

  /**
   * Continue an existing conversation thread (reply to an AI response).
   * Copies the parent thread and appends the new user prompt.
   * @param {string} replyToInteractionId - The interaction being replied to
   * @param {string} newInteractionId - The new optimistic interaction ID
   * @param {string} prompt - The user's new message text
   */
  const continueThread = useCallback((replyToInteractionId, newInteractionId, prompt) => {
    const parentThread = threadsByInteractionId[replyToInteractionId] || []
    threadsByInteractionId[newInteractionId] = [
      ...parentThread,
      { role: "user", content: prompt },
    ]
  }, [])

  /**
   * Append an assistant response to an existing thread.
   * Called automatically when an AI response arrives (HTTP 200 or data packet).
   * @param {string} interactionId
   * @param {string} content - The AI response text
   */
  const appendAssistantTurn = useCallback((interactionId, content) => {
    const thread = threadsByInteractionId[interactionId]
    if (!thread) return
    const lastTurn = thread[thread.length - 1]
    // Idempotent: the HTTP 200 path and the LiveKit packet can both report the
    // same answer for one interaction.
    if (lastTurn?.role === "assistant" && lastTurn.content === content) return
    thread.push({
      role: "assistant",
      content,
    })
  }, [])

  /**
   * Get the conversation history for a given interaction.
   * Returns the array that should be sent to the backend as `conversations`.
   * @param {string} interactionId
   * @returns {Array<{ role: string, content: string }>}
   */
  const getConversationThread = useCallback((interactionId) => {
    return threadsByInteractionId[interactionId] || []
  }, [])

  return {
    startNewThread,
    continueThread,
    appendAssistantTurn,
    getConversationThread,
  }
}
