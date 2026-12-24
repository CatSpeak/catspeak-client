import React, { useEffect, useMemo } from "react"
import { Upload, Edit2 } from "lucide-react"
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"

/**
 * Resolves a preview URL for an upload field without leaking ObjectURLs.
 * - File/Blob: creates an ObjectURL in an effect and revokes it on cleanup
 *   (unmount or when the file changes).
 * - string: sanitized via getSafeHttpUrlOrRelative; unsafe values yield "".
 */
const useFilePreviewUrl = (fileData) => {
  const isBlob = typeof Blob !== "undefined" && fileData instanceof Blob
  const objectUrl = useMemo(
    () => (isBlob ? URL.createObjectURL(fileData) : ""),
    [fileData, isBlob],
  )

  useEffect(
    () => () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    },
    [objectUrl],
  )

  const safeStringUrl =
    typeof fileData === "string"
      ? getSafeHttpUrlOrRelative(fileData) || ""
      : ""

  return objectUrl || safeStringUrl
}

const IdentityUploadBox = ({
  fieldName,
  inputId,
  label,
  fileData,
  errorText,
  readOnly,
  onEdit,
  ins,
}) => {
  const previewUrl = useFilePreviewUrl(fileData)
  const ariaLabel =
    fieldName === "idFront"
      ? ins.uploadIdFrontAria || `Tải lên ${label}`
      : ins.uploadIdBackAria || `Tải lên ${label}`
  const hasFile = Boolean(fileData)

  return (
    <div id={`field-${fieldName}File`} className="flex flex-col gap-1.5 w-full max-w-[220px]">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-[#344054] dark:text-neutral-200 cursor-pointer"
      >
        {label}
      </label>
      <button
        type="button"
        id={inputId}
        onClick={() => !readOnly && onEdit(fieldName)}
        disabled={readOnly}
        aria-label={ariaLabel}
        className={`relative flex flex-col items-center justify-center w-full min-h-[44px] aspect-[4/3] bg-white dark:bg-[#1A1A1A] rounded-xl overflow-hidden group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/20 dark:focus-visible:ring-red-400/25 disabled:cursor-default ${
          hasFile
            ? "border border-solid border-border dark:border-[#3F3F3F] shadow-sm"
            : `border-2 border-dashed ${
                errorText
                  ? "border-red-500 bg-red-50/10 dark:bg-rose-950/20"
                  : "border-gray-300 dark:border-[#3F3F3F]"
              }`
        } ${
          !readOnly
            ? "cursor-pointer hover:border-red-300 dark:hover:border-red-500 hover:bg-red-50/10 dark:hover:bg-rose-950/20 transition-colors"
            : ""
        }`}
      >
        {previewUrl ? (
          <>
            <img src={previewUrl} alt={label} className="w-full h-full object-cover" />
            {!readOnly && (
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all duration-200">
                <Edit2 className="w-8 h-8 text-white drop-shadow-md" aria-hidden="true" />
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 px-3 text-center">
            <Upload
              className="w-6 h-6 text-gray-400 group-hover:text-red-500 transition-colors"
              aria-hidden="true"
            />
            <span className="text-[13px] font-medium text-gray-500 dark:text-neutral-300 group-hover:text-red-500 transition-colors">
              {hasFile
                ? ins.replacePhoto || "Thay ảnh"
                : ins.uploadPhoto || "Tải ảnh lên"}
            </span>
          </div>
        )}
      </button>
      {errorText && <p className="text-xs text-red-500 mt-1">{errorText}</p>}
    </div>
  )
}

const InstructorIdentity = ({ formData, onEdit, readOnly = false, errors = {}, t }) => {
  const ins = t.profile?.instructor || {}

  return (
    <div
      className={`${SETTINGS_CARD_CLASS} flex flex-col gap-4 p-4 h-full min-h-[320px] text-foreground dark:text-white`}
    >
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">
        {ins.idCard || "Căn cước công dân"}
      </h2>

      <div className="flex flex-wrap gap-4">
        <IdentityUploadBox
          fieldName="idFront"
          inputId="instructor-id-front"
          label={ins.idFront || "Mặt trước"}
          fileData={formData.idFrontFile}
          errorText={errors.idFrontFile}
          readOnly={readOnly}
          onEdit={onEdit}
          ins={ins}
        />
        <IdentityUploadBox
          fieldName="idBack"
          inputId="instructor-id-back"
          label={ins.idBack || "Mặt sau"}
          fileData={formData.idBackFile}
          errorText={errors.idBackFile}
          readOnly={readOnly}
          onEdit={onEdit}
          ins={ins}
        />
      </div>

      <p className="text-[11px] text-gray-400 dark:text-neutral-400">
        {ins.idWarning || "Sau khi xác nhận và gửi thông tin, thông tin nhận dạng của bạn không thể thay đổi!"}
      </p>
    </div>
  )
}

export default InstructorIdentity
