import React, { useState } from 'react'
import { ArrowLeft, FileText, Download } from 'lucide-react'
import { IconButton, PillButton } from '@/shared/components/ui/buttons'
import { useLanguage } from "@/shared/context/LanguageContext"
import { getDisplayData } from "../../utils/curriculumUtils"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  downloadAuthenticatedFile,
  isProtectedMediaUrl,
  openAuthenticatedMediaInNewTab,
} from "@/shared/utils/authenticatedMedia"
import { getSafeExternalHttpUrl } from "@/shared/utils/safeUrl"

const MaterialDetailView = ({ itemData, onBack }) => {
  const { t, language } = useLanguage()
  const [isDownloading, setIsDownloading] = useState(false)
  const { formatDateTime } = useTimezone()
  const dict = t.courses.lectureHall

  const locale = language === "vi" ? "vi-VN" : language === "zh" ? "zh-CN" : "en-US"
  const displayData = itemData ? getDisplayData(itemData, { ...dict.curriculum, noTitle: dict.postDetail.noTitle }, locale, formatDateTime) : null

  const materialData = itemData?.material || itemData || {}
  const fileUrl = materialData.fileUrl || materialData.url || materialData.FileUrl || itemData?.fileUrl;

  const handleDownload = async () => {
    if (!fileUrl) return;

    const originalFilename = fileUrl.split("/").pop().split("?")[0] || "";
    const ext = originalFilename.includes(".") ? originalFilename.split(".").pop() : "";
    let cleanTitle = displayData?.title || itemData?.title || originalFilename || "download";
    if (ext && !cleanTitle.toLowerCase().endsWith(`.${ext.toLowerCase()}`)) {
      cleanTitle = `${cleanTitle}.${ext}`;
    }

    const isProtected = isProtectedMediaUrl(fileUrl);
    setIsDownloading(true);
    try {
      if (isProtected) {
        await downloadAuthenticatedFile(fileUrl, cleanTitle);
      } else {
        const safeUrl = getSafeExternalHttpUrl(fileUrl);
        if (!safeUrl) throw new Error("Unsafe download URL");
        window.open(safeUrl, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      console.error("Lỗi khi tải file, chuyển sang mở tab mới:", error);
      // Fallback if the authenticated download fails (CORS / expired token).
      try {
        if (isProtected) {
          await openAuthenticatedMediaInNewTab(fileUrl, cleanTitle)
        } else {
          const safeUrl = getSafeExternalHttpUrl(fileUrl)
          if (safeUrl) {
            window.open(safeUrl, "_blank", "noopener,noreferrer")
          }
        }
      } catch (openError) {
        console.error("Không thể mở tệp đính kèm:", openError)
      }
    } finally {
      setIsDownloading(false);
    }
  }

  if (!itemData) {
    return (
      <div className="p-6 w-full">
        <button onClick={onBack} className="flex items-center gap-2 text-[#5B403C] dark:text-gray-400 hover:text-[#D94C38] dark:hover:text-[#FF6B6B] transition-colors mb-6 font-medium">
          <ArrowLeft size={16} />
          <span>{dict.postDetail.back || "Quay lại"}</span>
        </button>
        <div className="text-center py-12 text-sm text-[#EF4444] dark:text-red-400 border border-dashed border-[#FCA5A5] dark:border-red-900/40 rounded-xl bg-[#FEF2F2] dark:bg-red-950/30">
          {dict.curriculum?.unnamedMaterial || "Tài liệu không tồn tại"}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col w-full animate-fade-in">
      <PillButton
        startIcon={<ArrowLeft size={16} />}
        onClick={onBack}
        className='w-fit'
        variant='secondary-no-outline'
      >
        {t.courses?.lectureHall?.title || "Giảng đường"}
      </PillButton>

      <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E2E2E2] dark:border-[#3F3F3F] w-full">
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-4">
            <IconButton size="md" variant="secondary" >
              <FileText size={28} className="text-[#DC2626] dark:text-red-400" />
            </IconButton>
            <div className="flex flex-col space-y-1 flex-1 min-w-0">
              <h2 className="text-xl sm:text-2xl font-semibold text-[#1A1A1A] dark:text-white truncate">
                {displayData?.title || itemData.title}
              </h2>
              <div className="text-base text-[#7B7979] dark:text-gray-400">
                {displayData?.meta || ""}
              </div>
            </div>
          </div>

          {itemData.description && <div className="text-[#7B7979] dark:text-gray-300 text-base whitespace-pre-wrap">
            {itemData.description || ""}
          </div>}

          <PillButton
            onClick={handleDownload}
            loading={isDownloading}
            startIcon={<Download size={18} />}
            className="w-fit"
          >
            {dict.curriculum?.download || "Tải xuống"}
          </PillButton>
        </div>
      </div>
    </div>
  )
}

export default MaterialDetailView
