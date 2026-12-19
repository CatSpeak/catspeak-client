import React, { useState } from "react"
import { FileText, Download, FileArchive } from "lucide-react"
import { useGetUserWallDocumentsQuery } from "../../../store/api/social/profilePostsApi"
import { Skeleton, EmptyState } from "@/shared/components/ui/indicators"
import FluentCard from "@/shared/components/ui/FluentCard"
import FilePreviewModal from "@/shared/components/ui/FilePreviewModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
} from "@/shared/utils/authenticatedMedia"

const ProfileDocumentsTab = ({ targetAccountId }) => {
  const { t } = useLanguage()
  const { user } = useAuth()
  const isOwner = Boolean(
    user?.accountId != null &&
      targetAccountId != null &&
      String(user.accountId) === String(targetAccountId),
  )
  const [previewDoc, setPreviewDoc] = useState(null)
  const { data, isLoading } = useGetUserWallDocumentsQuery({
    accountId: targetAccountId,
    page: 1,
    pageSize: 50,
  })

  const documents = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : [])

  // Helper to format file size
  const formatFileSize = (bytes) => {
    if (!bytes) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  // Helper to get file extension from name/url
  const getFileExtension = (filename) => {
    if (!filename) return ""
    return filename.split(".").pop().toLowerCase()
  }

  return (
    <div className="w-full flex flex-col gap-3 min-h-[500px]">
      {/* Top Header Card */}
      <FluentCard className="p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.profile?.documents?.title || "Tài liệu chia sẻ"}</h2>
        </div>
      </FluentCard>

      {/* Content Section */}
      <div className="w-full">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => (
              <FluentCard
                key={i}
                className="flex-row items-center gap-4 p-4 sm:p-4 min-h-[80px]"
              >
                <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </FluentCard>
            ))}
          </div>
        ) : documents.length === 0 ? (
          <FluentCard>
            <EmptyState
              message={t.profile?.documents?.noDocuments || "Chưa có tài liệu nào được chia sẻ."}
              icon={FileText}
            />
          </FluentCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {documents.map((doc) => {
              const fileId = doc.postMediaId || doc.mediaId
              const ext = getFileExtension(doc.fileName)
              const isArchive = ["zip", "rar", "tar", "gz", "7z"].includes(ext)
              // H5: `/api/post/...` and `/uploads/...` are relative to the API
              // origin, not the web origin. Resolve before validating/serving.
              // Dangerous schemes are rejected before `getImageUrl` can prefix
              // them with the API base.
              const safeMediaUrl = getSafeMediaUrl(doc.mediaUrl)

              const handleDownload = (event) => {
                event.stopPropagation()
                if (!safeMediaUrl) return
                if (isProtectedMediaUrl(safeMediaUrl)) {
                  downloadAuthenticatedFile(
                    safeMediaUrl,
                    doc.fileName || "download",
                  ).catch((err) =>
                    console.error("Failed to download document", err),
                  )
                  return
                }
                window.open(safeMediaUrl, "_blank", "noopener,noreferrer")
              }

              return (
                <FluentCard
                  key={fileId}
                  onClick={() => setPreviewDoc(doc)}
                  className="flex-row items-center justify-between p-4 sm:p-4 min-h-[80px] hover:border-[#990011]/20 hover:shadow-sm transition-all group cursor-pointer bg-white dark:bg-[#1A1A1A]"
                >
                  <div className="flex items-center gap-4 overflow-hidden flex-1">
                    <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/30 text-[#990011] dark:text-red-400 flex items-center justify-center shrink-0">
                      {isArchive ? (
                        <FileArchive className="w-6 h-6" />
                      ) : (
                        <FileText className="w-6 h-6" />
                      )}
                    </div>
                    <div className="flex flex-col overflow-hidden">
                      <span className="font-semibold text-gray-900 dark:text-white text-[15px] truncate">
                        {doc.fileName || t.profile?.documents?.unnamed || "Tài liệu không tên"}
                      </span>
                      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-[#AAAAAA] mt-1">
                        <span>{formatFileSize(doc.fileSize)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {safeMediaUrl && (
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="p-2 text-gray-400 hover:text-[#990011] dark:hover:text-red-400 rounded-full hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </FluentCard>
              )
            })}
          </div>
        )}
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <FilePreviewModal
          open={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          item={previewDoc}
          recordMaterialView={false}
          isOwner={isOwner}
        />
      )}
    </div>
  )
}

export default ProfileDocumentsTab
