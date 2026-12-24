import React, { useRef, useState } from "react"
import toast from "react-hot-toast"
import { Camera, Loader2 } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import ImageCropModal from "@/shared/components/ui/ImageCropModal"
import { useUpdateAvatarMutation } from "@/store/api/userApi"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { safeSetLiveKitMetadata } from "@/features/video-call/utils/livekitMetadataUtils"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import {
  SETTINGS_ACTION_BUTTON_CLASS,
  SETTINGS_CARD_CLASS,
} from "@/shared/constants/settingsTokens"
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
  const personalInfoText = t.profile?.personalInfo || {}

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
          ? personalInfoText.avatarSizeLimit ||
              "Kích thước ảnh không được vượt quá 5MB"
          : personalInfoText.invalidImageFormat ||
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
          personalInfoText.updatingAvatar || "Đang cập nhật...",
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
          personalInfoText.updateAvatarSuccess ||
            "Cập nhật ảnh đại diện thành công",
          { id: "avatar-update" },
        )
      } catch (error) {
        toast.error(
          personalInfoText.updateAvatarError ||
            "Không thể cập nhật ảnh đại diện",
          { id: "avatar-update" },
        )
        console.error(error)
      }
    })
  }

  return (
    <section className={`${SETTINGS_CARD_CLASS} w-full p-5 sm:p-6`}>
      <h2 className="text-base sm:text-lg font-semibold text-[#101828] dark:text-white mb-4">
        {personalInfoText.avatarTitle || "Ảnh đại diện"}
      </h2>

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
              <p className="text-base font-semibold text-[#101828] dark:text-white truncate">
                {displayName}
              </p>
              {handle && (
                <p className="text-sm text-[#475467] dark:text-neutral-300 truncate">
                  @{handle}
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 w-full sm:w-auto flex flex-col items-center sm:items-end text-center sm:text-right gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUpdatingAvatar}
              className={`${SETTINGS_ACTION_BUTTON_CLASS} w-full sm:w-auto`}
            >
              {isUpdatingAvatar ? (
                <Loader2
                  size={15}
                  aria-hidden="true"
                  className="shrink-0 animate-spin"
                />
              ) : (
                <Camera size={15} aria-hidden="true" className="shrink-0" />
              )}
              <span>
                {isUpdatingAvatar
                  ? personalInfoText.updatingAvatar || "Đang cập nhật..."
                  : personalInfoText.changeAvatar || "Đổi ảnh đại diện"}
              </span>
            </button>
            <p className="text-xs text-[#475467] dark:text-neutral-300">
              {personalInfoText.avatarHint ||
                "PNG, JPG hoặc WebP. Tối đa 5MB."}
            </p>
          </div>
      </div>

      {isCropOpen && fileToCrop && (
        <ImageCropModal
          isOpen={isCropOpen}
          image={fileToCrop}
          cropPreset="avatar"
          title={
            personalInfoText.cropAvatarTitle ||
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
    </section>
  )
}

export default AccountAvatarSection
