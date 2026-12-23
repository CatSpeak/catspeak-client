import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  Bot,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
  Code2,
  ShieldCheck,
  Info,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const buildPythonStarterSnippet = (creds) => {
  const ownerIdentity =
    creds?.ownerAccountId != null ? String(creds.ownerAccountId) : ""
  const configuredAuthorized = Array.isArray(creds?.authorizedIdentities)
    ? creds.authorizedIdentities
    : []
  const authorizedIdentities = Array.from(
    new Set(
      [...configuredAuthorized, creds?.ownerAccountId, creds?.hostAccountId]
        .filter((value) => value != null && String(value).trim() !== "")
        .map((value) => String(value).trim()),
    ),
  )

  return `import asyncio, json
from collections import deque
from livekit import rtc

LIVEKIT_URL = ${JSON.stringify(creds?.serverUrl || "wss://your-livekit-server")}
BOT_TOKEN   = "<PASTE_BOT_TOKEN_HERE>"  # Copy from the Bot Token field above (3m TTL)
AUTHORIZED_IDENTITIES = ${JSON.stringify(authorizedIdentities)}
MAX_TRANSCRIPT_ITEMS = 200

authorized_identities = {str(i).strip() for i in AUTHORIZED_IDENTITIES if str(i).strip()}
owner_identity = ${JSON.stringify(ownerIdentity)}
if not authorized_identities and owner_identity:
    # Default to the room owner / host identity when no explicit allow-list is configured.
    authorized_identities = {owner_identity}

async def consume_audio(track: rtc.Track, participant: rtc.RemoteParticipant, transcript_buffer: deque):
    audio_stream = rtc.AudioStream(track, sample_rate=16000, num_channels=1)
    try:
        async for event in audio_stream:
            pcm_bytes = event.frame.data.tobytes()
            # Feed pcm_bytes (16kHz mono int16 PCM) into your own STT (Whisper/Deepgram/etc.)
            # and append {"speaker": participant.name, "text": "..."} to transcript_buffer
            _ = pcm_bytes
    finally:
        await audio_stream.aclose()

async def main():
    room = rtc.Room()
    transcript_buffer = deque(maxlen=MAX_TRANSCRIPT_ITEMS)

    @room.on("track_subscribed")
    def on_track(track: rtc.Track, pub: rtc.RemoteTrackPublication, participant: rtc.RemoteParticipant):
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            print(f"Listening to audio from {participant.name} ({participant.identity})")
            asyncio.create_task(consume_audio(track, participant, transcript_buffer))

    @room.on("data_received")
    def on_data(packet: rtc.DataPacket):
        if packet.topic != ${JSON.stringify(creds?.requestTopic || "external-agent-request")}:
            return
        if packet.participant is None:
            return
        sender_id = str(getattr(packet.participant, "identity", "") or "").strip()
        # Only process requests from authorized room/owner identities.
        if not sender_id or sender_id not in authorized_identities:
            return
        try:
            req = json.loads(packet.data.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return
        if not isinstance(req, dict):
            return
        asyncio.create_task(handle_summary(room, req, transcript_buffer))

    await room.connect(LIVEKIT_URL, BOT_TOKEN, rtc.RoomOptions(auto_subscribe=True))
    await asyncio.Future()

async def handle_summary(room: rtc.Room, req: dict, transcript_buffer: deque):
    # Call YOUR own LLM (OpenAI / Gemini / Claude / Ollama / OpenClaw) using transcript_buffer
    is_public = bool(req.get("is_public", False))
    requester_id = str(req.get("requester_id") or "").strip()
    if not is_public and not requester_id:
        # Never reply to a private request without a valid requester identity.
        return
    summary_text = f"Tóm tắt ({req.get('mode', 'catch_up')}): ..."
    reply = {
        "request_id": req.get("request_id"),
        "agent_id": ${JSON.stringify(creds?.agentId || "your-agent-id")},
        "agent_name": ${JSON.stringify(creds?.agentName || "My AI Agent")},
        "mode": req.get("mode", "catch_up"),
        "summary": summary_text,
        "follow_up_questions": ["Ai phụ trách việc tiếp theo?"],
        "questioner": requester_id or None,
        "is_public": is_public,
    }
    dest = [] if is_public else [requester_id]
    await room.local_participant.publish_data(
        json.dumps(reply, ensure_ascii=False),
        reliable=True,
        topic=${JSON.stringify(creds?.responseTopic || "external-agent-response")},
        destination_identities=dest,
    )

asyncio.run(main())`
}

const formatCountdown = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds))
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`
}

const ExternalAiAgentModal = ({
  open,
  onClose,
  externalAgents = [],
  canRemoveAgent = () => false,
  myExternalAgent = null,
  lastIssuedCredentials = null,
  onRegister,
  onRefresh,
  onRemove,
  isRegistering = false,
  isRefreshing = false,
  isRemoving = false,
  isExternalAgentSupported = false,
  canManageExternalAgent = false,
  isHost = false,
  currentUserId = null,
  sessionId = null,
  modalError = "",
}) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.videoCall?.externalAiAgent || {}

  const [agentName, setAgentName] = useState("")
  const [revealToken, setRevealToken] = useState(false)
  const [copiedField, setCopiedField] = useState(null)
  const [showSnippet, setShowSnippet] = useState(false)
  const [pendingRemoveAgent, setPendingRemoveAgent] = useState(null)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const copyTimerRef = useRef(null)

  // Clear any pending copy-feedback timer on unmount / close / session change.
  useEffect(() => {
    return () => {
      if (copyTimerRef.current != null) {
        clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [open, sessionId])

  // Reset transient state when the modal closes or the session changes.
  const [prevContextKey, setPrevContextKey] = useState(null)
  const contextKey = open ? String(sessionId ?? "none") : null
  if (contextKey !== prevContextKey) {
    setPrevContextKey(contextKey)
    setCopiedField(null)
    setRevealToken(false)
    setShowSnippet(false)
    setPendingRemoveAgent(null)
  }

  const rawTokenExpiresAt =
    lastIssuedCredentials?.tokenExpiresAt ?? myExternalAgent?.tokenExpiresAt ?? null

  const tokenExpiresAtMs = useMemo(() => {
    if (rawTokenExpiresAt == null || rawTokenExpiresAt === "") return null
    const numeric = Number(rawTokenExpiresAt)
    if (!Number.isFinite(numeric) || numeric <= 0) return null
    return numeric < 1e12 ? numeric * 1000 : numeric
  }, [rawTokenExpiresAt])

  useEffect(() => {
    if (!open || tokenExpiresAtMs == null) return undefined
    const timeoutId = setTimeout(() => setNowTick(Date.now()), 0)
    const intervalId = setInterval(() => setNowTick(Date.now()), 1000)
    return () => {
      clearTimeout(timeoutId)
      clearInterval(intervalId)
    }
  }, [open, tokenExpiresAtMs])

  const remainingSeconds =
    tokenExpiresAtMs == null
      ? null
      : Math.max(0, Math.ceil((tokenExpiresAtMs - nowTick) / 1000))

  const tokenCountdownText =
    remainingSeconds == null
      ? null
      : remainingSeconds > 0
        ? (copy.tokenExpiresIn || "Token expires in {{time}}").replace(
            "{{time}}",
            formatCountdown(remainingSeconds),
          )
        : copy.tokenExpired || "Join token expired — refresh to reconnect"

  const isOwnerOfAgent = (agent) => {
    if (!agent) return false
    if (
      agent.ownerAccountId != null &&
      currentUserId != null &&
      String(agent.ownerAccountId) === String(currentUserId)
    ) {
      return true
    }
    if (myExternalAgent) {
      return (
        (myExternalAgent.agentId &&
          agent.agentId &&
          String(myExternalAgent.agentId) === String(agent.agentId)) ||
        (myExternalAgent.agentIdentity &&
          agent.agentIdentity &&
          String(myExternalAgent.agentIdentity) === String(agent.agentIdentity))
      )
    }
    return false
  }

  const credentialsOwnedByViewer = (() => {
    if (!lastIssuedCredentials) return false
    if (lastIssuedCredentials.ownerAccountId != null && currentUserId != null) {
      return String(lastIssuedCredentials.ownerAccountId) === String(currentUserId)
    }
    if (myExternalAgent) {
      return (
        (myExternalAgent.agentId &&
          String(myExternalAgent.agentId) === String(lastIssuedCredentials.agentId)) ||
        (myExternalAgent.agentIdentity &&
          String(myExternalAgent.agentIdentity) ===
            String(lastIssuedCredentials.agentIdentity))
      )
    }
    // Credentials issued to this viewer without an explicit owner id in the payload.
    return lastIssuedCredentials.ownerAccountId == null && canManageExternalAgent
  })()

  const showCredentials = canManageExternalAgent && credentialsOwnedByViewer

  const snippetCreds = useMemo(() => {
    if (!lastIssuedCredentials) return null
    const ownerFallback = currentUserId ?? lastIssuedCredentials.hostAccountId ?? null
    const ownerAccountId =
      lastIssuedCredentials.ownerAccountId ??
      lastIssuedCredentials.hostAccountId ??
      ownerFallback ??
      (isHost ? lastIssuedCredentials.creatorId ?? null : null)
    return { ...lastIssuedCredentials, ownerAccountId }
  }, [lastIssuedCredentials, currentUserId, isHost])

  const handleCopy = async (key, value) => {
    if (!value) return
    try {
      await navigator.clipboard?.writeText(value)
      if (copyTimerRef.current != null) clearTimeout(copyTimerRef.current)
      setCopiedField(key)
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null
        setCopiedField(null)
      }, 2000)
    } catch {
      /* ignore clipboard error */
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!agentName.trim() || isRegistering) return
    const res = await onRegister?.(agentName.trim())
    if (res) {
      setAgentName("")
      setRevealToken(false)
    }
  }

  const handleConfirmRemove = async () => {
    if (!pendingRemoveAgent) return
    const result = await onRemove?.(pendingRemoveAgent.agentId)
    if (result !== false) setPendingRemoveAgent(null)
  }

  const handleClose = () => {
    if (isRemoving) return
    setPendingRemoveAgent(null)
    onClose?.()
  }

  const pendingRemoveIsOtherOwner =
    pendingRemoveAgent?.ownerAccountId != null &&
    String(pendingRemoveAgent.ownerAccountId) !== String(currentUserId)

  const removeConfirmMessage = pendingRemoveAgent
    ? pendingRemoveIsOtherOwner
      ? (
          copy.confirmRemoveOtherOwnerMessage ||
          "This agent was added by {{owner}}. Removing it will immediately disconnect it and revoke its token."
        ).replace(
          "{{owner}}",
          pendingRemoveAgent.ownerName || copy.memberFallback || "A participant",
        )
      : (
          copy.confirmRemoveMessage ||
          'This will disconnect "{{name}}" and revoke its join token. It will not be able to reconnect.'
        ).replace("{{name}}", pendingRemoveAgent.agentName || "")
    : ""

  const roomCountText = (copy.roomCountBadge || "{{count}}/1").replace(
    "{{count}}",
    String(externalAgents.length),
  )
  const countdownClassName = `text-[11px] font-semibold ${
    remainingSeconds > 0
      ? "text-neutral-600 dark:text-neutral-400"
      : "text-red-600 dark:text-red-400"
  }`

  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        title={copy.modalTitle || "AI Agent của bạn trong phòng"}
        fullScreenOnMobile={true}
        className="rounded-3xl border border-border dark:border-[#3F3F3F] max-w-xl"
        footer={
          <div className="flex items-center justify-end">
            <PillButton onClick={handleClose} variant="secondary">
              {t?.close || "Đóng"}
            </PillButton>
          </div>
        }
      >
        <div
          className="flex flex-col gap-4 min-w-0"
          data-external-agent-supported={isExternalAgentSupported ? "true" : "false"}
        >
          {/* Privacy & Least-Privilege Notice (receive-only) */}
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs text-neutral-700 dark:text-neutral-200">
            <ShieldCheck size={16} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {copy.securityNotice ||
                "AI Agent của bạn kết nối trực tiếp vào phòng ở chế độ chỉ nhận dữ liệu (receive-only): nghe âm thanh, xem video camera và chia sẻ màn hình — không thể phát mic, camera hoặc chia sẻ màn hình. Cả phòng sẽ thấy rõ Agent đang tham gia và Host có quyền gỡ bất cứ lúc nào."}
            </span>
          </div>

          {/* Read-only notice for viewers without management permission */}
          {!canManageExternalAgent && (
            <div
              role="status"
              data-testid="external-agent-readonly-notice"
              className="flex items-start gap-2 rounded-xl border border-sky-200/80 dark:border-sky-900/50 bg-sky-50/80 dark:bg-sky-950/30 px-3 py-2.5 text-xs text-neutral-700 dark:text-neutral-200"
            >
              <Info size={16} className="shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
              <div className="min-w-0 flex flex-col gap-1">
                <span>
                  {copy.readOnlyNotice ||
                    "Bạn đang xem cài đặt AI Agent bên ngoài ở chế độ chỉ đọc. Hãy nhờ host hoặc co-host có quyền tóm tắt AI để quản lý agent."}
                </span>
                {externalAgents.length > 0 && (
                  <ul className="flex flex-col gap-0.5">
                    {externalAgents.map((agent) => (
                      <li key={agent.agentId} className="truncate">
                        <span className="font-semibold">{agent.agentName}</span>
                        {agent.ownerName
                          ? ` — ${(copy.addedByLabel || "Thêm bởi {{owner}}").replace(
                              "{{owner}}",
                              agent.ownerName,
                            )}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {modalError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {modalError}
            </div>
          )}

          {/* 1. Active / Waiting External Agents in Room */}
          <div className="flex flex-col gap-2">
            <div className="text-xs font-bold uppercase tracking-wide text-neutral-500 dark:text-[#AAAAAA]">
              {copy.activeAgentsTitle || "AI Agent trong phòng"} ({roomCountText})
            </div>

            {externalAgents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 dark:border-[#3F3F3F] px-3 py-4 text-center text-xs text-neutral-500 dark:text-[#AAAAAA]">
                {copy.noAgentsYet ||
                  "Chưa có AI Agent nào trong phòng. Bạn có thể thêm AI Agent của riêng mình bên dưới."}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {externalAgents.map((agent) => {
                  const removable = canManageExternalAgent && Boolean(canRemoveAgent?.(agent))
                  const isOwnAgent = isOwnerOfAgent(agent)
                  const showRowRefresh =
                    canManageExternalAgent &&
                    isOwnAgent &&
                    lastIssuedCredentials?.agentId !== agent.agentId
                  return (
                    <div
                      key={agent.agentId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#252525] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/60 text-[#990011] dark:text-red-300">
                          <Bot size={16} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-sm text-neutral-900 dark:text-white min-w-0 truncate">
                              {agent.agentName}
                            </span>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                agent.isConnected
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                  : "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                  agent.isConnected
                                    ? "bg-emerald-500 animate-pulse motion-reduce:animate-none"
                                    : "bg-amber-500"
                                }`}
                              />
                              {agent.isConnected
                                ? copy.statusConnected || "Đang kết nối"
                                : copy.statusWaiting || "Đang chờ kết nối"}
                            </span>
                          </div>
                          {agent.ownerName && (
                            <div className="text-xs text-neutral-600 dark:text-neutral-400 truncate">
                              {(copy.addedByLabel || "Thêm bởi {{owner}}").replace(
                                "{{owner}}",
                                agent.ownerName,
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {showRowRefresh && (
                          <button
                            type="button"
                            data-testid={`refresh-agent-row-${agent.agentId}`}
                            disabled={isRefreshing}
                            onClick={() => onRefresh?.(agent.agentId)}
                            className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] rounded-lg border border-neutral-300 dark:border-[#444] bg-white dark:bg-[#2C2C2C] hover:bg-neutral-100 dark:hover:bg-[#353535] px-2 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <RefreshCw
                              size={12}
                              className={
                                isRefreshing
                                  ? "animate-spin motion-reduce:animate-none"
                                  : ""
                              }
                            />
                            <span>{copy.refreshTokenButton || "Tạo lại token"}</span>
                          </button>
                        )}

                        {removable && (
                          <button
                            type="button"
                            data-testid={`remove-agent-${agent.agentId}`}
                            disabled={isRemoving}
                            onClick={() => setPendingRemoveAgent(agent)}
                            aria-label={(copy.ariaRemoveAgent || "Gỡ {{name}}").replace(
                              "{{name}}",
                              agent.agentName || "",
                            )}
                            className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 size={13} />
                            <span>{copy.removeButton || "Gỡ"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {tokenCountdownText && canManageExternalAgent && !showCredentials && (
              <div data-testid="token-expiry-countdown" className={countdownClassName}>
                {tokenCountdownText}
              </div>
            )}
          </div>

          {/* 2. Add Your Own AI Agent Form (owner/admin only, single-agent cap) */}
          {canManageExternalAgent && externalAgents.length < 1 && (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-2 rounded-2xl border border-neutral-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] p-3"
            >
              <label
                htmlFor="external-agent-name-input"
                className="text-xs font-bold uppercase tracking-wide text-neutral-600 dark:text-neutral-400"
              >
                {copy.addFormTitle || "Thêm AI Agent của bạn"}
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  id="external-agent-name-input"
                  type="text"
                  maxLength={64}
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder={
                    copy.agentNamePlaceholder ||
                    "VD: OpenClaw Notetaker, My Gemini Bot..."
                  }
                  disabled={isRegistering}
                  className="flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] rounded-xl border border-neutral-300 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#272727] px-3 py-2 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:border-[#990011] focus:outline-none"
                />
                <PillButton
                  type="submit"
                  variant="primary"
                  loading={isRegistering}
                  disabled={!agentName.trim() || isRegistering}
                  className="!border-transparent !text-white shrink-0 min-h-[44px] sm:min-h-[40px] w-full sm:w-auto justify-center"
                >
                  {copy.generateTokenButton || "Tạo Bot Token"}
                </PillButton>
              </div>
            </form>
          )}

          {/* 3. Issued Scoped LiveKit Credentials & Starter Script (owner only) */}
          {showCredentials && (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#222222] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-neutral-700 dark:text-neutral-200">
                  {copy.credentialsTitle || "Thông tin kết nối cho AI Agent"}
                </div>
                <button
                  type="button"
                  data-testid="refresh-agent-token"
                  disabled={isRefreshing}
                  onClick={() => onRefresh?.(lastIssuedCredentials.agentId)}
                  className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-neutral-300 dark:border-[#444] bg-white dark:bg-[#2C2C2C] hover:bg-neutral-100 dark:hover:bg-[#353535] px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    size={12}
                    className={
                      isRefreshing ? "animate-spin motion-reduce:animate-none" : ""
                    }
                  />
                  <span>{copy.refreshTokenButton || "Tạo lại token"}</span>
                </button>
              </div>

              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {copy.tokenTtlNote ||
                  "Token có hiệu lực 3 phút để kết nối ban đầu (sau khi vào phòng LiveKit sẽ tự duy trì phiên). Không chia sẻ token này cho người khác."}
              </p>

              {tokenCountdownText && (
                <div data-testid="token-expiry-countdown" className={countdownClassName}>
                  {tokenCountdownText}
                </div>
              )}

              {/* LiveKit URL */}
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1A1A1A] border border-neutral-200 dark:border-[#3A3A3A] px-2.5 py-1.5 text-xs">
                <div className="min-w-0">
                  <div className="text-[10px] text-neutral-600 dark:text-neutral-400">LiveKit URL</div>
                  <div className="font-mono truncate text-neutral-900 dark:text-neutral-100">
                    {lastIssuedCredentials.serverUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy("url", lastIssuedCredentials.serverUrl)}
                  className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                  aria-label={copy.ariaCopyServerUrl || "Copy LiveKit server URL"}
                >
                  {copiedField === "url" ? (
                    <Check size={14} className="text-emerald-500" />
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              </div>

              {/* Room Name */}
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1A1A1A] border border-neutral-200 dark:border-[#3A3A3A] px-2.5 py-1.5 text-xs">
                <div className="min-w-0">
                  <div className="text-[10px] text-neutral-600 dark:text-neutral-400">Room Name</div>
                  <div className="font-mono truncate text-neutral-900 dark:text-neutral-100">
                    {lastIssuedCredentials.roomName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy("room", lastIssuedCredentials.roomName)}
                  className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                  aria-label={copy.ariaCopyRoomName || "Copy room name"}
                >
                  {copiedField === "room" ? (
                    <Check size={14} className="text-emerald-500" />
                  ) : (
                    <Copy size={14} />
                  )}
                </button>
              </div>

              {/* Bot Token (masked by default) */}
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1A1A1A] border border-neutral-200 dark:border-[#3A3A3A] px-2.5 py-1.5 text-xs">
                <div className="min-w-0">
                  <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                    Bot Token (JWT)
                  </div>
                  <div className="font-mono truncate text-neutral-900 dark:text-neutral-100">
                    {revealToken
                      ? lastIssuedCredentials.botToken
                      : "••••••••••••••••••••••••••••••••"}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRevealToken((v) => !v)}
                    className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                    aria-label={
                      revealToken
                        ? copy.ariaHideToken || "Hide bot token"
                        : copy.ariaShowToken || "Show bot token"
                    }
                  >
                    {revealToken ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy("token", lastIssuedCredentials.botToken)}
                    className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                    aria-label={copy.ariaCopyBotToken || "Copy bot token"}
                  >
                    {copiedField === "token" ? (
                      <Check size={14} className="text-emerald-500" />
                    ) : (
                      <Copy size={14} />
                    )}
                  </button>
                </div>
              </div>

              {/* DataChannel Protocol & Quick-Start Python Template */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowSnippet((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#990011] dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Code2 size={14} />
                  <span>
                    {showSnippet
                      ? copy.hideStarterCode || "Ẩn code mẫu kết nối (Python)"
                      : copy.showStarterCode ||
                        "Xem code mẫu kết nối (Python LiveKit SDK)"}
                  </span>
                </button>
                {showSnippet && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("snippet", buildPythonStarterSnippet(snippetCreds))
                    }
                    aria-label={copy.ariaCopySnippet || "Copy Python starter code"}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    {copiedField === "snippet" ? (
                      <Check size={13} className="text-emerald-500" />
                    ) : (
                      <Copy size={13} />
                    )}
                    <span>
                      {copiedField === "snippet"
                        ? copy.copied || "Đã sao chép"
                        : copy.copy || "Sao chép"}
                    </span>
                  </button>
                )}
              </div>

              {showSnippet && (
                <pre className="rounded-xl bg-neutral-900 text-neutral-100 p-3 text-[11px] leading-relaxed overflow-x-auto max-h-56">
                  <code>{buildPythonStarterSnippet(snippetCreds)}</code>
                </pre>
              )}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        open={Boolean(pendingRemoveAgent)}
        onClose={() => {
          if (!isRemoving) setPendingRemoveAgent(null)
        }}
        onConfirm={handleConfirmRemove}
        title={copy.confirmRemoveTitle || "Gỡ AI Agent bên ngoài?"}
        message={removeConfirmMessage}
        cancelText={copy.cancelAction || t?.cancel || "Hủy"}
        confirmText={copy.confirmRemoveAction || "Gỡ agent"}
        confirmVariant="destructive"
        isPending={isRemoving}
      />
    </>
  )
}

export default ExternalAiAgentModal
