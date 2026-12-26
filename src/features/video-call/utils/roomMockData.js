import { Track } from "livekit-client"

export const DEFAULT_ROOM_MOCK_STATE = {
  participants: "off", // "off" | "few" | "many"
  screenShare: false,
  header: "real", // "real" | "full" | "urgent"
  aiAgents: 0, // 0 | 1 | 2
  chat: false,
  restrictions: false,
}

const makeParticipant = ({
  id,
  name,
  mic = true,
  cam = false,
  avatar = null,
  handRaised = false,
  handRaisedAt = 0,
  screenShare = false,
}) => ({
  identity: `mock-user-${id}`,
  name,
  isLocal: false,
  isMicrophoneEnabled: mic,
  isCameraEnabled: cam,
  isMockCamera: cam,
  isScreenShareEnabled: screenShare,
  metadata: JSON.stringify({
    accountId: `mock-account-${id}`,
    ...(avatar ? { avatarImageUrl: avatar } : {}),
    ...(handRaised ? { handRaised: true, handRaisedAt } : {}),
  }),
  getTrackPublication: () => null,
  trackPublications: new Map(),
  on: () => {},
  off: () => {},
})

const BASE_MOCK_PARTICIPANTS = [
  makeParticipant({
    id: 1,
    name: "Minh Anh",
    mic: true,
    cam: true,
    avatar: "https://i.pravatar.cc/150?img=1",
  }),
  makeParticipant({
    id: 2,
    name: "Huy Nguyen",
    mic: false,
    cam: false,
    avatar: "https://i.pravatar.cc/150?img=12",
  }),
  makeParticipant({
    id: 3,
    name: "Sarah Chen",
    mic: true,
    cam: false,
    avatar: null, // initials fallback
  }),
  makeParticipant({
    id: 4,
    name: "Kenji Sato",
    mic: false,
    cam: false,
    avatar: "https://i.pravatar.cc/150?img=8",
    handRaised: true,
    handRaisedAt: Date.now() - 12000,
  }),
]

const EXTRA_MOCK_PARTICIPANTS = [
  makeParticipant({
    id: 5,
    name: "Nguyễn Thị Hoàng Lan Anh (Long Name Truncation Test)",
    mic: true,
    cam: true,
    avatar: "https://i.pravatar.cc/150?img=5",
  }),
  makeParticipant({
    id: 6,
    name: "Alex Park",
    mic: true,
    cam: false,
    avatar: "https://i.pravatar.cc/150?img=15",
    screenShare: true,
  }),
  makeParticipant({
    id: 7,
    name: "Emma Lee",
    mic: false,
    cam: true,
    avatar: "https://i.pravatar.cc/150?img=20",
  }),
  makeParticipant({
    id: 8,
    name: "Duc Tran",
    mic: false,
    cam: false,
    avatar: null,
    handRaised: true,
    handRaisedAt: Date.now() - 5000,
  }),
  makeParticipant({
    id: 9,
    name: "Yuki Tanaka",
    mic: true,
    cam: false,
    avatar: "https://i.pravatar.cc/150?img=25",
  }),
  makeParticipant({
    id: 10,
    name: "David Kim",
    mic: false,
    cam: false,
    avatar: "https://i.pravatar.cc/150?img=33",
  }),
  makeParticipant({
    id: 11,
    name: "Linh Pham",
    mic: true,
    cam: true,
    avatar: "https://i.pravatar.cc/150?img=44",
  }),
  makeParticipant({
    id: 12,
    name: "Lucas Meyer",
    mic: false,
    cam: false,
    avatar: null,
  }),
]

export const getMockParticipants = (mode) => {
  if (mode === "few") return BASE_MOCK_PARTICIPANTS
  if (mode === "many") return [...BASE_MOCK_PARTICIPANTS, ...EXTRA_MOCK_PARTICIPANTS]
  return []
}

export const MOCK_SCREEN_SHARE_TRACKS = [
  {
    source: Track.Source.ScreenShare,
    participant: {
      identity: "mock-presenter-1",
      name: "Minh Anh",
      isLocal: false,
      metadata: JSON.stringify({
        accountId: "mock-account-1",
        avatarImageUrl: "https://i.pravatar.cc/150?img=1",
      }),
    },
    publication: {
      trackSid: "mock-screen-track-1",
      isMuted: false,
    },
    isMockScreen: true,
  },
]

export const MOCK_EXTERNAL_AI_AGENTS = [
  {
    agentIdentity: "agent-notetaker-1",
    agentName: "Notetaker AI",
    participantIdentity: "agent-notetaker-1",
  },
  {
    agentIdentity: "agent-translator-2",
    agentName: "Translator Bot",
    participantIdentity: "agent-translator-2",
  },
]

export const getMockExternalAgents = (count) => {
  if (count === 1) return MOCK_EXTERNAL_AI_AGENTS.slice(0, 1)
  if (count >= 2) return MOCK_EXTERNAL_AI_AGENTS
  return []
}

export const MOCK_CHAT_MESSAGES = [
  {
    id: "mock-msg-sys-1",
    timestamp: Date.now() - 180000,
    isSystem: true,
    from: { name: "System", isSystem: true },
    message: "Minh Anh đã tham gia phòng học.",
  },
  {
    id: "mock-msg-1",
    timestamp: Date.now() - 150000,
    from: { identity: "mock-user-1", name: "Minh Anh" },
    message: "Hi everyone! Ready to practice speaking about travel today?",
  },
  {
    id: "mock-msg-2",
    timestamp: Date.now() - 120000,
    from: { identity: "mock-user-3", name: "Sarah Chen" },
    message: "👋😊",
  },
  {
    id: "mock-msg-3",
    timestamp: Date.now() - 90000,
    from: { identity: "mock-user-2", name: "Huy Nguyen" },
    replyTo: {
      id: "mock-msg-1",
      senderName: "Minh Anh",
      message: "Hi everyone! Ready to practice speaking about travel today?",
    },
    message:
      "Yes! I just came back from Da Nang last weekend and would love to share some recommendations about local food and hidden beaches.",
  },
  {
    id: "mock-msg-4",
    timestamp: Date.now() - 45000,
    from: { identity: "agent-notetaker-1", name: "Notetaker AI" },
    agentName: "Notetaker AI",
    isSummary: true,
    sharedBy: "Minh Anh",
    message:
      "Key topic so far: travel experiences in Da Nang (local food, beaches). Next prompt: favorite weekend trip.",
  },
]

export const MOCK_RESTRICTIONS_BY_ACCOUNT = {
  "mock-account-2": { isChatRestricted: true, isVoiceRestricted: false },
  "mock-account-4": { isChatRestricted: false, isVoiceRestricted: true },
}

export const getMockRoomOverrides = (baseRoom, headerMode) => {
  if (headerMode === "full") {
    return {
      room: {
        ...baseRoom,
        name: "Evening English Conversation Club — Travel & Culture Deep Dive",
        requiredLevel: "hsk3",
        topics: ["travel", "food"],
        duration: 45,
        createDate: new Date(Date.now() - 19 * 60 * 1000).toISOString(),
      },
      closingRemainingSeconds: 25 * 60 + 18,
    }
  }
  if (headerMode === "urgent") {
    return {
      room: {
        ...baseRoom,
        name: baseRoom?.name || "Speaking Room",
        requiredLevel: "advanced",
        duration: 45,
        createDate: new Date(Date.now() - 44 * 60 * 1000).toISOString(),
      },
      closingRemainingSeconds: 45,
    }
  }
  return null
}

export const hasActiveRoomMock = (state) =>
  state.participants !== DEFAULT_ROOM_MOCK_STATE.participants ||
  state.screenShare !== DEFAULT_ROOM_MOCK_STATE.screenShare ||
  state.header !== DEFAULT_ROOM_MOCK_STATE.header ||
  state.aiAgents !== DEFAULT_ROOM_MOCK_STATE.aiAgents ||
  state.chat !== DEFAULT_ROOM_MOCK_STATE.chat ||
  state.restrictions !== DEFAULT_ROOM_MOCK_STATE.restrictions
