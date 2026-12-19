import { useNavigate, useParams } from "react-router-dom"
import Carousel from "@/shared/components/ui/Carousel"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getImageUrl } from "@/shared/utils/imageUtils"
import Badge from "@/shared/components/ui/indicators/Badge"
import { getTranslatedTimeAgo, formatTopicTag, getCommunityLanguageId } from "../utils/newsUtils"
import { formatCountUnit } from "@/shared/utils/pluralize"

const NewsArticleHeader = ({ newsItem }) => {
  const navigate = useNavigate()
  const { lang: paramLang } = useParams()
  const { language, t } = useLanguage()
  const currentLang = paramLang || language || "vi"
  const currentCommunityId = getCommunityLanguageId(currentLang)

  const handleTopicClick = (e, topic) => {
    e.preventDefault()
    e.stopPropagation()
    const topicId = topic.topicId ?? topic.TopicId ?? topic.id
    if (topicId !== undefined && topicId !== null) {
      navigate(`/${currentLang}/cat-speak/news?topicIds=${topicId}`)
    }
  }

  const images = (newsItem.media || [])
    .filter((item) => item.mediaType === "Image" && item.mediaUrl)
    .map((item) => {
      const fullUrl = getImageUrl(item.mediaUrl)
      const mobileUrl = item.mobileUrl ? getImageUrl(item.mobileUrl) : null
      const desktopUrl = item.desktopUrl ? getImageUrl(item.desktopUrl) : null
      const srcSetParts = []
      if (mobileUrl) srcSetParts.push(`${mobileUrl} 480w`)
      if (desktopUrl) srcSetParts.push(`${desktopUrl} 960w`)
      if (fullUrl) srcSetParts.push(`${fullUrl} 1920w`)
      const srcSet = srcSetParts.length > 1 ? srcSetParts.join(", ") : undefined
      return {
        url: desktopUrl || fullUrl,
        srcSet,
        sizes: srcSet ? "(max-width: 767px) 480px, 960px" : undefined,
        alt: newsItem.title,
      }
    })
  const timeAgo = getTranslatedTimeAgo(
    newsItem.createDate,
    t.news?.newsCard?.timeAgo,
  )

  const communityTopics = (newsItem.topics || []).filter((topic) => {
    const topicLang = topic?.languageCommunity ?? topic?.LanguageCommunity
    if (topicLang === undefined || topicLang === null) return true
    return getCommunityLanguageId(topicLang) === currentCommunityId
  })

  return (
    <header className="min-w-0 text-left">
      <h1
        id="news-article-title"
        className="break-words text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-950 dark:text-white [overflow-wrap:anywhere]"
      >
        {newsItem.title}
      </h1>
      <div className="mt-2 flex items-center flex-wrap gap-x-2 text-sm text-secondary dark:text-[#AAAAAA]">
        {timeAgo && <span className="whitespace-nowrap">{timeAgo}</span>}
        {timeAgo && newsItem.viewCount != null && (
          <span className="w-1 h-1 rounded-full bg-secondary dark:bg-[#AAAAAA] shrink-0" />
        )}
        {newsItem.viewCount != null && (
          <span className="whitespace-nowrap">
            {newsItem.viewCount}{" "}
            {formatCountUnit(
              newsItem.viewCount,
              t.news?.newsDetail?.view || "view",
              t.news?.newsDetail?.views || "views",
              language,
            )}
          </span>
        )}
      </div>
      {images.length > 0 && (
        <Carousel
          images={images}
          className="mt-4 aspect-video rounded-2xl bg-neutral-100 dark:bg-[#1A1A1A]"
          objectFit="contain"
          autoPlay={false}
        />
      )}
      {communityTopics.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {communityTopics.map((topic, index) => {
            const id = topic.topicId ?? topic.TopicId ?? topic.id ?? index
            const title = topic.title || topic.Title || topic.slug || ""
            const tag = formatTopicTag(title)
            if (!tag) return null

            return (
              <Badge
                key={id}
                role="button"
                tabIndex={0}
                onClick={(e) => handleTopicClick(e, topic)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    handleTopicClick(e, topic)
                  }
                }}
                className="!cursor-pointer !shadow-none !bg-cath-red-900/10 !text-cath-red-800 !border !border-cath-red-900/15 transition-colors hover:!bg-cath-red-900/15 hover:!text-cath-red-900 dark:!bg-cath-red-950/20 dark:!text-red-300 dark:!border-red-900/40 dark:hover:!bg-cath-red-950/30 select-none"
                title={tag}
              >
                {tag}
              </Badge>
            )
          })}
        </div>
      )}
    </header>
  )
}

export default NewsArticleHeader
