/**
 * Helper to compute a concise, user-friendly preview string for a message.
 * Handles text, voice recordings, photos, videos, files, and recalled messages.
 *
 * @param {object} msg - The message object (or reply target)
 * @param {object} t   - The translation object from useLanguage()
 * @returns {string} User-facing preview text
 */
export const getMessagePreview = (msg, t) => {
  if (!msg) return ""

  const isRecalled =
    msg.isRecalled ||
    msg.messageType === "Recalled" ||
    msg.messageType === 5 ||
    msg.content === "[Message Recalled]" ||
    msg.messageContent === "Tin nhắn đã bị thu hồi"

  if (isRecalled) {
    return t?.chat?.recalledMessage || "Tin nhắn đã bị thu hồi"
  }

  const msgType = String(msg.messageType || "").toLowerCase()
  const rawText = msg.content || msg.messageContent

  if (msgType === "contact" || msgType === "8") {
    let contactName = ""
    if (typeof rawText === "string" && rawText.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(rawText)
        contactName = parsed?.nickname || parsed?.username || parsed?.name || ""
      } catch {
        contactName = ""
      }
    }
    const label = t?.chat?.contactCardLabel || "Danh thiếp liên hệ"
    return contactName ? `${label}: ${contactName}` : label
  }

  if (msgType === "poll" || msgType === "9") {
    let question = ""
    if (typeof rawText === "string" && rawText.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(rawText)
        question = parsed?.question || ""
      } catch {
        question = ""
      }
    }
    const label = t?.chat?.poll?.badge || "Bình chọn"
    return question ? `${label}: ${question}` : label
  }

  if (
    msgType === "reminderdue" ||
    msgType === "reminder_due" ||
    msgType === "11"
  ) {
    let title = ""
    if (typeof rawText === "string" && rawText.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(rawText)
        title = parsed?.title || ""
      } catch {
        title = ""
      }
    }
    const label = t?.chat?.reminder?.dueAlertPrefix || "Đã đến giờ nhắc hẹn"
    return title ? `${label}: ${title}` : label
  }

  if (msgType === "reminder" || msgType === "10") {
    let title = ""
    if (typeof rawText === "string" && rawText.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(rawText)
        title = parsed?.title || ""
      } catch {
        title = ""
      }
    }
    const label = t?.chat?.reminder?.badge || "Nhắc hẹn"
    return title ? `${label}: ${title}` : label
  }

  if (rawText && typeof rawText === "string" && rawText.trim().length > 0) {
    return rawText.trim()
  }

  const mediaUrl = msg.mediaUrl || msg.fileUrl || msg.attachmentUrl || ""

  const isAudio =
    ["audio", "voice", "4"].includes(msgType) ||
    msg.audioDuration != null ||
    Boolean(mediaUrl.match(/\.(weba|mp3|wav|m4a|aac|oga|opus)(\?.*)?$/i)) ||
    (Boolean(mediaUrl.match(/\.webm(\?.*)?$/i)) && (msgType === "audio" || !mediaUrl.match(/video/i)))

  if (isAudio) {
    return `🎤 ${t?.chat?.voiceMessage || "Voice message"}`
  }

  const isImage =
    ["image", "picture", "photo", "1"].includes(msgType) ||
    Boolean(mediaUrl.match(/\.(jpeg|jpg|gif|png|webp)(\?.*)?$/i))

  if (isImage) {
    return `📷 ${t?.chat?.photo || t?.chat?.image || "Photo"}`
  }

  const isVideo =
    ["video", "2"].includes(msgType) ||
    Boolean(mediaUrl.match(/\.(mp4|webm|ogg|mov|avi|mkv)(\?.*)?$/i))

  if (isVideo) {
    return `🎥 ${t?.chat?.video || "Video"}`
  }

  const isFile =
    ["file", "document", "3"].includes(msgType) ||
    Boolean(msg.fileName) ||
    Boolean(mediaUrl)

  if (isFile) {
    return `📄 ${msg.fileName || t?.chat?.attachment || "Attachment"}`
  }

  return msg.parentMessageContent || t?.chat?.message || "Message"
}
