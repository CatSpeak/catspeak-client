import React, { useState } from "react"
import { Share2, Check, ArrowLeft } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { copyShareLink } from "@/shared/utils/shareUtils"
import PageTitle from "@/shared/components/ui/PageTitle"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PublicClassStatsBar from "./PublicClassStatsBar"
import ClassReviewSummary from "./ClassReviewSummary"
import CourseDetailHeroShell from "../CourseDetailHeroShell"

const PublicClassHero = ({ classData, onBack }) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const pc = c.publicClass || {}
  const [linkCopied, setLinkCopied] = useState(false)

  const backLabel = pc.back || t.back || t.common?.back || "Quay lại"
  const shareLabel = pc.shareClass || "Chia sẻ lớp học"
  return (
    <CourseDetailHeroShell>
      {/* Back and share actions */}
      <div className="flex min-w-0 items-center gap-1">
        {onBack && (
          <IconButton
            variant="secondary"
            onClick={onBack}
            title={backLabel}
            aria-label={backLabel}
            className="focus-visible:ring-2 focus-visible:ring-current"
          >
            <ArrowLeft aria-hidden="true" />
          </IconButton>
        )}
        <IconButton
          variant="secondary"
          onClick={async () => {
            const copied = await copyShareLink({
              url: `${window.location.origin}/explore-courses/class/${classData?.id || classData?._id}`,
              successMessage: c.classDetail?.linkCopied || "Link copied!",
              errorMessage:
                c.classDetail?.linkCopyFailed || "Failed to copy link",
            })
            if (copied) {
              setLinkCopied(true)
              setTimeout(() => setLinkCopied(false), 2000)
            }
          }}
          title={shareLabel}
          aria-label={shareLabel}
          className="ml-auto focus-visible:ring-2 focus-visible:ring-current"
        >
          {linkCopied ? (
            <Check aria-hidden="true" />
          ) : (
            <Share2 aria-hidden="true" />
          )}
        </IconButton>
      </div>

      {/* Class title and rating */}
      <PageTitle className="min-w-0 line-clamp-none break-words">
        {classData?.title ||
          classData?.name ||
          pc.defaultTitle ||
          "Chi tiết lớp học CatSpeak"}
      </PageTitle>
      <ClassReviewSummary classId={classData?.id} />

      {/* Class description and key facts */}
      {classData?.description && (
        <section id="about" className="min-w-0 scroll-mt-24">
          <RenderHTML
            html={classData.description}
            className="break-words text-base text-black dark:text-white"
          />
        </section>
      )}

      <PublicClassStatsBar classData={classData} />
    </CourseDetailHeroShell>
  )
}

export default PublicClassHero
