import { useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  Presentation,
  RefreshCw,
  Upload,
  X,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  PRESENTATION_ALLOWED_EXTENSIONS,
  PRESENTATION_DECK_STATUS,
  PRESENTATION_MAX_FILE_BYTES,
  PRESENTATION_SOURCE_TYPE,
  extractPresentationErrorCode,
  useGetPresentableClassMaterialsQuery,
  useGetPresentablePersonalMaterialsQuery,
} from "@/store/api/presentationApi"

const ALLOWED_ACCEPT_ATTR = PRESENTATION_ALLOWED_EXTENSIONS.join(",")
const BYTES_PER_MB = 1024 * 1024

const resolvePresentationErrorMessage = (error, copy) => {
  if (!error) return null
  if (typeof error === "string") return error

  const normalizedCode = String(extractPresentationErrorCode(error) || "").trim().toUpperCase()
  const uploadCopy = copy.upload ?? {}
  const errorCopy = copy.errors ?? {}
  const tooLarge = uploadCopy.fileTooLarge || "File exceeds 50 MB limit."
  const invalidType = uploadCopy.invalidFileType || "Only PDF, PPTX, and PPT files are supported."
  const corrupted = uploadCopy.corruptedFile || "The file appears corrupted or unreadable."
  const passwordProtected = uploadCopy.passwordProtected || "Password-protected files are not supported."
  const pageLimit = uploadCopy.pageLimitExceeded || "Presentation exceeds the 100-page limit."
  const timeout = uploadCopy.conversionTimeout || "Slide conversion timed out. Please try again."
  const forbidden = errorCopy.forbidden || "You do not have permission to present."
  const conflict = errorCopy.conflict || "Another presentation or share is currently active."
  const notFound = errorCopy.notFound || "Presentation or material was not found."

  const codeMap = {
    FILE_TOO_LARGE: tooLarge,
    PAYLOAD_TOO_LARGE: tooLarge,
    413: tooLarge,
    INVALID_FILE_TYPE: invalidType,
    UNSUPPORTED_FILE_TYPE: invalidType,
    UNSUPPORTED_MEDIA_TYPE: invalidType,
    CORRUPTED_FILE: corrupted,
    INVALID_DOCUMENT: corrupted,
    PASSWORD_PROTECTED: passwordProtected,
    ENCRYPTED_FILE: passwordProtected,
    PAGE_LIMIT_EXCEEDED: pageLimit,
    TOO_MANY_PAGES: pageLimit,
    CONVERSION_FAILED: uploadCopy.conversionFailed || "Could not convert presentation slides.",
    CONVERSION_TIMEOUT: timeout,
    TIMEOUT: timeout,
    FORBIDDEN: forbidden,
    403: forbidden,
    CONFLICT: conflict,
    409: conflict,
    NOT_FOUND: notFound,
    404: notFound,
  }

  if (normalizedCode && codeMap[normalizedCode]) return codeMap[normalizedCode]
  if (error?.status && codeMap[error.status]) return codeMap[error.status]
  return errorCopy.generic || "Something went wrong. Please try again."
}

const normalizeMaterialList = (response) => {
  const payload = response?.data ?? response
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.materials)) return payload.materials
  return []
}

const hasAllowedExtension = (name) =>
  PRESENTATION_ALLOWED_EXTENSIONS.some((ext) => String(name || "").toLowerCase().endsWith(ext))

const formatFileSizeMb = (bytes) => {
  const value = Number(bytes)
  return Number.isFinite(value) && value > 0 ? `${(value / BYTES_PER_MB).toFixed(1)} MB` : null
}

const MaterialListPanel = ({
  items,
  isLoading,
  isError,
  onRetry,
  emptyLabel,
  sourceType,
  preparingId,
  isBusy,
  onSelect,
  copy,
}) => {
  const materialsCopy = copy.materials ?? {}

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500 dark:text-neutral-400">
        <Loader2 className="h-6 w-6 animate-spin text-cath-red-700 dark:text-red-400" />
        <span className="text-sm font-medium">{materialsCopy.loading || "Loading materials..."}</span>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50/70 px-4 py-8 text-center dark:border-red-500/30 dark:bg-red-950/20">
        <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
        <p className="text-sm text-red-700 dark:text-red-300">{copy.errors?.generic || "Could not load materials."}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/15 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
        >
          <RefreshCw size={15} />
          <span>{materialsCopy.retryButton || "Retry"}</span>
        </button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-12 text-center text-slate-500 dark:border-white/15 dark:text-neutral-400">
        <FolderOpen className="h-8 w-8 opacity-60" />
        <p className="text-sm">{emptyLabel}</p>
      </div>
    )
  }

  return (
    <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
      {items.map((item) => {
        const materialId = item?.materialId ?? item?.id
        const rawDeckId = item?.deckId ?? item?.presentationDeckId ?? null
        const title = item?.title || item?.name || item?.fileName || item?.originalFileName || `#${materialId}`
        const pageCount = item?.pageCount ?? null
        const sizeLabel = formatFileSizeMb(item?.fileSizeBytes ?? item?.fileSize)
        const isCached = Boolean(
          rawDeckId &&
            (item?.deckStatus === PRESENTATION_DECK_STATUS.READY ||
              item?.deckStatus === "Ready" ||
              item?.isDeckReady === true),
        )
        const deckId = isCached ? rawDeckId : null
        const isPreparingItem = preparingId !== null && String(preparingId) === String(materialId)
        const slideCountLabel = pageCount
          ? materialsCopy.slidesUnit
            ? materialsCopy.slidesUnit.replaceAll("{{count}}", () => String(pageCount))
            : `${pageCount} slides`
          : null
        const cachedReadyLabel = materialsCopy.cachedReady
          ? materialsCopy.cachedReady.replaceAll("{{count}}", () => String(pageCount ?? 0))
          : "Ready"

        return (
          <li
            key={String(materialId)}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cath-red-50 text-cath-red-700 dark:bg-red-500/15 dark:text-red-300">
                <FileText size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-neutral-100">{title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
                  {(!isCached || !materialsCopy.cachedReady) && slideCountLabel ? (
                    <span>{slideCountLabel}</span>
                  ) : null}
                  {sizeLabel ? <span>{sizeLabel}</span> : null}
                  {isCached && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      <CheckCircle2 size={12} />
                      <span>{cachedReadyLabel}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                onSelect({
                  sourceType,
                  materialId,
                  deckId,
                  deckReady: isCached,
                  deckStatus: item?.deckStatus ?? null,
                  title,
                  pageCount,
                })
              }
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-cath-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-600 dark:hover:bg-red-500"
            >
              {isPreparingItem ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>{materialsCopy.preparing || "Preparing..."}</span>
                </>
              ) : (
                <span>{materialsCopy.presentButton || "Present"}</span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const PresentationPickerModal = ({
  isOpen,
  onClose,
  classId = null,
  isClassRoom = false,
  isTeacher = false,
  isUploading = false,
  isPreparing = false,
  uploadError = null,
  onClearUploadError = null,
  onUploadFile,
  onSelectMaterial,
  t: tProp,
}) => {
  const { t: contextT } = useLanguage()
  const t = tProp ?? contextT
  const copy = t?.rooms?.videoCall?.presentation ?? {}
  const tabsCopy = copy.tabs ?? {}
  const uploadCopy = copy.upload ?? {}
  const materialsCopy = copy.materials ?? {}
  const actionsCopy = copy.actions ?? {}

  const showClassTab = Boolean(isClassRoom && isTeacher && classId)
  const showPersonalTab = Boolean(isTeacher)

  const tabs = useMemo(() => {
    const list = []
    if (showClassTab) list.push({ id: "classMaterials", label: tabsCopy.classMaterials || "Class materials" })
    if (showPersonalTab) list.push({ id: "personalMaterials", label: tabsCopy.personalMaterials || "Personal materials" })
    list.push({ id: "upload", label: tabsCopy.upload || "Upload file" })
    return list
  }, [showClassTab, showPersonalTab, tabsCopy.classMaterials, tabsCopy.personalMaterials, tabsCopy.upload])

  const [activeTab, setActiveTab] = useState(() => tabs[0]?.id || "upload")
  const [isDragging, setIsDragging] = useState(false)
  const [localValidationError, setLocalValidationError] = useState(null)
  const [preparingMaterialId, setPreparingMaterialId] = useState(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    setLocalValidationError(null)
    setPreparingMaterialId(null)
    setActiveTab((prev) => (tabs.some((tab) => tab.id === prev) ? prev : tabs[0]?.id || "upload"))
  }, [isOpen, tabs])

  const isBusy = Boolean(isUploading || isPreparing)

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isBusy) {
        event.preventDefault()
        onClose?.()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isBusy, isOpen, onClose])

  const classMaterialsQuery = useGetPresentableClassMaterialsQuery({ classId }, { skip: !isOpen || !showClassTab })
  const personalMaterialsQuery = useGetPresentablePersonalMaterialsQuery(undefined, { skip: !isOpen || !showPersonalTab })

  if (!isOpen) return null

  const classMaterials = normalizeMaterialList(classMaterialsQuery.data)
  const personalMaterials = normalizeMaterialList(personalMaterialsQuery.data)
  const displayedError = localValidationError || resolvePresentationErrorMessage(uploadError, copy)

  const handleFileSelection = async (file) => {
    if (!file || isBusy) return
    setLocalValidationError(null)
    onClearUploadError?.()
    if (!hasAllowedExtension(file.name)) {
      setLocalValidationError(uploadCopy.invalidFileType || "Only PDF, PPTX, and PPT files are supported.")
      return
    }
    if (file.size > PRESENTATION_MAX_FILE_BYTES) {
      setLocalValidationError(uploadCopy.fileTooLarge || "File exceeds 50 MB limit.")
      return
    }
    await onUploadFile?.(file)
  }

  const handleMaterialSelect = async (payload) => {
    if (isBusy) return
    setLocalValidationError(null)
    onClearUploadError?.()
    setPreparingMaterialId(payload.materialId)
    try {
      await onSelectMaterial?.(payload)
    } finally {
      setPreparingMaterialId(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!isBusy) onClose?.()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="presentation-picker-title"
        onClick={(event) => event.stopPropagation()}
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-white/15 dark:bg-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cath-red-50 text-cath-red-700 dark:bg-red-500/15 dark:text-red-300">
              <Presentation size={18} />
            </div>
            <h2 id="presentation-picker-title" className="text-base font-bold text-slate-900 dark:text-white">
              {copy.title || "Present slides"}
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onClose?.()}
            aria-label={actionsCopy.close || "Close"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {tabs.length > 1 && (
          <div
            role="tablist"
            aria-label={copy.title || "Present slides"}
            className="flex gap-1 border-b border-slate-200 bg-slate-50/80 px-5 pt-3 dark:border-white/10 dark:bg-neutral-950/40"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveTab(tab.id)
                    setLocalValidationError(null)
                    onClearUploadError?.()
                  }}
                  className={`min-h-[44px] rounded-t-xl border-b-2 px-4 text-sm font-semibold transition-colors ${
                    selected
                      ? "border-cath-red-700 bg-white text-cath-red-700 dark:border-red-400 dark:bg-neutral-900 dark:text-red-300"
                      : "border-transparent text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-100"
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        )}

        <div className="space-y-4 p-5">
          {displayedError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{displayedError}</span>
            </div>
          )}

          {activeTab === "classMaterials" && showClassTab && (
            <MaterialListPanel
              items={classMaterials}
              isLoading={classMaterialsQuery.isLoading}
              isError={classMaterialsQuery.isError}
              onRetry={() => classMaterialsQuery.refetch()}
              emptyLabel={materialsCopy.emptyClass || "No presentable class materials available."}
              sourceType={PRESENTATION_SOURCE_TYPE.CLASS_MATERIAL}
              preparingId={preparingMaterialId}
              isBusy={isBusy}
              onSelect={handleMaterialSelect}
              copy={copy}
            />
          )}

          {activeTab === "personalMaterials" && showPersonalTab && (
            <MaterialListPanel
              items={personalMaterials}
              isLoading={personalMaterialsQuery.isLoading}
              isError={personalMaterialsQuery.isError}
              onRetry={() => personalMaterialsQuery.refetch()}
              emptyLabel={materialsCopy.emptyPersonal || "No presentable personal materials available."}
              sourceType={PRESENTATION_SOURCE_TYPE.PERSONAL_MATERIAL}
              preparingId={preparingMaterialId}
              isBusy={isBusy}
              onSelect={handleMaterialSelect}
              copy={copy}
            />
          )}

          {activeTab === "upload" && (
            <div
              onDragOver={(event) => {
                event.preventDefault()
                if (!isBusy) setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setIsDragging(false)
                if (isBusy) return
                const droppedFile = event.dataTransfer?.files?.[0]
                if (droppedFile) handleFileSelection(droppedFile)
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? "border-cath-red-600 bg-cath-red-50/70 dark:border-red-400 dark:bg-red-500/10"
                  : "border-slate-300 bg-slate-50/70 dark:border-white/15 dark:bg-white/5"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_ACCEPT_ATTR}
                className="hidden"
                onChange={(event) => {
                  const selectedFile = event.target.files?.[0]
                  event.target.value = ""
                  if (selectedFile) handleFileSelection(selectedFile)
                }}
              />
              {isBusy ? (
                <>
                  <Loader2 className="h-9 w-9 animate-spin text-cath-red-700 dark:text-red-400" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                    {isUploading
                      ? uploadCopy.uploading || "Uploading presentation..."
                      : uploadCopy.preparing || "Preparing slides..."}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cath-red-50 text-cath-red-700 dark:bg-red-500/15 dark:text-red-300">
                    <Upload size={22} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                      {uploadCopy.dropzoneTitle || "Drag and drop a presentation file here"}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-neutral-400">
                      {uploadCopy.dropzoneHint || "PDF, PPTX, or PPT up to 50 MB (max 100 pages)"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cath-red-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 dark:bg-red-600 dark:hover:bg-red-500"
                  >
                    {uploadCopy.selectFile || "Select file"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 py-3 dark:border-white/10">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onClose?.()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:text-neutral-200 dark:hover:bg-white/10"
          >
            {actionsCopy.cancel || "Cancel"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PresentationPickerModal
