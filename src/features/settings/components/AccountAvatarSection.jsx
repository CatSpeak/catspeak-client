import React, { useRef, useState } from "react"
import toast from "react-hot-toast"
import { Camera } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import FluentCard from "@/shared/components/ui/FluentCard"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import ImageCropModal from "@/shared/components/ui/ImageCropModal"
import { useUpdateAvatarMutation } from "@/store/api/userApi"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { safeSetLiveKitMetadata } from "@/features/video-call/utils/livekitMetadataUtils"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import {
  SAFE_RASTER_IMAGE_EXTENSIONS,
  SAFE_RASTER_IMAGE_MIME_TYPES,
  validateUploadFile,
} from "@/shared/utils/fileValidation"
import {
  getUserAvatarUrl,
  getUserDisplayName,
  getUserHandle,
} from "@/shared/utils/userIdentity"

const MAX_IMAGE_SIZE = 5 * 1024 * 1024

const extractAvatarUrl = (res) => {
  if (!res) return null
  if (typeof res === "string") return res
  const data = res?.data ?? res
  if (!data) return null
  if (typeof data === "string") return data
  return (
    data?.avatarImageUrl ||
    data?.AvatarImageUrl ||
    data?.avatarUrl ||
    data?.AvatarUrl ||
    null
  )
}

const AccountAvatarSection = ({ profile, user, t = {} }) => {
  const source = profile ?? user ?? {}
  const displayName = getUserDisplayName(source, "User")
  const handle = getUserHandle(source)
  const avatarUrl = getUserAvatarUrl(source)

  const [fileToCrop, setFileToCrop] = useState(null)
  const [isCropOpen, setIsCropOpen] = useState(false)
  const fileInputRef = useRef(null)
  const { runLocked } = useSubmitLock()
  const [updateAvatar, { isLoading: isUpdatingAvatar }] =
    useUpdateAvatarMutation()

  let localParticipant = null
  try {
    const callCtx = useGlobalVideoCall()
    localParticipant = callCtx?.localParticipant ?? null
  } catch {
    localParticipant = null
  }

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const validation = validateUploadFile(file, {
      allowedExtensions: SAFE_RASTER_IMAGE_EXTENSIONS,
      allowedMimeTypes: SAFE_RASTER_IMAGE_MIME_TYPES,
      maxBytes: MAX_IMAGE_SIZE,
    })

    if (!validation.valid) {
      toast.error(
        validation.reason === "size"
          ? t.profile?.personalInfo?.avatarSizeLimit ||
              "Kích thước ảnh không được vượt quá 5MB"
          : t.profile?.personalInfo?.invalidImageFormat ||
              "Vui lòng chọn tệp hình ảnh hợp lệ",
      )
      if (fileInputRef.current) fileInputRef.current.value = ""
      return
    }

    setFileToCrop(file)
    setIsCropOpen(true)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleCropComplete = async (croppedFile) => {
    if (!croppedFile) return

    await runLocked(async () => {
      const avatarData = new FormData()
      avatarData.append("file", croppedFile)

      try {
        toast.loading(
          t.profile?.personalInfo?.updatingAvatar || "Đang cập nhật...",
          { id: "avatar-update" },
        )
        const res = await updateAvatar(avatarData).unwrap()
        const newAvatarUrl = extractAvatarUrl(res)

        if (
          localParticipant &&
          newAvatarUrl &&
          typeof newAvatarUrl === "string"
        ) {
          await safeSetLiveKitMetadata(localParticipant, {
            avatarImageUrl: newAvatarUrl,
          })
        }

        toast.success(
          t.profile?.personalInfo?.updateAvatarSuccess ||
            "Cập nhật ảnh đại diện thành công",
          { id: "avatar-update" },
        )
      } catch (error) {
        toast.error(
          t.profile?.personalInfo?.updateAvatarError ||
            "Không thể cập nhật ảnh đại diện",
          { id: "avatar-update" },
        )
        console.error(error)
      }
    })
  }

  return (
    <div>
      <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
        {t.profile?.personalInfo?.avatarTitle || "Ảnh đại diện"}
      </h2>

      <FluentCard className="w-full p-4 border-border rounded-xl">
        <div className="flex flex-col items-center text-center gap-4 sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-4 min-w-0">
            <Avatar
              size={64}
              src={avatarUrl}
              name={displayName}
              alt={displayName}
              clickable={false}
              hoverScale={false}
            />

            <div className="min-w-0 flex flex-col">
              <p className="text-base truncate">{displayName}</p>
              {handle && (
                <p className="text-sm text-secondary truncate">@{handle}</p>
              )}
            </div>
          </div>

          <div className="shrink-0 w-full sm:w-auto flex flex-col items-end">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />
            <PillButton
              type="button"
              variant="outline"
              startIcon={<Camera />}
              onClick={() => fileInputRef.current?.click()}
              disabled={isUpdatingAvatar}
              loading={isUpdatingAvatar}
              loadingText={
                t.profile?.personalInfo?.updatingAvatar || "Đang cập nhật..."
              }
              className="w-full sm:w-auto"
            >
              {t.profile?.personalInfo?.changeAvatar || "Đổi ảnh đại diện"}
            </PillButton>
            <p className="pt-1 text-xs text-secondary">
              {t.profile?.personalInfo?.avatarHint ||
                "PNG, JPG hoặc WebP. Tối đa 5MB."}
            </p>
          </div>
        </div>
      </FluentCard>

      {isCropOpen && fileToCrop && (
        <ImageCropModal
          isOpen={isCropOpen}
          image={fileToCrop}
          cropPreset="avatar"
          title={
            t.profile?.personalInfo?.cropAvatarTitle ||
            t.imageCrop?.title ||
            "Cắt ảnh đại diện"
          }
          onClose={() => {
            setIsCropOpen(false)
            setFileToCrop(null)
          }}
          onCropComplete={(croppedFile) => {
            handleCropComplete(croppedFile)
            setIsCropOpen(false)
            setFileToCrop(null)
          }}
        />
      )}
    </div>
  )
}

export default AccountAvatarSection
