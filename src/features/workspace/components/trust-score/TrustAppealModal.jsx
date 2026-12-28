import React, { useId, useRef, useState } from "react"
import { AlertCircle, FileText, Loader2, Paperclip, Trash2, Upload } from "lucide-react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useSubmitTeacherTrustAppealMutation } from "@/store/api/teacherTrustApi"

const MAX_FILES = 3
const MAX_FILE_SIZE_MB = 5
const MAX_FILE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".webp"]
const MIN_REASON_LEN = 10
const MAX_REASON_LEN = 2000

const interpolate = (template, vars = {}) => {
  if (typeof template !== "string") return ""
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{{${key}}}`, String(value ?? "")),
    template,
  )
}

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB"
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const hasAllowedExtension = (fileName) => {
  const lower = String(fileName || "").toLowerCase()
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

const mapSubmitError = (err, errorsCopy = {}) => {
  const status = err?.status ?? err?.originalStatus
  if (status === 409) return errorsCopy.duplicate
  if (status === 413) return errorsCopy.payloadTooLarge
  if (status === 422) {
    const code = String(
      err?.data?.errorCode || err?.data?.code || "",
    ).toUpperCase()
    if (code === "FILE_TOO_LARGE") return errorsCopy.fileTooLarge
    if (code === "UNSUPPORTED_FILE_TYPE") return errorsCopy.unsupportedFile
    return errorsCopy.validation
  }
  if (status === 404) return errorsCopy.notFound
  if (status === 400) return errorsCopy.validation
  return errorsCopy.generic
}

const TrustAppealFormModal = ({ historyItem, onClose, onSubmitted, copy, appealsCopy }) => {
  const [submitAppeal, { isLoading: isSubmitting }] =
    useSubmitTeacherTrustAppealMutation()

  const [reason, setReason] = useState("")
  const [files, setFiles] = useState([])
  const [validationError, setValidationError] = useState("")
  const [submitError, setSubmitError] = useState("")

  const fileInputRef = useRef(null)
  const reasonId = useId()
  const fileInputId = useId()

  const trimmedReason = reason.trim()
  const sourceTypeLabel =
    appealsCopy.sourceTypes?.[historyItem?.triggerSourceType] ||
    historyItem?.triggerSourceType ||
    "—"
  const sourceSummary = historyItem?.triggerSourceId
    ? `${sourceTypeLabel} #${historyItem.triggerSourceId}`
    : sourceTypeLabel

  const handleFileSelect = (event) => {
    const picked = Array.from(event.target.files || [])
    event.target.value = ""
    if (picked.length === 0) return

    setValidationError("")
    setSubmitError("")

    const nextFiles = [...files]
    for (const file of picked) {
      if (!hasAllowedExtension(file.name)) {
        setValidationError(copy.fileTypeError || copy.errors?.unsupportedFile)
        return
      }
      if (file.size > MAX_FILE_BYTES) {
        setValidationError(
          interpolate(copy.fileSizeError || "{{maxSize}} MB", {
            maxSize: MAX_FILE_SIZE_MB,
          }),
        )
        return
      }
      if (nextFiles.length >= MAX_FILES) {
        setValidationError(
          interpolate(copy.maxFilesError || "Max {{max}}", {
            max: MAX_FILES,
          }),
        )
        return
      }
      nextFiles.push(file)
    }

    setFiles(nextFiles)
  }

  const handleRemoveFile = (indexToRemove) => {
    setValidationError("")
    setFiles((prev) => prev.filter((_, index) => index !== indexToRemove))
  }

  const handleSubmit = async (event) => {
    event?.preventDefault()
    setValidationError("")
    setSubmitError("")

    if (trimmedReason.length < MIN_REASON_LEN) {
      setValidationError(
        interpolate(copy.reasonMinError || "Min {{min}}", {
          min: MIN_REASON_LEN,
        }),
      )
      return
    }
    if (trimmedReason.length > MAX_REASON_LEN) {
      setValidationError(
        interpolate(copy.reasonMaxError || "Max {{max}}", {
          max: MAX_REASON_LEN,
        }),
      )
      return
    }
    if (files.length > MAX_FILES) {
      setValidationError(
        interpolate(copy.maxFilesError || "Max {{max}}", {
          max: MAX_FILES,
        }),
      )
      return
    }

    const formData = new FormData()
    if (historyItem?.id !== undefined && historyItem?.id !== null) {
      formData.append("scoreHistoryId", String(historyItem.id))
    }
    formData.append(
      "triggerSourceType",
      String(historyItem?.triggerSourceType || ""),
    )
    formData.append(
      "triggerSourceId",
      String(historyItem?.triggerSourceId || ""),
    )
    formData.append("reason", trimmedReason)
    files.forEach((file) => {
      formData.append("evidenceFiles", file)
    })

    try {
      const result = await submitAppeal(formData).unwrap()
      toast.success(copy.successTitle || "Appeal submitted")
      onSubmitted?.(result)
      onClose?.()
    } catch (err) {
      setSubmitError(
        mapSubmitError(err, copy.errors) || copy.errors?.generic || "",
      )
    }
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!isSubmitting) onClose?.()
      }}
      title={copy.title}
      description={copy.subtitle}
      className="max-w-lg"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-gray-200 bg-white px-4 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 dark:border-[#3A3A3A] dark:bg-[#242424] dark:text-white dark:hover:bg-[#303030] motion-reduce:transition-none"
          >
            {copy.cancel}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cath-red-600 px-5 text-xs font-semibold text-white hover:bg-cath-red-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A] motion-reduce:transition-none"
          >
            {isSubmitting && (
              <Loader2
                size={14}
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            )}
            <span>{isSubmitting ? copy.submitting : copy.submit}</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1">
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-[#2E2E2E] dark:bg-[#222222]">
          <span className="text-[11px] font-semibold text-gray-500 dark:text-neutral-400">
            {copy.sourceLabel}
          </span>
          <p className="mt-0.5 text-xs font-bold text-gray-900 dark:text-white">
            {sourceSummary}
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor={reasonId}
              className="text-xs font-semibold text-gray-800 dark:text-neutral-100"
            >
              {copy.reasonLabel}
            </label>
            <span
              className={`text-[11px] font-medium tabular-nums ${
                trimmedReason.length > MAX_REASON_LEN
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-gray-500 dark:text-neutral-400"
              }`}
            >
              {trimmedReason.length} / {MAX_REASON_LEN}
            </span>
          </div>
          <textarea
            id={reasonId}
            data-autofocus="true"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              if (validationError) setValidationError("")
            }}
            placeholder={copy.reasonPlaceholder}
            maxLength={MAX_REASON_LEN}
            disabled={isSubmitting}
            className="min-h-[120px] w-full rounded-xl border border-gray-200 bg-white p-3 text-xs leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-cath-red-600 focus:outline-none focus:ring-2 focus:ring-cath-red-600/20 disabled:opacity-60 dark:border-[#3A3A3A] dark:bg-[#242424] dark:text-white dark:placeholder:text-neutral-500"
          />
          {copy.reasonHint && (
            <p className="mt-1 text-[11px] text-gray-500 dark:text-neutral-400">
              {copy.reasonHint}
            </p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={fileInputId}
              className="text-xs font-semibold text-gray-800 dark:text-neutral-100"
            >
              {copy.evidenceLabel}
            </label>
            {files.length > 0 && (
              <span className="text-[11px] font-medium text-gray-500 dark:text-neutral-400">
                {interpolate(copy.fileCount || "{{count}}", {
                  count: files.length,
                })}
              </span>
            )}
          </div>
          {copy.evidenceHint && (
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-neutral-400">
              {copy.evidenceHint}
            </p>
          )}

          <div className="mt-2">
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleFileSelect}
              disabled={isSubmitting || files.length >= MAX_FILES}
              className="sr-only"
            />
            <button
              type="button"
              disabled={isSubmitting || files.length >= MAX_FILES}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 bg-gray-50/70 px-4 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 dark:border-[#444444] dark:bg-[#222222] dark:text-neutral-200 dark:hover:bg-[#2C2C2C] motion-reduce:transition-none"
            >
              <Upload size={14} aria-hidden="true" />
              <span>{copy.addFiles}</span>
            </button>
          </div>

          {files.length > 0 && (
            <ul className="mt-2.5 space-y-2">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${file.size}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-1.5 dark:border-[#333333] dark:bg-[#222222]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {file.type === "application/pdf" ? (
                      <FileText
                        size={15}
                        aria-hidden="true"
                        className="shrink-0 text-cath-red-600 dark:text-[#FF6B6B]"
                      />
                    ) : (
                      <Paperclip
                        size={15}
                        aria-hidden="true"
                        className="shrink-0 text-gray-500 dark:text-neutral-400"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-gray-900 dark:text-white">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-neutral-400 tabular-nums">
                        {formatBytes(file.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={copy.removeFile}
                    disabled={isSubmitting}
                    onClick={() => handleRemoveFile(index)}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-600 dark:text-neutral-400 dark:hover:bg-[#303030] dark:hover:text-rose-400"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {(validationError || submitError) && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{validationError || submitError}</span>
          </div>
        )}
      </form>
    </Modal>
  )
}

const TrustAppealModal = ({ open, historyItem, onClose, onSubmitted, ts }) => {
  const { t } = useLanguage()
  const rootCopy = ts || t?.trustScore || {}
  if (!open) return null

  return (
    <TrustAppealFormModal
      key={String(historyItem?.id ?? historyItem?.triggerSourceId ?? "appeal")}
      historyItem={historyItem}
      onClose={onClose}
      onSubmitted={onSubmitted}
      copy={rootCopy.appealModal || {}}
      appealsCopy={rootCopy.appeals || {}}
    />
  )
}

export default TrustAppealModal
