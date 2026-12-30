import React, { useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import { ExternalLink } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetInstructorProfileQuery,
  useGetLanguageRequestsQuery,
  useReplaceInstructorIntroVideoMutation,
  useRemoveInstructorIntroVideoMutation,
} from "@/store/api/instructorApi"
import { useGetInstructorBankAccountsQuery } from "@/features/bank-accounts/api/instructorBankAccountsApi"
import { useSettingsHeaderSlot } from "@/features/settings/context/SettingsHeaderContext"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import PersonalInfoCard from "@/features/user/components/instructor/approved/PersonalInfoCard"
import VerificationCard from "@/features/user/components/instructor/approved/VerificationCard"
import LanguagesCard from "@/features/user/components/instructor/approved/LanguagesCard"
import VideoCard from "@/features/user/components/instructor/approved/VideoCard"
import ChangeEmailDrawer from "@/features/user/components/instructor/approved/contact/ChangeEmailDrawer"
import ChangePhoneDrawer from "@/features/user/components/instructor/approved/contact/ChangePhoneDrawer"
import BankAccountDrawer from "@/features/user/components/instructor/approved/BankAccountDrawer"
import IdCardDrawer from "@/features/user/components/instructor/approved/IdCardDrawer"
import AddLanguageDrawer from "@/features/user/components/instructor/approved/AddLanguageDrawer"
import UpdateLanguageDrawer from "@/features/user/components/instructor/approved/UpdateLanguageDrawer"
import RequestDetailDrawer from "@/features/user/components/instructor/approved/RequestDetailDrawer"
import CompetencyCard from "@/features/user/components/instructor/approved/CompetencyCard"
import CompetencyDrawer from "@/features/user/components/instructor/approved/CompetencyDrawer"
import ProfileCompletionBar from "@/features/user/components/instructor/approved/ProfileCompletionBar"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { SETTINGS_PAGE_WIDE_COL } from "@/shared/constants/settingsTokens"
import { useGetInstructorCompetencyQuery } from "@/store/api/instructorApi"
import {
  fileNameFromUrl,
  normalizeLanguagesTeach,
  pick,
  requestStatus,
  safeParseArray,
} from "@/features/user/components/instructor/approved/utils"
import { toast } from "@/shared/utils/toastBridge"
import { parseApiError } from "@/shared/utils/apiError"

const VIDEO_MAX_BYTES = 50 * 1024 * 1024
const VIDEO_EXTENSIONS = ["mp4", "mov"]

const requestIdOf = (request) =>
  pick(request, "requestId", "RequestId", "id", "Id")

const videoExtensionOf = (name) => {
  const parts = String(name || "").toLowerCase().split(".")
  return parts.length > 1 ? parts.pop() : ""
}

/**
 * MP4/MOV are ISO base media files: every top-level box starts with a 4-byte
 * size followed by a 4-byte box type. Check the first box type is one of the
 * known container signatures so a renamed non-video file is rejected.
 */
const videoMagicOk = async (file) => {
  try {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    if (bytes.length < 8) return false
    const boxType = String.fromCharCode(...bytes.slice(4, 8))
    return ["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(boxType)
  } catch {
    return false
  }
}

const ApprovedProfilePage = () => {
  const { t } = useLanguage()
  const headerSlotEl = useSettingsHeaderSlot()
  const ins = t.profile?.instructor || {}
  const [contactDrawer, setContactDrawer] = useState(null)
  const [contactSession, setContactSession] = useState(0)
  const [bankDrawerOpen, setBankDrawerOpen] = useState(false)
  const [bankSession, setBankSession] = useState(0)
  const [idCardDrawerOpen, setIdCardDrawerOpen] = useState(false)
  const [idCardSession, setIdCardSession] = useState(0)
  const [idCardUpdated, setIdCardUpdated] = useState(false)
  const [addLanguageOpen, setAddLanguageOpen] = useState(false)
  const [addLanguageSession, setAddLanguageSession] = useState(0)
  const [updateLanguageTarget, setUpdateLanguageTarget] = useState(null)
  const [updateLanguageSession, setUpdateLanguageSession] = useState(0)
  const [viewRequestId, setViewRequestId] = useState(null)
  const [viewRequestSession, setViewRequestSession] = useState(0)
  const [viewerMedia, setViewerMedia] = useState(null)
  const [confirmRemoveVideo, setConfirmRemoveVideo] = useState(false)
  const [videoMeta, setVideoMeta] = useState(null)
  const [competencyDrawerOpen, setCompetencyDrawerOpen] = useState(false)
  const [competencySession, setCompetencySession] = useState(0)
  const videoInputRef = useRef(null)

  const [replaceIntroVideo] = useReplaceInstructorIntroVideoMutation()
  const [removeIntroVideo, { isLoading: isRemovingVideo }] =
    useRemoveInstructorIntroVideoMutation()

  const {
    data: instructorData,
    isLoading: isLoadingProfile,
    isError: isProfileError,
    refetch: refetchProfile,
  } = useGetInstructorProfileQuery()

  const {
    data: languageRequestsData,
    isLoading: isLoadingRequests,
    isError: isRequestsError,
    refetch: refetchRequests,
  } = useGetLanguageRequestsQuery()

  const { data: bankAccountsData } = useGetInstructorBankAccountsQuery()
  const { data: competencyData } = useGetInstructorCompetencyQuery()
  const { data: userProfileData } = useGetUserProfileQuery()

  const profile = useMemo(
    () => instructorData?.data || instructorData || null,
    [instructorData],
  )

  const requests = useMemo(() => {
    const raw = languageRequestsData?.data ?? languageRequestsData
    return Array.isArray(raw) ? raw : []
  }, [languageRequestsData])

  const currentCredentialUrl = useMemo(() => {
    const list = safeParseArray(
      profile?.credentialUrls ?? profile?.CredentialUrls,
    )
    return list[0] || null
  }, [profile])

  const bankAccount = useMemo(() => {
    const list = Array.isArray(bankAccountsData) ? bankAccountsData : []
    return list.find((account) => account.isDefault) || list[0] || null
  }, [bankAccountsData])

  const excludedLanguages = useMemo(() => {
    const names = new Set(
      normalizeLanguagesTeach(
        profile?.languagesTeach ?? profile?.LanguagesTeach,
      )
        .map((row) => row.language)
        .filter(Boolean),
    )
    for (const request of requests) {
      if (requestStatus(request) === "Pending") {
        const language = pick(request, "language", "Language")
        if (language) names.add(language)
      }
    }
    return Array.from(names)
  }, [profile, requests])

  const userProfile = userProfileData?.data ?? userProfileData ?? null
  const isEmailVerified = Boolean(
    userProfile?.isEmailVerified ??
      userProfile?.IsEmailVerified ??
      profile?.isEmailVerified ??
      profile?.IsEmailVerified ??
      false,
  )

  const isIdCardVerified = pick(profile, "isIdCardVerified", "IsIdCardVerified")
  const showIdCardUpdatedNote = idCardUpdated || isIdCardVerified === false
  const videoUrl = pick(profile, "introVideoUrl", "IntroVideoUrl")

  const publicSlug =
    competencyData?.slug ||
    competencyData?.data?.slug ||
    profile?.slug ||
    profile?.accountId ||
    profile?.id
  const publicProfileUrl = publicSlug
    ? `/explore/teachers/${publicSlug}`
    : "/explore/teachers"

  const completionItems = (() => {
    const hasText = (value) => Boolean(String(value ?? "").trim())
    const comp = competencyData?.data ?? competencyData ?? {}
    const hasListItems = (...values) =>
      values.some((value) => {
        if (!value) return false
        if (Array.isArray(value)) return value.length > 0
        if (typeof value === "string") return safeParseArray(value).length > 0
        return false
      })
    const methods = comp.teachingMethods ?? comp.TeachingMethods
    const tags = Array.isArray(methods)
      ? methods
      : (methods?.tags ?? methods?.Tags)
    const hasCompetencies =
      hasText(pick(comp, "headline", "Headline")) ||
      hasText(pick(comp, "teachingMotto", "TeachingMotto")) ||
      hasListItems(comp.education, comp.Education) ||
      hasListItems(comp.experience, comp.Experience) ||
      hasListItems(comp.certificates, comp.Certificates) ||
      hasListItems(tags)
    const scrollTo = (id) =>
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    const hasIdCardPhotos = Boolean(
      (profile?.idCardFrontUrl || profile?.IdCardFrontUrl) &&
        (profile?.idCardBackUrl || profile?.IdCardBackUrl),
    )

    return [
      {
        key: "introduction",
        label: ins.completionIntroduction || "Self-introduction",
        completed: hasText(profile?.introduction ?? profile?.Introduction),
        onAction: () => scrollTo("instructor-personal-info"),
      },
      {
        key: "bankAccount",
        label: ins.completionBankAccount || "Bank account",
        completed: Boolean(
          bankAccount?.accountNumber || bankAccount?.AccountNumber,
        ),
        onAction: () => handleChangeBank(),
      },
      {
        key: "idCard",
        label: ins.completionIdCard || "ID Card",
        completed: Boolean(isIdCardVerified || hasIdCardPhotos),
        onAction: () => handleUpdateIdCard(),
      },
      {
        key: "introVideo",
        label: ins.completionIntroVideo || "Intro video",
        completed: Boolean(videoUrl),
        onAction: () => scrollTo("instructor-video-card"),
      },
      {
        key: "competencies",
        label: ins.completionCompetencies || "Competencies & Certificates",
        completed: hasCompetencies,
        onAction: () => handleEditCompetency(),
      },
    ]
  })()

  const openContactDrawer = (which) => {
    setContactSession((session) => session + 1)
    setContactDrawer(which)
  }
  const handleChangeEmail = () => openContactDrawer("email")
  const handleChangePhone = () => openContactDrawer("phone")
  const handleChangeBank = () => {
    setBankSession((session) => session + 1)
    setBankDrawerOpen(true)
  }
  const handleUpdateIdCard = () => {
    setIdCardSession((session) => session + 1)
    setIdCardDrawerOpen(true)
  }
  const handleAddLanguage = () => {
    setAddLanguageSession((session) => session + 1)
    setAddLanguageOpen(true)
  }
  const handleUpdateLanguage = (live) => {
    if (!live) return
    setUpdateLanguageSession((session) => session + 1)
    setUpdateLanguageTarget(live)
  }
  const handleViewRequest = (request) => {
    const id = requestIdOf(request)
    if (!id) return
    setViewRequestSession((session) => session + 1)
    setViewRequestId(id)
  }
  const handleRequestDeleted = () => {
    setViewRequestId(null)
    refetchRequests()
  }
  const handlePlayVideo = () => {
    if (!videoUrl) return
    setViewerMedia({
      mediaUrl: videoUrl,
      mediaType: "Video",
      fileName: fileNameFromUrl(videoUrl),
    })
  }
  const handleReplaceVideo = () => videoInputRef.current?.click()
  const handleRemoveVideo = () => setConfirmRemoveVideo(true)
  const handleEditCompetency = () => {
    setCompetencySession((session) => session + 1)
    setCompetencyDrawerOpen(true)
  }

  const handleVideoFileChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!VIDEO_EXTENSIONS.includes(videoExtensionOf(file.name))) {
      toast.error(ins.approvedVideoTypeError || "Chỉ hỗ trợ tệp MP4 hoặc MOV.")
      return
    }
    if (file.size > VIDEO_MAX_BYTES) {
      toast.error(ins.approvedVideoSizeError || "Video phải nhỏ hơn 50MB.")
      return
    }
    if (!(await videoMagicOk(file))) {
      toast.error(ins.approvedVideoInvalidError || "Tệp video không hợp lệ.")
      return
    }

    const formData = new FormData()
    formData.append("Video", file)
    try {
      await replaceIntroVideo(formData).unwrap()
      setVideoMeta({ size: file.size, uploadedAt: new Date().toISOString() })
      toast.success(
        ins.approvedVideoReplaced || "Cập nhật video giới thiệu thành công",
      )
    } catch (err) {
      const { message } = parseApiError(err)
      toast.error(
        ins.approvedVideoError ||
          message ||
          "Không thể cập nhật video. Vui lòng thử lại.",
      )
    }
  }

  const handleConfirmRemoveVideo = async () => {
    try {
      await removeIntroVideo().unwrap()
      setVideoMeta(null)
      setConfirmRemoveVideo(false)
      toast.success(ins.approvedVideoRemoved || "Đã xóa video giới thiệu")
    } catch (err) {
      const { message } = parseApiError(err)
      toast.error(
        ins.approvedVideoError ||
          message ||
          "Không thể cập nhật video. Vui lòng thử lại.",
      )
    }
  }

  if (isLoadingProfile) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-cath-red-700 border-t-transparent" />
      </div>
    )
  }

  if (isProfileError && !profile) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-800/70 dark:bg-red-950/35 p-5">
          <h2 className="text-sm font-bold text-red-800 dark:text-red-200">
            {ins.loadErrorTitle || "Không tải được hồ sơ giáo viên"}
          </h2>
          <p className="mt-1 text-sm text-red-700 dark:text-red-300">
            {ins.loadErrorDesc || "Vui lòng kiểm tra kết nối và thử lại."}
          </p>
          <button
            type="button"
            onClick={() => refetchProfile()}
            className="mt-3 rounded-lg bg-[#990011] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#7a000e]"
          >
            {ins.retry || "Thử lại"}
          </button>
        </div>
      </div>
    )
  }

  const publicProfileLink = (
    <Link
      to={publicProfileUrl}
      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 rounded-lg border border-[#E2E2E2] bg-white px-4 text-sm font-medium text-[#111827] transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-white dark:hover:bg-[#2A2A2A]"
    >
      <span>{ins.viewPublicProfile || "View Public Profile"}</span>
      <ExternalLink size={15} aria-hidden="true" />
    </Link>
  )

  return (
    <div className={`${SETTINGS_PAGE_WIDE_COL} flex flex-col gap-4`}>
      {headerSlotEl ? (
        createPortal(publicProfileLink, headerSlotEl)
      ) : (
        <div className="flex justify-end">{publicProfileLink}</div>
      )}

      <ProfileCompletionBar items={completionItems} t={t} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[480fr_757fr] [&>*]:min-w-0">
        <div id="instructor-personal-info" className="min-w-0 scroll-mt-4">
          <PersonalInfoCard profile={profile} t={t} />
        </div>
        <VerificationCard
          profile={profile}
          bankAccount={bankAccount}
          t={t}
          isEmailVerified={isEmailVerified}
          onChangeEmail={handleChangeEmail}
          onChangePhone={handleChangePhone}
          onChangeBank={handleChangeBank}
          onUpdateIdCard={handleUpdateIdCard}
          onPreviewImage={(media) => setViewerMedia(media)}
          showIdCardUpdated={showIdCardUpdatedNote}
        />
      </div>

      <LanguagesCard
        languagesTeach={profile?.languagesTeach ?? profile?.LanguagesTeach}
        requests={requests}
        currentCredentialUrl={currentCredentialUrl}
        t={t}
        isLoading={isLoadingRequests}
        isError={isRequestsError}
        onRetry={refetchRequests}
        onAddLanguage={handleAddLanguage}
        onUpdateLanguage={handleUpdateLanguage}
        onViewRequest={handleViewRequest}
      />

      <div id="instructor-video-card" className="min-w-0 scroll-mt-4">
        <VideoCard
          profile={profile}
          t={t}
          videoMeta={videoMeta}
          onPlay={handlePlayVideo}
          onReplace={handleReplaceVideo}
          onRemove={handleRemoveVideo}
        />
      </div>

      <CompetencyCard
        competencyData={competencyData}
        t={t}
        onEdit={handleEditCompetency}
      />

      <CompetencyDrawer
        key={`competency-${competencySession}`}
        open={competencyDrawerOpen}
        onClose={() => setCompetencyDrawerOpen(false)}
        competencyData={competencyData}
        t={t}
      />

      <ChangeEmailDrawer
        key={`email-${contactSession}`}
        open={contactDrawer === "email"}
        onClose={() => setContactDrawer(null)}
        currentEmail={pick(profile, "email", "Email")}
        t={t}
      />
      <ChangePhoneDrawer
        key={`phone-${contactSession}`}
        open={contactDrawer === "phone"}
        onClose={() => setContactDrawer(null)}
        currentPhone={pick(profile, "phoneNumber", "PhoneNumber")}
        t={t}
      />
      <BankAccountDrawer
        key={`bank-${bankSession}`}
        open={bankDrawerOpen}
        onClose={() => setBankDrawerOpen(false)}
        currentBank={bankAccount}
        currentPhone={pick(profile, "phoneNumber", "PhoneNumber")}
        currentEmail={pick(profile, "email", "Email")}
        t={t}
      />
      <IdCardDrawer
        key={`id-card-${idCardSession}`}
        open={idCardDrawerOpen}
        onClose={() => setIdCardDrawerOpen(false)}
        currentFrontUrl={pick(profile, "idCardFrontUrl", "IdCardFrontUrl")}
        currentBackUrl={pick(profile, "idCardBackUrl", "IdCardBackUrl")}
        onUpdated={() => setIdCardUpdated(true)}
        t={t}
      />
      <AddLanguageDrawer
        key={`add-language-${addLanguageSession}`}
        open={addLanguageOpen}
        onClose={() => setAddLanguageOpen(false)}
        excludedLanguages={excludedLanguages}
        t={t}
      />
      <UpdateLanguageDrawer
        key={`update-language-${updateLanguageSession}`}
        open={Boolean(updateLanguageTarget)}
        onClose={() => setUpdateLanguageTarget(null)}
        language={updateLanguageTarget?.language}
        currentLevel={updateLanguageTarget?.level}
        currentCredentialUrl={
          updateLanguageTarget
            ? updateLanguageTarget.credentialUrl || currentCredentialUrl || null
            : null
        }
        t={t}
      />
      <RequestDetailDrawer
        key={`request-detail-${viewRequestSession}`}
        open={Boolean(viewRequestId)}
        onClose={() => setViewRequestId(null)}
        requestId={viewRequestId}
        request={
          requests.find((request) => requestIdOf(request) === viewRequestId) ||
          null
        }
        onDeleted={handleRequestDeleted}
        t={t}
      />

      <input
        ref={videoInputRef}
        type="file"
        accept=".mp4,.mov,video/mp4,video/quicktime"
        className="hidden"
        onChange={handleVideoFileChange}
      />

      <ConfirmationModal
        open={confirmRemoveVideo}
        onClose={() => setConfirmRemoveVideo(false)}
        onConfirm={handleConfirmRemoveVideo}
        title={ins.approvedDeleteVideoTitle || "Xóa video giới thiệu"}
        message={
          ins.approvedDeleteVideoMessage ||
          "Bạn có chắc chắn muốn xóa video giới thiệu bản thân không? Hành động này không thể hoàn tác."
        }
        cancelText={ins.approvedCancelEdit || "Hủy"}
        confirmText={ins.approvedDeleteVideoConfirm || "Xóa"}
        isPending={isRemovingVideo}
      />

      {viewerMedia && (
        <MediaViewerModal
          media={viewerMedia}
          onClose={() => setViewerMedia(null)}
        />
      )}
    </div>
  )
}

export default ApprovedProfilePage
