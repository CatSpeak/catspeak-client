import {
  BookOpen,
  BadgeCheck,
  CalendarClock,
  PenSquare,
  CheckCircle2,
  PencilLine,
  RotateCw,
  Megaphone,
  XCircle,
  Zap,
  UserPlus,
  UserCheck,
  Star,
  ShieldCheck,
  ShieldAlert,
  Scale,
  AlarmClock,
} from "lucide-react";
import { sanitizeSafeRelativePath } from "@/store/api/teacherTrustApi";

const replaceVars = (text, m) => {
  if (!text) return text;
  return text
    .replace(/{className}/g, m.className || "Không rõ")
    .replace(/{roomName}/g, m.roomName || "")
    .replace(/{hostName}/g, m.hostName || m.teacherName || "Giáo viên")
    .replace(/{scope}/g, m.scope || "")
    .replace(/{assignmentName}/g, m.assignmentName || "Không rõ")
    .replace(/{quizName}/g, m.quizName || "Không rõ")
    .replace(/{teacherName}/g, m.teacherName || m.inviterName || "Giảng viên")
    .replace(/{payerName}/g, m.payerName || "Ai đó");
};

// "ở đâu": lớp học "{className}" / phòng "{roomName}" — theo locale.
const coHostScope = (m, t) => {
  const c = t.rooms?.coHost || {};
  if (m.className)
    return (c.scopeClass || 'trong lớp học "{name}"').replace(
      "{name}",
      m.className,
    );
  if (m.roomName)
    return (c.scopeRoom || 'trong phòng "{name}"').replace(
      "{name}",
      m.roomName,
    );
  return "";
};

const withScope = (m, t) => ({ ...m, scope: coHostScope(m, t) });

const coHostUrl = (m) => {
  if (m.classId) return `/workspace/learning/class/${m.classId}`;
  if (m.roomId) {
    const match = window?.location?.pathname?.match(/^\/([a-z]{2})(?:\/|$)/i);
    const lang = match ? match[1] : "vi";
    return `/${lang}/meet/${m.roomId}`;
  }
  return null;
};

const getLoc = (t) =>
  t.courses?.notifications || t.courses?.lectureHall?.notifications;

const INSTRUCTOR_PROFILE_URL = "/setting/instructor";

const decodeHtml = (value) => {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (!text) return "";
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x2F;/g, "/");
};

const getInstructorReason = (m, t) => {
  const raw = decodeHtml(m.escapedReason || m.note || "").trim();
  return (
    raw ||
    t.notifications?.instructor_profile_rejected?.defaultReason ||
    "Vui lòng vào Cài đặt > Giảng viên để xem chi tiết"
  );
};

const getInstructorBanText = (m, t) => {
  const loc = t.notifications?.instructor_profile_rejected;
  const formatted = decodeHtml(m.formattedBanUntil || "").trim();
  const isBanned =
    !!formatted && /\d{2}\/\d{2}\/\d{4}/.test(formatted);
  if (isBanned) {
    return `${loc?.bannedPrefix || "Cấm nộp lại đến"} ${formatted}`;
  }
  return loc?.canResubmit || "Bạn có thể nộp hồ sơ mới ngay.";
};

const getInstructorRequestTypeLabel = (m, t) => {
  const loc = t.notifications?.instructor_profile_request_edit;
  if (m.requestType === "Update") {
    return (
      loc?.requestTypeUpdate ||
      decodeHtml(m.requestTypeLabel || "").trim() ||
      "Cập nhật giảng dạy"
    );
  }
  if (m.requestType === "Initial") {
    return (
      loc?.requestTypeInitial ||
      decodeHtml(m.requestTypeLabel || "").trim() ||
      "Đăng ký mới"
    );
  }
  return (
    decodeHtml(m.requestTypeLabel || "").trim() ||
    loc?.requestTypeInitial ||
    "Đăng ký mới"
  );
};

const getInstructorEditNote = (m, t) => {
  const raw = decodeHtml(m.escapedEditNote || m.note || "").trim();
  return (
    raw ||
    t.notifications?.instructor_profile_request_edit?.defaultNote ||
    "Vui lòng vào Cài đặt > Giảng viên để xem nội dung cần bổ sung"
  );
};

const resolveTeacherTrustText = (m, t, key, field) => {
  const tpl = t?.notifications?.[key]?.[field] || "";
  if (!tpl) return "";
  return tpl
    .replace("{score}", String(m.displayedScore ?? m.score ?? ""))
    .replace("{level}", String(m.trustLevel ?? m.status ?? ""))
    .replaceAll("{status}", String(m.status ?? m.trustLevel ?? ""));
};

const trustScoreUrl = (m) =>
  sanitizeSafeRelativePath(
    m.deepLink,
    m.historyId
      ? `/workspace/trust-score?historyId=${encodeURIComponent(m.historyId)}`
      : "/workspace/trust-score",
  );

const trustAppealsUrl = (m) =>
  sanitizeSafeRelativePath(
    m.deepLink,
    m.appealId
      ? `/workspace/trust-score?tab=appeals&appealId=${encodeURIComponent(
          m.appealId,
        )}`
      : "/workspace/trust-score?tab=appeals",
  );

const teacherTrustScoreChangedConfig = {
  icon: ShieldCheck,
  color: "text-blue-500",
  resolveTitle: (m, t) =>
    t?.notifications?.teacherTrustScoreChanged?.title || "",
  resolveBody: (m, t) =>
    resolveTeacherTrustText(m, t, "teacherTrustScoreChanged", "body"),
  resolveUrl: trustScoreUrl,
};

const teacherTrustStatusChangedConfig = {
  icon: ShieldAlert,
  color: "text-amber-500",
  resolveTitle: (m, t) =>
    t?.notifications?.teacherTrustStatusChanged?.title || "",
  resolveBody: (m, t) =>
    resolveTeacherTrustText(m, t, "teacherTrustStatusChanged", "body"),
  resolveUrl: trustScoreUrl,
};

const teacherTrustAppealApprovedConfig = {
  icon: Scale,
  color: "text-green-500",
  resolveTitle: (m, t) =>
    t?.notifications?.teacherTrustAppealApproved?.title || "",
  resolveBody: (m, t) =>
    resolveTeacherTrustText(m, t, "teacherTrustAppealApproved", "body"),
  resolveUrl: trustAppealsUrl,
};

const teacherTrustAppealRejectedConfig = {
  icon: Scale,
  color: "text-red-500",
  resolveTitle: (m, t) =>
    t?.notifications?.teacherTrustAppealRejected?.title || "",
  resolveBody: (m, t) =>
    resolveTeacherTrustText(m, t, "teacherTrustAppealRejected", "body"),
  resolveUrl: trustAppealsUrl,
};

const teacherTrustAppealResolvedConfig = {
  icon: Scale,
  color: "text-blue-500",
  resolveTitle: (m, t) =>
    t?.notifications?.teacherTrustAppealResolved?.title || "",
  resolveBody: (m, t) =>
    resolveTeacherTrustText(m, t, "teacherTrustAppealResolved", "body"),
  resolveUrl: trustAppealsUrl,
};

export const NOTIFICATION_TYPES = {
  class_invite: {
    icon: UserPlus,
    color: "text-indigo-500",
    resolveTitle: (m, t) =>
      replaceVars(getLoc(t)?.class_invite?.title || "Lời mời tham gia lớp học", m),
    resolveBody: (m, t) =>
      replaceVars(
        getLoc(t)?.class_invite?.body ||
          "{teacherName} đã mời bạn tham gia lớp học {className}",
        m,
      ),
    resolveUrl: (m) => `/explore-courses/class/${m.classId}`,
  },
  ClassInvite: {
    icon: UserPlus,
    color: "text-indigo-500",
    resolveTitle: (m, t) =>
      replaceVars(getLoc(t)?.class_invite?.title || "Lời mời tham gia lớp học", m),
    resolveBody: (m, t) =>
      replaceVars(
        getLoc(t)?.class_invite?.body ||
          "{teacherName} đã mời bạn tham gia lớp học {className}",
        m,
      ),
    resolveUrl: (m) => `/workspace/learning/class/${m.classId}`,
  },
  class_update: {
    icon: BookOpen,
    color: "text-blue-500",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.class_update?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.class_update?.body, m),
    resolveUrl: (m) => `/classes/${m.classId}`,
  },
  schedule_change: {
    icon: CalendarClock,
    color: "text-orange-500",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.schedule_change?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.schedule_change?.body, m),
    resolveUrl: (m) => `/classes/${m.classId}`,
  },
  assignment_new: {
    icon: PenSquare,
    color: "text-emerald-500",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.assignment_new?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.assignment_new?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/assignments/${m.assignmentId}`,
    resolveUrl: (m) =>
      `/workspace/learning/class/${m.classId}?tab=grading&assignmentId=${m.assignmentId}`,
  },
  assignment_update: {
    icon: CalendarClock,
    color: "text-blue-500",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.assignment_update?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.assignment_update?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/assignments/${m.assignmentId}`,
    resolveUrl: (m) =>
      `/workspace/learning/class/${m.classId}?tab=grading&assignmentId=${m.assignmentId}`,
  },
  assignment_graded: {
    icon: CheckCircle2,
    color: "text-purple-500",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.assignment_graded?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.assignment_graded?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/assignments/${m.assignmentId}`,
    resolveUrl: (m) =>
      `/workspace/learning/class/${m.classId}?tab=grading&assignmentId=${m.assignmentId}`,
  },
  assignment_regraded: {
    icon: RotateCw,
    color: "text-orange-600",
    resolveTitle: (m, t) =>
      replaceVars(getLoc(t)?.assignment_regraded?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.assignment_regraded?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/assignments/${m.assignmentId}`,
    resolveUrl: (m) =>
      `/workspace/learning/class/${m.classId}?tab=grading&assignmentId=${m.assignmentId}`,
  },
  quiz_regraded: {
    icon: RotateCw,
    color: "text-orange-600",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.quiz_regraded?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.quiz_regraded?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/quizzes/${m.quizId}`,
    resolveUrl: (m) =>
      `/workspace/learning/class/${m.classId}?tab=grading&assignmentId=${m.assignmentId}`,
  },
  quiz_new: {
    icon: RotateCw,
    color: "text-orange-600",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.quiz_new?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.quiz_new?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/quizzes/${m.quizId}`,
    resolveUrl: (m) =>
      `/workspace/courses/class/${m.classId}/quiz/${m.quizId}/take`,
  },
  quiz_update: {
    icon: RotateCw,
    color: "text-orange-600",
    resolveTitle: (m, t) => replaceVars(getLoc(t)?.quiz_update?.title, m),
    resolveBody: (m, t) => replaceVars(getLoc(t)?.quiz_update?.body, m),
    // resolveUrl: (m) => `/classes/${m.classId}/quizzes/${m.quizId}`,
    resolveUrl: (m) =>
      `/workspace/courses/class/${m.classId}/quiz/${m.quizId}/take`,
  },
  class_paid: {
    icon: CheckCircle2,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      replaceVars(getLoc(t)?.class_paid?.title || "Thanh toán lớp học thành công", m),
    resolveBody: (m, t) =>
      replaceVars(
        getLoc(t)?.class_paid?.body || "Bạn đã thanh toán thành công cho lớp học \"{className}\".",
        m,
      ),
    resolveUrl: (m) => `/workspace/learning/class/${m.classId}`,
  },
  class_invited_paid: {
    icon: CheckCircle2,
    color: "text-blue-500",
    resolveTitle: (m, t) =>
      replaceVars(getLoc(t)?.class_invited_paid?.title || "Lớp học đã được thanh toán", m),
    resolveBody: (m, t) =>
      replaceVars(
        getLoc(t)?.class_invited_paid?.body ||
          "{payerName} đã thanh toán cho lớp học \"{className}\" và bạn đã ở trong lớp!",
        m,
      ),
    resolveUrl: (m) => `/workspace/learning/class/${m.classId}`,
  },
  room_invite: {
    icon: CalendarClock,
    color: "text-blue-500",
    resolveTitle: (m, t) =>
      t.rooms?.notifications?.room_invite?.title || "Lời mời tham gia phòng",
    resolveBody: (m, t) => {
      const baseText =
        t.rooms?.notifications?.room_invite?.body?.replace(
          "{inviterName}",
          m.inviterName,
        ) || `${m.inviterName || "Ai đó"} đã mời bạn tham gia phòng họp`;
      return m.roomName ? `${baseText}: ${m.roomName}` : baseText;
    },
    resolveUrl: (m) => {
      const match = window?.location?.pathname?.match(/^\/([a-z]{2})(?:\/|$)/i);
      const lang = match ? match[1] : "vi";
      return `/${lang}/meet/${m.roomId}`;
    },
  },
  friend_request: {
    icon: UserPlus,
    color: "text-pink-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_request?.title || "Yêu cầu kết bạn mới",
    resolveBody: (m, t) => {
      const name = m.userName || "Ai đó";
      return (
        t.profile?.notifications?.friend_request?.body?.replace(
          "{requesterName}",
          name,
        ) || `${name} đã gửi cho bạn một lời mời kết bạn.`
      );
    },
    resolveUrl: (m) => (m.userid ? `/workspace/profile/${m.userid}?tab=friends` : null),
    resolveAvatarUrl: (m) => m.avatarUrl || null,
  },
  FriendRequest: {
    icon: UserPlus,
    color: "text-pink-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_request?.title || "Yêu cầu kết bạn mới",
    resolveBody: (m, t) => {
      const name = m.userName || "Ai đó";
      return (
        t.profile?.notifications?.friend_request?.body?.replace(
          "{requesterName}",
          name,
        ) || `${name} đã gửi cho bạn một lời mời kết bạn.`
      );
    },
    resolveUrl: (m) => (m.userid ? `/workspace/profile/${m.userid}?tab=friends` : null),
    resolveAvatarUrl: (m) => m.avatarUrl || null,
  },
  friend_request_accepted: {
    icon: CheckCircle2,
    color: "text-emerald-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_request_accepted?.title ||
      "Lời mời kết bạn đã được chấp nhận",
    resolveBody: (m, t) => {
      const name =
        m.userName ||
        m.responderName ||
        m.ResponderName ||
        m.senderName ||
        m.SenderName ||
        m.name ||
        "Ai đó";
      const suffix =
        t.profile?.social?.friendRequestAccepted ||
        "đã chấp nhận lời mời kết bạn của bạn";
      return `${name} ${suffix}`;
    },
    resolveUrl: (m) => {
      return `/workspace/profile/${m.userid || m.responderId || m.ResponderId || m.accountId || m.targetAccountId}?tab=friends`;
    },
  },

  friend_acceptance: {
    icon: UserCheck,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_accepted?.title ||
      "Đã chấp nhận kết bạn",
    resolveBody: (m, t) => {
      const name = m.userName || "Ai đó";
      return (
        t.profile?.notifications?.friend_accepted?.body?.replace(
          "{responderName}",
          name,
        ) || `${name} đã chấp nhận lời mời kết bạn của bạn.`
      );
    },
    resolveUrl: (m) => (m.userid ? `/workspace/profile/${m.userid}?tab=friends` : null),
    resolveAvatarUrl: (m) => m.avatarUrl || null,
  },

  friend_accepted: {
    icon: UserCheck,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_accepted?.title ||
      "Đã chấp nhận kết bạn",
    resolveBody: (m, t) => {
      const name = m.userName || "Ai đó";
      return (
        t.profile?.notifications?.friend_accepted?.body?.replace(
          "{responderName}",
          name,
        ) || `${name} đã chấp nhận lời mời kết bạn của bạn.`
      );
    },
    resolveUrl: (m) => (m.userid ? `/workspace/profile/${m.userid}?tab=friends` : null),
    resolveAvatarUrl: (m) => m.avatarUrl || null,
  },

  FriendAccepted: {
    icon: UserCheck,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_request_accepted?.title ||
      "Lời mời kết bạn đã được chấp nhận",
    resolveBody: (m, t) => {
      const name =
        m.userName ||
        m.responderName ||
        m.ResponderName ||
        m.senderName ||
        m.SenderName ||
        m.name ||
        "Ai đó";
      const suffix =
        t.profile?.social?.friendRequestAccepted ||
        "đã chấp nhận lời mời kết bạn của bạn";
      return `${name} ${suffix}`;
    },
    resolveUrl: (m) => {
      return `/workspace/profile/${m.userid || m.responderId || m.ResponderId || m.accountId || m.targetAccountId}?tab=friends`;
    },
  },
  friend_request_declined: {
    icon: CalendarClock,
    color: "text-gray-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_request_declined?.title ||
      "Lời mời kết bạn bị từ chối",
    resolveBody: (m, t) => {
      const name =
        m.userName ||
        m.responderName ||
        m.ResponderName ||
        m.senderName ||
        m.SenderName ||
        m.name ||
        "Ai đó";
      const suffix =
        t.profile?.social?.friendRequestDeclined ||
        "đã từ chối lời mời kết bạn của bạn";
      return `${name} ${suffix}`;
    },
    resolveUrl: (m) => {
      return `/workspace/profile/${m.userid || m.responderId || m.ResponderId || m.accountId || m.targetAccountId}`;
    },
  },
  FriendRequestDeclined: {
    icon: CalendarClock,
    color: "text-gray-500",
    resolveTitle: (m, t) =>
      t.profile?.notifications?.friend_request_declined?.title ||
      "Lời mời kết bạn bị từ chối",
    resolveBody: (m, t) => {
      const name =
        m.userName ||
        m.responderName ||
        m.ResponderName ||
        m.senderName ||
        m.SenderName ||
        m.name ||
        "Ai đó";
      const suffix =
        t.profile?.social?.friendRequestDeclined ||
        "đã từ chối lời mời kết bạn của bạn";
      return `${name} ${suffix}`;
    },
    resolveUrl: (m) => {
      return `/workspace/profile/${m.userid || m.responderId || m.ResponderId || m.accountId || m.targetAccountId}`;
    },
  },
  new_post: {
    icon: Megaphone,
    color: "text-violet-500",
    resolveTitle: (m, t) =>
      t.notifications?.new_post?.title || "Bài viết mới từ CatSpeak",
    resolveBody: (m, t) =>
      t.notifications?.new_post?.body?.replace("{postTitle}", m.title) ||
      `${m.title ? `Có bài viết mới: "${m.title}"` : "Có bài viết mới vừa được đăng!"}`,
    resolveUrl: (m) => {
      const match = window?.location?.pathname?.match(/^\/([a-z]{2})(?:\/|$)/i);
      const lang = match ? match[1] : "vi";
      return m.slug
        ? `/${lang}/cat-speak/news/${m.slug}`
        : `/${lang}/cat-speak/news`;
    },
  },
  co_host_assigned: {
    icon: UserCheck,
    color: "text-emerald-500",
    resolveTitle: (m, t) =>
      t.rooms?.notifications?.co_host_assigned?.title ||
      "Được phân công làm Co-host",
    resolveBody: (m, t) =>
      replaceVars(
        t.rooms?.notifications?.co_host_assigned?.body ||
          "{hostName} đã phân công bạn làm co-host {scope}",
        withScope(m, t),
      ),
    resolveUrl: (m) => coHostUrl(m),
  },
  co_host_updated: {
    icon: RotateCw,
    color: "text-blue-500",
    resolveTitle: (m, t) =>
      t.rooms?.notifications?.co_host_updated?.title ||
      "Quyền Co-host được cập nhật",
    resolveBody: (m, t) =>
      replaceVars(
        t.rooms?.notifications?.co_host_updated?.body ||
          "{hostName} đã cập nhật quyền co-host của bạn {scope}",
        withScope(m, t),
      ),
    resolveUrl: (m) => coHostUrl(m),
  },
  co_host_revoked: {
    icon: CalendarClock,
    color: "text-gray-500",
    resolveTitle: (m, t) =>
      t.rooms?.notifications?.co_host_revoked?.title ||
      "Đã gỡ phân công Co-host",
    resolveBody: (m, t) =>
      replaceVars(
        t.rooms?.notifications?.co_host_revoked?.body ||
          "{hostName} đã gỡ phân công co-host của bạn {scope}",
        withScope(m, t),
      ),
    resolveUrl: (m) => coHostUrl(m),
  },
  new_challenge: {    icon: Zap,
    color: "text-amber-500",
    resolveTitle: (m, t) =>
      t.notifications?.new_challenge?.title || "Thử thách mới!",
    resolveBody: (m, t) =>
      t.notifications?.new_challenge?.body?.replace(
        "{challengeTitle}",
        m.name,
      ) ||
      `${m.name ? `Thử thách mới: "${m.name}"${m.hashtag ? ` (${m.hashtag})` : ""} đang chờ bạn!` : "Một thử thách từ vựng mới vừa được tạo!"}`,
    resolveUrl: (m) => {
      const match = window?.location?.pathname?.match(/^\/([a-z]{2})(?:\/|$)/i);
      const lang = match ? match[1] : "vi";
      return m.challengeId
        ? `/${lang}/cat-speak/reels?challenge=${m.challengeId}`
        : `/${lang}/cat-speak/reels`;
    },
  },
  instructor_profile_approved: {
    icon: CheckCircle2,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      t.notifications?.instructor_profile_approved?.title ||
      "Hồ sơ Giảng viên đã được phê duyệt",
    resolveBody: (m, t) =>
      t.notifications?.instructor_profile_approved?.body ||
      "Bạn có thể chuyển sang tài khoản Giáo viên ngay bây giờ.",
    resolveUrl: () => INSTRUCTOR_PROFILE_URL,
  },
  instructor_profile_rejected: {
    icon: XCircle,
    color: "text-red-500",
    resolveTitle: (m, t) =>
      t.notifications?.instructor_profile_rejected?.title ||
      "Hồ sơ Giảng viên bị từ chối",
    resolveBody: (m, t) => {
      const reason = getInstructorReason(m, t);
      const banUntil = getInstructorBanText(m, t);
      const template = t.notifications?.instructor_profile_rejected?.body;
      if (template) {
        return template
          .replace("{reason}", reason)
          .replace("{banUntil}", banUntil);
      }
      return `Lý do: ${reason}. ${banUntil}`;
    },
    resolveUrl: () => INSTRUCTOR_PROFILE_URL,
  },
  instructor_profile_request_edit: {
    icon: PencilLine,
    color: "text-amber-500",
    resolveTitle: (m, t) =>
      t.notifications?.instructor_profile_request_edit?.title ||
      "Hồ sơ cần chỉnh sửa",
    resolveBody: (m, t) => {
      const editNote = getInstructorEditNote(m, t);
      const requestTypeLabel = getInstructorRequestTypeLabel(m, t);
      const template = t.notifications?.instructor_profile_request_edit?.body;
      if (template) {
        return template
          .replace("{editNote}", editNote)
          .replace("{requestTypeLabel}", requestTypeLabel);
      }
      return `${editNote} (${requestTypeLabel})`;
    },
    resolveUrl: () => INSTRUCTOR_PROFILE_URL,
  },
  subscription_purchased: {
    icon: BadgeCheck,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      (t.notifications?.subscription_purchased?.title || "Nâng cấp gói {planName} thành công").replace(
        "{planName}",
        m.planName || "",
      ),
    resolveBody: (m, t) =>
      (t.notifications?.subscription_purchased?.body ||
        'Quyền lợi của gói "{planName}" đã được kích hoạt. Hạn dùng đến {endDate}.')
        .replace("{planName}", m.planName || "")
        .replace("{endDate}", m.endDate || ""),
    resolveUrl: () => "/billing",
  },
  subscription_expiring_soon: {
    icon: CalendarClock,
    color: "text-amber-500",
    resolveTitle: (m, t) =>
      (t.notifications?.subscription_expiring_soon?.title || "Gói {planName} sắp hết hạn").replace(
        "{planName}",
        m.planName || "",
      ),
    resolveBody: (m, t) =>
      (t.notifications?.subscription_expiring_soon?.body ||
        'Gói "{planName}" sẽ hết hạn ngày {endDate}. Hãy gia hạn để không bị gián đoạn.')
        .replace("{planName}", m.planName || "")
        .replace("{endDate}", m.endDate || "")
        .replace("{remainingDays}", m.remainingDays || ""),
    resolveUrl: () => "/pricing",
  },
  subscription_expired: {
    icon: XCircle,
    color: "text-red-500",
    resolveTitle: (m, t) =>
      (t.notifications?.subscription_expired?.title || "Gói {planName} đã hết hạn").replace(
        "{planName}",
        m.planName || "",
      ),
    resolveBody: (m, t) =>
      (t.notifications?.subscription_expired?.body ||
        'Gói "{planName}" đã hết hạn ngày {endDate}. Đăng ký lại để tiếp tục sử dụng.')
        .replace("{planName}", m.planName || "")
        .replace("{endDate}", m.endDate || ""),
    resolveUrl: () => "/pricing",
  },
  friend_request: {
    icon: UserPlus,
    color: "text-blue-500",
    resolveTitle: (m, t) =>
      t?.notifications?.friend_request?.title || m.title || "Lời mời kết bạn mới",
    resolveBody: (m, t) => {
      const sender = m.senderName || m.userName || "Một người dùng";
      return (
        t?.notifications?.friend_request?.body?.replace("{senderName}", sender) ||
        m.body ||
        `${sender} đã gửi cho bạn một lời mời kết bạn.`
      );
    },
    resolveUrl: (m) => {
      const id = m.userId || m.userid || m.requesterId;
      return id ? `/workspace/profile/${id}` : "/workspace/friends";
    },
  },
  friend_acceptance: {
    icon: UserCheck,
    color: "text-green-500",
    resolveTitle: (m, t) =>
      t?.notifications?.friend_acceptance?.title || m.title || "Lời mời kết bạn được chấp nhận",
    resolveBody: (m, t) => {
      const sender = m.senderName || m.userName || "Một người dùng";
      return (
        t?.notifications?.friend_acceptance?.body?.replace("{senderName}", sender) ||
        m.body ||
        `${sender} đã chấp nhận lời mời kết bạn của bạn.`
      );
    },
    resolveUrl: (m) => {
      const id = m.userId || m.userid || m.responderId;
      return id ? `/workspace/profile/${id}` : "/workspace/friends";
    },
  },
  teacher_review_received: {
    icon: Star,
    color: "text-amber-500",
    resolveTitle: (m, t) =>
      getLoc(t)?.teacher_review_received?.title ||
      "Bạn có đánh giá giảng viên mới",
    resolveBody: (m, t) =>
      (
        getLoc(t)?.teacher_review_received?.body ||
        '{reviewerName} đã đánh giá {rating} sao cho bạn ở lớp "{className}".'
      )
        .replace("{reviewerName}", m.reviewerName || "Một học viên")
        .replace("{rating}", String(m.rating ?? 5))
        .replace("{className}", m.className || ""),
    resolveUrl: (m) =>
      m.teacherSlug || m.teacherAccountId
        ? `/workspace/explore/teachers/${encodeURIComponent(
            m.teacherSlug || m.teacherAccountId,
          )}`
        : "/workspace/profile",
  },
  new_follower: {
    icon: UserPlus,
    color: "text-purple-500",
    resolveTitle: (m, t) =>
      t?.notifications?.new_follower?.title || m.title || "Người theo dõi mới",
    resolveBody: (m, t) => {
      const sender = m.senderName || m.userName || "Một người dùng";
      return (
        t?.notifications?.new_follower?.body?.replace("{senderName}", sender) ||
        m.body ||
        `${sender} đã bắt đầu theo dõi bạn.`
      );
    },
    resolveUrl: (m) => {
      const id = m.userId || m.userid || m.followerId;
      return id ? `/workspace/profile/${id}` : "/workspace/friends";
    },
  },
  TEACHER_TRUST_SCORE_CHANGED: teacherTrustScoreChangedConfig,
  teacher_trust_score_changed: teacherTrustScoreChangedConfig,
  TEACHER_TRUST_STATUS_CHANGED: teacherTrustStatusChangedConfig,
  teacher_trust_status_changed: teacherTrustStatusChangedConfig,
  TEACHER_TRUST_APPEAL_APPROVED: teacherTrustAppealApprovedConfig,
  teacher_trust_appeal_approved: teacherTrustAppealApprovedConfig,
  TEACHER_TRUST_APPEAL_REJECTED: teacherTrustAppealRejectedConfig,
  teacher_trust_appeal_rejected: teacherTrustAppealRejectedConfig,
  teacher_trust_appeal_resolved: teacherTrustAppealResolvedConfig,
  chat_reminder: {
    icon: AlarmClock,
    color: "text-amber-500",
    resolveTitle: (m, t) =>
      t?.chat?.reminder?.badge || "Nhắc hẹn trong trò chuyện",
    resolveBody: (m) =>
      m.note ? `${m.title || ""} — ${m.note}` : m.title || m.body || "",
    resolveUrl: (m) =>
      m.conversationId ? `/chat/${m.conversationId}` : "/chat",
  },
};

export function resolveNotification(notif, t) {
  const cfg = NOTIFICATION_TYPES[notif.type];
  if (!cfg)
    return {
      ...notif,
      resolvedTitle: notif.title,
      resolvedBody: notif.body,
      resolvedUrl: sanitizeSafeRelativePath(notif.actionUrl, null),
    };

  const meta = notif.metadata || {};
  const resolvedTitle = cfg.resolveTitle(meta, t);
  const resolvedBody = cfg.resolveBody(meta, t);
  return {
    ...notif,
    resolvedTitle: resolvedTitle || notif.title,
    resolvedBody: resolvedBody || notif.body,
    resolvedUrl: sanitizeSafeRelativePath(
      cfg.resolveUrl(meta) || notif.actionUrl,
      null,
    ),
    icon: cfg.icon,
    color: cfg.color,
  };
}

export function getNotificationType(type) {
  return (
    NOTIFICATION_TYPES[type] || {
      icon: null,
      label: "",
      color: "text-blue-500",
    }
  );
}