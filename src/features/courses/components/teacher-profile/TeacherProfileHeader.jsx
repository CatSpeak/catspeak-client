import React, { useContext, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import toast from "react-hot-toast"
import {
  BadgeCheck,
  Camera,
  Check,
  Flag,
  Globe,
  GraduationCap,
  MessageSquare,
  Settings,
  UserPlus,
} from "lucide-react"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import { useFriendActions } from "@/features/profile/hooks/useFriendActions"
import {
  useFollowUserMutation,
  useGetConnectionStatusQuery,
  useUnfollowUserMutation,
} from "@/store/api/social/friendshipApi"
import {
  useUpdateAvatarMutation,
  useUpdateCoverMutation,
} from "@/store/api/userApi"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import ImageCropModal from "@/shared/components/ui/ImageCropModal"
import RequestButton from "@/shared/components/ui/buttons/RequestButton"
import { validateUploadFile } from "@/shared/utils/fileValidation"
import { getCountryLabel } from "@/shared/constants/countriesOptions"
import { useLanguage } from "@/shared/context/LanguageContext"
import TeacherReportModalFallback from "../TeacherReportModal"
import { getTeacherInitials, formatCourseLanguage } from "../../utils/teacherUtils"
import { getSafeMediaUrl } from "../../utils/courseUtils"
import TeacherStatsBar from "./TeacherStatsBar"
import TrustScoreBadgePopover from "./TrustScoreBadgePopover"

const LANGUAGE_CHIP_STYLES = [
  "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
  "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
  "bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
  "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60",
]

const TeacherProfileHeader = ({ teacher, t, isOwnProfile }) => {
  const { language } = useLanguage()
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const authModalCtx = useContext(AuthModalContext)
  const { handleStartChat } = useFriendActions()

  const teacherAccountId = teacher?.accountId
  const fullName =
    teacher?.fullName ||
    t?.profile?.teacherProfile?.defaultTeacherName ||
    t?.courses?.student?.defaultTeacherHeadline ||
    "Giảng viên"

  const safeCoverUrl = getSafeMediaUrl(teacher?.coverImageUrl)
  const safeAvatarUrl = getSafeMediaUrl(teacher?.avatarUrl)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const [failedCoverUrl, setFailedCoverUrl] = useState(null)
  const avatarError = Boolean(safeAvatarUrl) && failedAvatarUrl === safeAvatarUrl
  const coverError = Boolean(safeCoverUrl) && failedCoverUrl === safeCoverUrl
  const [isFollowModalOpen, setIsFollowModalOpen] = useState(false)
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [isStartingChat, setIsStartingChat] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [cropState, setCropState] = useState(null)

  const avatarInputRef = useRef(null)
  const coverInputRef = useRef(null)
  const [updateAvatar] = useUpdateAvatarMutation()
  const [updateCover] = useUpdateCoverMutation()

  const { data: statusResponse } = useGetConnectionStatusQuery(teacherAccountId, {
    skip: !isAuthenticated || !teacherAccountId || isOwnProfile,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  })
  const connectionStatus =
    statusResponse?.data !== undefined ? statusResponse.data : statusResponse
  const isFollowing = Boolean(connectionStatus?.isFollowing)

  const [followUser, { isLoading: isFollowLoading }] = useFollowUserMutation()
  const [unfollowUser, { isLoading: isUnfollowLoading }] =
    useUnfollowUserMutation()
  const isFollowPending = isFollowLoading || isUnfollowLoading

  const requireLogin = () => {
    authModalCtx?.openAuthModal?.("login", location.pathname)
  }

  const handleFollowClick = () => {
    if (!isAuthenticated) return requireLogin()
    if (!teacherAccountId || isFollowPending) return
    if (isFollowing) setIsFollowModalOpen(true)
    else
      followUser(teacherAccountId)
        .unwrap()
        .then(() =>
          toast.success(t?.profile?.teacherProfile?.followSuccess || "Đã theo dõi"),
        )
        .catch(() =>
          toast.error(t?.profile?.teacherProfile?.actionError || "Có lỗi xảy ra"),
        )
  }

  const handleUnfollow = async () => {
    if (!teacherAccountId) return
    try {
      await unfollowUser(teacherAccountId).unwrap()
      setIsFollowModalOpen(false)
      toast.success(t?.profile?.teacherProfile?.unfollowSuccess || "Đã hủy theo dõi")
    } catch {
      toast.error(t?.profile?.teacherProfile?.actionError || "Có lỗi xảy ra")
    }
  }

  const handleMessage = async () => {
    if (!isAuthenticated) return requireLogin()
    if (!teacherAccountId || isStartingChat) return
    setIsStartingChat(true)
    try {
      await handleStartChat(teacherAccountId)
    } finally {
      setIsStartingChat(false)
    }
  }

  const handleOwnerUpload = (event, kind) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    const validation = validateUploadFile(file, {
      allowedExtensions: ["jpg", "jpeg", "png", "webp", "gif"],
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
      maxBytes: 5 * 1024 * 1024,
    })
    if (!validation.valid) {
      toast.error(
        validation.reason === "size"
          ? t?.profile?.personalInfo?.coverSizeLimit ||
              "Ảnh không được vượt quá 5MB"
          : t?.profile?.personalInfo?.invalidImageFormat ||
              "Định dạng ảnh không hợp lệ",
      )
      return
    }

    setCropState({ file, kind })
  }

  const uploadOwnerImage = async (file, kind) => {
    const formData = new FormData()
    formData.append("file", file)

    try {
      if (kind === "avatar") {
        setIsUploadingAvatar(true)
        await updateAvatar(formData).unwrap()
        setFailedAvatarUrl(null)
        toast.success(
          t?.profile?.personalInfo?.updateAvatarSuccess ||
            "Cập nhật ảnh đại diện thành công",
        )
      } else {
        setIsUploadingCover(true)
        await updateCover(formData).unwrap()
        setFailedCoverUrl(null)
        toast.success(
          t?.profile?.personalInfo?.updateCoverSuccess ||
            "Cập nhật ảnh bìa thành công",
        )
      }
    } catch {
      toast.error(
        kind === "avatar"
          ? t?.profile?.personalInfo?.updateAvatarError ||
              "Không thể cập nhật ảnh đại diện"
          : t?.profile?.personalInfo?.updateCoverError ||
              "Không thể cập nhật ảnh bìa",
      )
    } finally {
      setIsUploadingAvatar(false)
      setIsUploadingCover(false)
    }
  }

  const languages = Array.isArray(teacher?.languagesTeach)
    ? teacher.languagesTeach.filter((item) => item?.language)
    : []
  const headlineText = (teacher?.headline || "").trim()

  return (
    <>
      <div className="flex flex-col">
        {/* Cover */}
        <div className="relative h-48 w-full overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-zinc-900 sm:h-60">
          {safeCoverUrl && !coverError && (
            <img
              src={safeCoverUrl}
              alt=""
              onError={() => setFailedCoverUrl(safeCoverUrl)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-black/10 dark:bg-black/30" />
          {isOwnProfile && (
            <>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={isUploadingCover}
                aria-label={t?.profile?.personalInfo?.editCover || "Sửa ảnh bìa"}
                className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-black/70 disabled:opacity-60"
              >
                <Camera size={14} />
                {isUploadingCover
                  ? t?.profile?.personalInfo?.updatingCover || "Đang cập nhật..."
                  : t?.profile?.personalInfo?.editCover || "Sửa ảnh bìa"}
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => handleOwnerUpload(event, "cover")}
              />
            </>
          )}
        </div>

        <div className="relative border-b border-slate-200/80 px-2 pb-5 dark:border-[#2E2E2E] sm:px-4">
          <div className="flex flex-col justify-between gap-5 border-b border-slate-200/80 pb-5 dark:border-[#2E2E2E] lg:flex-row lg:items-end">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-5">
              {/* Avatar + trust badge */}
              <div className="-mt-12 shrink-0 select-none sm:-mt-14">
                <div className="relative h-24 w-24 rounded-full border-4 border-[#F6F7F8] bg-slate-100 shadow-md dark:border-[#121212] dark:bg-[#222222] sm:h-28 sm:w-28">
                  <div className="h-full w-full overflow-hidden rounded-full">
                    {safeAvatarUrl && !avatarError ? (
                      <img
                        src={safeAvatarUrl}
                        alt={fullName}
                        onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#990011] to-[#66000B] text-2xl font-black text-white sm:text-3xl">
                        {getTeacherInitials(fullName)}
                      </div>
                    )}
                  </div>
                  <div className="absolute -bottom-1 -right-1 z-20">
                    <TrustScoreBadgePopover
                      trustScore={teacher?.trustScore}
                      t={t}
                      isOwnProfile={Boolean(isOwnProfile)}
                      size="md"
                    />
                  </div>
                  {isOwnProfile && (
                    <>
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={isUploadingAvatar}
                        aria-label={
                          t?.profile?.personalInfo?.edit || "Đổi ảnh đại diện"
                        }
                        className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition hover:opacity-100 focus:opacity-100 disabled:opacity-60"
                      >
                        <Camera size={22} />
                      </button>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => handleOwnerUpload(event, "avatar")}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Identity */}
              <div className="flex flex-col gap-1.5 pt-1 sm:pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    {fullName}
                  </h1>
                  {languages.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {languages.map((item, index) => (
                        <span
                          key={`${item.language}-${index}`}
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            LANGUAGE_CHIP_STYLES[index % LANGUAGE_CHIP_STYLES.length]
                          }`}
                        >
                          {formatCourseLanguage(
                            item.language,
                            t?.courses?.student?.languages,
                          )}
                          {item.level ? ` (${item.level})` : ""}
                        </span>
                      ))}
                    </div>
                  )}
                  {isOwnProfile && (
                    <Link
                      to="/setting/instructor"
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-[#990011]/40 hover:text-[#990011] dark:border-[#3F3F3F] dark:text-neutral-300 dark:hover:text-[#FF6B6B]"
                    >
                      <Settings size={12} />
                      {t?.profile?.teacherProfile?.settingsButton ||
                        "Cài đặt hồ sơ GV"}
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500 dark:text-gray-400">
                  {headlineText ? (
                    <span className="inline-flex items-center gap-1 text-slate-700 dark:text-gray-300">
                      <GraduationCap size={14} className="shrink-0" />
                      {headlineText}
                    </span>
                  ) : (
                    teacher?.school && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap size={14} className="shrink-0" />
                        {t?.profile?.teacherProfile?.studiedAt || "Học tại"}{" "}
                        {teacher.school}
                      </span>
                    )
                  )}
                  {(headlineText || teacher?.school) && teacher?.country && (
                    <span className="hidden text-slate-300 dark:text-gray-600 sm:inline">
                      |
                    </span>
                  )}
                  {teacher?.country && (
                    <span className="inline-flex items-center gap-1">
                      <Globe size={14} className="shrink-0" />
                      {t?.profile?.teacherProfile?.nationality || "Quốc tịch"}:{" "}
                      {getCountryLabel(teacher.country, teacher.country, language)}
                    </span>
                  )}
                  {(headlineText || teacher?.school || teacher?.country) &&
                    teacher?.isVerified && (
                      <span className="hidden text-slate-300 dark:text-gray-600 sm:inline">
                        |
                      </span>
                    )}
                  {teacher?.isVerified && (
                    <span className="inline-flex items-center gap-1">
                      <BadgeCheck
                        size={14}
                        className="shrink-0 text-slate-400 dark:text-gray-500"
                        aria-hidden="true"
                      />
                      <span>
                        {t?.profile?.teacherProfile?.verifiedBadge ||
                          "Đã xác minh danh tính"}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            {!isOwnProfile && (
              <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0">
                <button
                  type="button"
                  onClick={handleMessage}
                  disabled={isStartingChat}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#990011] px-4 py-2 text-sm font-bold text-[#990011] transition hover:bg-[#990011]/5 disabled:opacity-60 dark:border-[#FF6B6B] dark:text-[#FF6B6B] dark:hover:bg-red-950/30"
                >
                  <MessageSquare size={15} />
                  {t?.profile?.teacherProfile?.message || "Nhắn tin"}
                </button>

                <button
                  type="button"
                  onClick={handleFollowClick}
                  disabled={isFollowPending}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition disabled:opacity-60 ${
                    isFollowing
                      ? "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-gray-300 dark:hover:bg-[#2A2A2A]"
                      : "bg-[#990011] text-white hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011]"
                  }`}
                >
                  {isFollowing ? <Check size={15} /> : <UserPlus size={15} />}
                  {isFollowing
                    ? t?.profile?.teacherProfile?.following || "Đang theo dõi"
                    : t?.profile?.teacherProfile?.follow || "Theo dõi"}
                </button>

                {isAuthenticated ? (
                  <RequestButton
                    id={teacherAccountId}
                    relationship={connectionStatus}
                    t={t}
                    className="!rounded-xl"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      authModalCtx?.openAuthModal?.("login", location.pathname)
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#990011] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#80000e] dark:bg-[#B20514]"
                  >
                    <UserPlus size={15} />
                    {t?.profile?.teacherProfile?.addFriend || "Kết bạn +"}
                  </button>
                )}
                <button
                  type="button"
                  title={t?.profile?.teacherProfile?.report || "Báo cáo"}
                  aria-label={t?.profile?.teacherProfile?.report || "Báo cáo"}
                  onClick={() =>
                    isAuthenticated ? setIsReportOpen(true) : requireLogin()
                  }
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50/50 hover:text-[#990011] dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:bg-red-950/30 dark:hover:text-[#FF6B6B]"
                >
                  <Flag size={15} />
                </button>
              </div>
            )}
          </div>

          {/* Stats */}
          <TeacherStatsBar teacher={teacher} t={t} />
        </div>
      </div>

      <ConfirmationModal
        open={isFollowModalOpen}
        onClose={() => setIsFollowModalOpen(false)}
        onConfirm={handleUnfollow}
        title={t?.profile?.teacherProfile?.unfollowTitle || "Bỏ theo dõi giảng viên"}
        message={
          t?.profile?.teacherProfile?.unfollowMessage?.replace(
            "{{name}}",
            fullName,
          ) || `Bạn có chắc chắn muốn bỏ theo dõi ${fullName}?`
        }
        cancelText={t?.profile?.personalInfo?.cancel || "Hủy"}
        confirmText={t?.profile?.teacherProfile?.unfollow || "Bỏ theo dõi"}
        confirmVariant="destructive"
        isPending={isFollowPending}
      />

      {isReportOpen && (
        <TeacherReportModalFallback
          isOpen={isReportOpen}
          onClose={() => setIsReportOpen(false)}
          teacherAccountId={teacherAccountId}
          teacherName={fullName}
        />
      )}

      {cropState && (
        <ImageCropModal
          image={cropState.file}
          isOpen={Boolean(cropState)}
          cropPreset={cropState.kind === "avatar" ? "avatar" : "banner"}
          aspect={cropState.kind === "avatar" ? undefined : 3}
          title={
            cropState.kind === "avatar"
              ? t?.profile?.personalInfo?.cropAvatarTitle ||
                "Cắt ảnh đại diện"
              : t?.profile?.personalInfo?.cropCoverTitle || "Cắt ảnh bìa"
          }
          onClose={() => setCropState(null)}
          onCropComplete={(croppedFile) => {
            const kind = cropState.kind
            setCropState(null)
            uploadOwnerImage(croppedFile, kind)
          }}
        />
      )}
    </>
  )
}

export default TeacherProfileHeader
