import { useMemo } from "react"
import { useGetSpeakingStatsQuery } from "@/store/api/roomsApi"
import { isNonHumanParticipant } from "@/features/video-call/utils/participantIdentity"

/**
 * Formats speaking duration dynamically:
 *   - > 0 hours: "1h 5m 23s"
 *   - > 0 minutes: "2m 15s"
 *   - seconds only: "45s" (or "0s")
 *
 * @param {number} totalSeconds
 * @returns {string}
 */
export const formatSpeakingDuration = (totalSeconds = 0) => {
  const sec = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60

  if (h > 0) {
    return `${h}h ${m}m ${s}s`
  }
  if (m > 0) {
    return `${m}m ${s}s`
  }
  return `${s}s`
}

/**
 * Custom React hook that polls structured, pre-calculated speaking statistics via API every 60 seconds.
 *
 * @param {import("livekit-client").Room|null} lkRoom
 * @param {number|string|null} sessionId
 * @param {object} options
 */
/**
 * F15: the API returns 404 when a room has no live or persisted statistics.
 * That is a normal empty state, not a UI error/toast.
 */
export const isSpeakingStatsNotFound = (error) =>
  error?.status === 404 ||
  error?.originalStatus === 404 ||
  error?.data?.errorCode === "ROOM_NOT_FOUND" ||
  error?.data?.detail?.errorCode === "ROOM_NOT_FOUND"

export const useSpeakingStats = (lkRoom, sessionId, options = {}) => {
  const { enabled = true, pollingInterval = 60000, roomId = null } = options
  const roomName = lkRoom?.name || (sessionId ? String(sessionId) : null)
  const parsedRoomId = Number(roomId)
  const numericRoomId =
    Number.isInteger(parsedRoomId) && parsedRoomId > 0 ? parsedRoomId : null
  const queryArg = roomName ? { roomName, roomId: numericRoomId } : null

  // 1. Poll structured stats from backend API every 60 seconds only when enabled
  const {
    data: statsData,
    fulfilledTimeStamp,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetSpeakingStatsQuery(queryArg, {
    skip: !roomName || !enabled,
    pollingInterval: enabled ? pollingInterval : 0,
    refetchOnMountOrArgChange: true,
  })

  // F15: a missing room is a normal empty state; never show stale stats.
  const isNotFound = isError && isSpeakingStatsNotFound(error)
  const visibleStats = isNotFound ? null : statsData

  // 2. Extract server-calculated STB properties from structured response
  const parsedStats = useMemo(() => {
    if (!visibleStats) {
      return {
        statsMap: {},
        participantsList: [],
        roomTotalDuration: 0,
        roomTotalStudentDuration: 0,
        totalRoomWords: 0,
        teacherDurationSeconds: 0,
        teacherWords: 0,
        teacherSpeakingPercent: 0,
        studentSpeakingPercent: 0,
        teacherStatus: "ideal",
        studentCount: 0,
        expectedSharePercent: 25,
        hasAnySpeechData: false,
        lowSpeakingCount: 0,
        hasWarning: false,
      }
    }

    const overview = visibleStats.overview || {}
    const teacherTalk = visibleStats.teacherTalkRatio || visibleStats.teacher_talk_ratio || {}
    const fairShare = visibleStats.fairShare || visibleStats.fair_share || {}

    const roomDuration = Number(
      overview.totalDurationSeconds ??
        overview.total_duration_seconds ??
        visibleStats.totalRoomDurationSeconds ??
        visibleStats.total_duration_seconds ??
        0,
    )
    const studentDuration = Number(
      overview.totalStudentDurationSeconds ??
        overview.total_student_duration_seconds ??
        visibleStats.total_student_duration_seconds ??
        0,
    )
    const studentCount = Number(
      overview.studentCount ??
        overview.student_count ??
        visibleStats.studentCount ??
        visibleStats.student_count ??
        0,
    )

    const teacherDurationSeconds = Number(
      teacherTalk.teacherDurationSeconds ??
        teacherTalk.teacher_duration_seconds ??
        visibleStats.teacherDurationSeconds ??
        visibleStats.teacher_duration_seconds ??
        0,
    )
    const teacherSpeakingPercent = Number(
      teacherTalk.teacherPercent ??
        teacherTalk.teacher_percent ??
        visibleStats.teacherSpeakingPercent ??
        visibleStats.teacher_speaking_percent ??
        0,
    )
    const studentSpeakingPercent = Number(
      teacherTalk.studentPercent ??
        teacherTalk.student_percent ??
        visibleStats.studentSpeakingPercent ??
        visibleStats.student_speaking_percent ??
        0,
    )
    const teacherStatus =
      teacherTalk.status ||
      visibleStats.teacherStatus ||
      visibleStats.teacher_status ||
      "ideal"

    const expectedSharePercent = Number(
      fairShare.expectedSharePercent ??
        fairShare.expected_share_percent ??
        visibleStats.expectedSharePercent ??
        visibleStats.expected_share_percent ??
        25,
    )
    const lowSpeakingCount = Number(
      fairShare.lowSpeakingCount ??
        fairShare.low_speaking_count ??
        visibleStats.lowSpeakingCount ??
        visibleStats.low_speaking_count ??
        0,
    )
    const hasWarning = Boolean(
      fairShare.hasWarning ??
        fairShare.has_warning ??
        visibleStats.hasWarning ??
        visibleStats.has_warning,
    )
    const hasAnySpeechData = Boolean(
      visibleStats.hasAnySpeechData ??
        visibleStats.has_any_speech_data ??
        roomDuration > 0,
    )

    const map = {}
    const participantsList = []

    if (Array.isArray(visibleStats.participants)) {
      for (const p of visibleStats.participants) {
        if (isNonHumanParticipant(p)) continue
        const pId = String(p.participantId || p.participant_id || "")
        if (!pId) continue

        const pStats = p.stats || {}
        const pBalance = p.balance || {}

        const durationSec = Number(
          pStats.durationSeconds ??
            pStats.duration_seconds ??
            p.totalDurationSeconds ??
            p.total_duration_seconds ??
            0,
        )

        const isTeacher = Boolean(p.isTeacher ?? p.is_teacher)
        const isHost = Boolean(p.isHost ?? p.is_host)
        const accountId = p.accountId ?? p.account_id ?? null

        const item = {
          participantId: pId,
          accountId,
          name: p.name ?? pId,
          role: p.role ?? (isTeacher ? "teacher" : "student"),
          isTeacher,
          isHost,
          totalDurationSeconds: durationSec,
          stbScore: Number(
            pBalance.stbScore ??
              pBalance.stb_score ??
              pBalance.sharePercent ??
              pBalance.share_percent ??
              p.sharePercent ??
              p.share_percent ??
              0,
          ),
          timePercent: Number(
            pBalance.timePercent ?? pBalance.time_percent ?? 0,
          ),
          sharePercent: Number(
            pBalance.sharePercent ??
              pBalance.share_percent ??
              p.sharePercent ??
              p.share_percent ??
              0,
          ),
          ratioOfExpected: Number(
            pBalance.ratioOfExpected ??
              pBalance.ratio_of_expected ??
              p.ratioOfExpected ??
              p.ratio_of_expected ??
              0,
          ),
          status: pBalance.status || p.status || "normal", // "normal" | "attention" | "tooLow"
        }

        map[pId] = item
        map[pId.toLowerCase()] = item
        if (accountId) {
          map[String(accountId)] = item
        }
        participantsList.push(item)
      }
    }

    return {
      overview,
      teacherTalkRatio: teacherTalk,
      fairShare,
      statsMap: map,
      participantsList,
      roomTotalDuration: roomDuration,
      roomTotalStudentDuration: studentDuration,
      teacherDurationSeconds,
      teacherSpeakingPercent,
      studentSpeakingPercent,
      teacherStatus,
      studentCount,
      expectedSharePercent,
      hasAnySpeechData,
      lowSpeakingCount,
      hasWarning,
    }
  }, [visibleStats])

  return {
    raw: visibleStats,
    ...parsedStats,
    lastUpdated: fulfilledTimeStamp ?? null,
    isLoading,
    isFetching,
    isError: isNotFound ? false : isError,
    refetchStats: refetch,
  }
}
