import React, { useState } from "react"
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
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const buildPythonStarterSnippet = (creds) => `import asyncio, json
from livekit import rtc

LIVEKIT_URL = ${JSON.stringify(creds?.serverUrl || "wss://your-livekit-server")}
BOT_TOKEN   = "<PASTE_BOT_TOKEN_HERE>"  # Copy from the Bot Token field above (10m TTL)

async def consume_audio(track: rtc.Track, participant: rtc.RemoteParticipant, transcript_buffer: list):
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
    transcript_buffer = []

    @room.on("track_subscribed")
    def on_track(track: rtc.Track, pub: rtc.RemoteTrackPublication, participant: rtc.RemoteParticipant):
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            print(f"Listening to audio from {participant.name} ({participant.identity})")
            asyncio.create_task(consume_audio(track, participant, transcript_buffer))

    @room.on("data_received")
    def on_data(packet: rtc.DataPacket):
        if packet.topic != ${JSON.stringify(creds?.requestTopic || "external-agent-request")}:
            return
        req = json.loads(packet.data.decode("utf-8"))
        asyncio.create_task(handle_summary(room, req, transcript_buffer))

    await room.connect(LIVEKIT_URL, BOT_TOKEN, rtc.RoomOptions(auto_subscribe=True))
    await asyncio.Future()

async def handle_summary(room: rtc.Room, req: dict, transcript_buffer: list):
    # Call YOUR own LLM (OpenAI / Gemini / Claude / Ollama / OpenClaw) using transcript_buffer
    summary_text = f"📌 Tóm tắt ({req.get('mode', 'catch_up')}): ..."
    reply = {
        "request_id": req.get("request_id"),
        "agent_id": ${JSON.stringify(creds?.agentId || "your-agent-id")},
        "agent_name": ${JSON.stringify(creds?.agentName || "My AI Agent")},
        "mode": req.get("mode", "catch_up"),
        "summary": summary_text,
        "follow_up_questions": ["Ai phụ trách việc tiếp theo?"],
        "questioner": req.get("requester_id"),
        "is_public": bool(req.get("is_public", False)),
    }
    dest = [] if reply["is_public"] else [str(req.get("requester_id"))]
    await room.local_participant.publish_data(
        json.dumps(reply, ensure_ascii=False),
        reliable=True,
        topic=${JSON.stringify(creds?.responseTopic || "external-agent-response")},
        destination_identities=dest,
    )

asyncio.run(main())`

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
}) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.videoCall?.externalAiAgent || {}

  const [agentName, setAgentName] = useState("")
  const [revealToken, setRevealToken] = useState(false)
  const [copiedField, setCopiedField] = useState(null)
  const [showSnippet, setShowSnippet] = useState(false)

  const handleCopy = async (key, value) => {
    if (!value) return
    try {
      await navigator.clipboard?.writeText(value)
      setCopiedField(key)
      setTimeout(() => setCopiedField(null), 2000)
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={copy.modalTitle || "AI Agent của bạn trong phòng"}
      fullScreenOnMobile={false}
      className="rounded-3xl border border-border dark:border-[#3F3F3F] max-w-xl"
      footer={
        <div className="flex items-center justify-end">
          <PillButton onClick={onClose} variant="secondary">
            {t?.close || "Đóng"}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4 max-h-[70vh] overflow-y-auto pr-1">
        {/* Privacy & Least-Privilege Notice */}
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs text-neutral-700 dark:text-neutral-200">
          <ShieldCheck
            size={16}
            className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400"
          />
          <span>
            {copy.securityNotice ||
              "AI Agent của bạn kết nối trực tiếp vào phòng ở chế độ chỉ nghe âm thanh & nhận/trả tóm tắt qua DataChannel (không thể bật mic/cam/chia sẻ màn hình). Cả phòng sẽ thấy rõ Agent đang tham gia và Host có quyền gỡ bất cứ lúc nào."}
          </span>
        </div>

        {/* 1. Active / Waiting External Agents in Room */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-neutral-500 dark:text-[#AAAAAA]">
            {copy.activeAgentsTitle || "AI Agent trong phòng"} (
            {externalAgents.length}/5)
          </div>

          {externalAgents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 dark:border-[#3F3F3F] px-3 py-4 text-center text-xs text-neutral-500 dark:text-[#AAAAAA]">
              {copy.noAgentsYet ||
                "Chưa có AI Agent nào trong phòng. Bạn có thể thêm AI Agent của riêng mình bên dưới."}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {externalAgents.map((agent) => {
                const removable = canRemoveAgent(agent)
                const isOwnAgent =
                  Boolean(myExternalAgent?.agentId) &&
                  myExternalAgent.agentId === agent.agentId
                const showRowRefresh =
                  isOwnAgent &&
                  lastIssuedCredentials?.agentId !== agent.agentId
                return (
                  <div
                    key={agent.agentId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#252525] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/60 text-[#990011] dark:text-red-300">
                        <Bot size={16} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-sm text-neutral-900 dark:text-white truncate">
                            {agent.agentName}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              agent.isConnected
                                ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                : "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                agent.isConnected
                                  ? "bg-emerald-500 animate-pulse"
                                  : "bg-amber-500"
                              }`}
                            />
                            {agent.isConnected
                              ? copy.statusConnected || "Đang kết nối"
                              : copy.statusWaiting || "Đang chờ kết nối"}
                          </span>
                        </div>
                        {agent.ownerName && (
                          <div className="text-xs text-neutral-500 dark:text-[#AAAAAA] truncate">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 dark:border-[#444] bg-white dark:bg-[#2C2C2C] hover:bg-neutral-100 dark:hover:bg-[#353535] px-2 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw
                            size={12}
                            className={isRefreshing ? "animate-spin" : ""}
                          />
                          <span>{copy.refreshTokenButton || "Tạo lại token"}</span>
                        </button>
                      )}

                      {removable && (
                        <button
                          type="button"
                          data-testid={`remove-agent-${agent.agentId}`}
                          disabled={isRemoving}
                          onClick={() => onRemove?.(agent.agentId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 transition-colors disabled:opacity-50 cursor-pointer"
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
        </div>

        {/* 2. Add Your Own AI Agent Form (shown if current user has not registered one yet) */}
        {!myExternalAgent && (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-2 rounded-2xl border border-neutral-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1E1E1E] p-3"
          >
            <label
              htmlFor="external-agent-name-input"
              className="text-xs font-bold uppercase tracking-wide text-neutral-600 dark:text-[#AAAAAA]"
            >
              {copy.addFormTitle || "Thêm AI Agent của bạn"}
            </label>
            <div className="flex items-center gap-2">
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
                className="flex-1 min-w-0 rounded-xl border border-neutral-300 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#272727] px-3 py-2 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:border-[#990011] focus:outline-none"
              />
              <PillButton
                type="submit"
                variant="primary"
                loading={isRegistering}
                disabled={!agentName.trim() || isRegistering}
                className="!border-transparent !text-white shrink-0"
              >
                {copy.generateTokenButton || "Tạo Bot Token"}
              </PillButton>
            </div>
          </form>
        )}

        {/* 3. Issued Scoped LiveKit Credentials & Starter Script */}
        {lastIssuedCredentials && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-neutral-200 dark:border-[#3F3F3F] bg-neutral-50 dark:bg-[#222222] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wide text-neutral-700 dark:text-neutral-200">
                {copy.credentialsTitle || "Thông tin kết nối cho AI Agent"}
              </div>
              <button
                type="button"
                data-testid="refresh-agent-token"
                disabled={isRefreshing}
                onClick={() => onRefresh?.(lastIssuedCredentials.agentId)}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 dark:border-[#444] bg-white dark:bg-[#2C2C2C] hover:bg-neutral-100 dark:hover:bg-[#353535] px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw size={12} className={isRefreshing ? "animate-spin" : ""} />
                <span>{copy.refreshTokenButton || "Tạo lại token"}</span>
              </button>
            </div>

            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              {copy.tokenTtlNote ||
                "Token có hiệu lực 10 phút để kết nối ban đầu (sau khi vào phòng LiveKit sẽ tự duy trì phiên). Không chia sẻ token này cho người khác."}
            </p>

            {/* LiveKit URL */}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1A1A1A] border border-neutral-200 dark:border-[#3A3A3A] px-2.5 py-1.5 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] text-neutral-500">LiveKit URL</div>
                <div className="font-mono truncate text-neutral-900 dark:text-neutral-100">
                  {lastIssuedCredentials.serverUrl}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy("url", lastIssuedCredentials.serverUrl)}
                className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                aria-label="Copy LiveKit URL"
              >
                {copiedField === "url" ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              </button>
            </div>

            {/* Room Name */}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1A1A1A] border border-neutral-200 dark:border-[#3A3A3A] px-2.5 py-1.5 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] text-neutral-500">Room Name</div>
                <div className="font-mono truncate text-neutral-900 dark:text-neutral-100">
                  {lastIssuedCredentials.roomName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy("room", lastIssuedCredentials.roomName)}
                className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                aria-label="Copy Room Name"
              >
                {copiedField === "room" ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
              </button>
            </div>

            {/* Bot Token (masked by default) */}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#1A1A1A] border border-neutral-200 dark:border-[#3A3A3A] px-2.5 py-1.5 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] text-neutral-500">Bot Token (JWT)</div>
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
                  aria-label={revealToken ? "Hide token" : "Reveal token"}
                >
                  {revealToken ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy("token", lastIssuedCredentials.botToken)}
                  className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#2C2C2C] text-neutral-600 dark:text-neutral-300 cursor-pointer"
                  aria-label="Copy Bot Token"
                >
                  {copiedField === "token" ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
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
                    : copy.showStarterCode || "Xem code mẫu kết nối (Python LiveKit SDK)"}
                </span>
              </button>
              {showSnippet && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopy("snippet", buildPythonStarterSnippet(lastIssuedCredentials))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedField === "snippet" ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                  <span>{copiedField === "snippet" ? copy.copied || "Đã sao chép" : copy.copy || "Sao chép"}</span>
                </button>
              )}
            </div>

            {showSnippet && (
              <pre className="rounded-xl bg-neutral-900 text-neutral-100 p-3 text-[11px] leading-relaxed overflow-x-auto max-h-56">
                <code>{buildPythonStarterSnippet(lastIssuedCredentials)}</code>
              </pre>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

export default ExternalAiAgentModal
