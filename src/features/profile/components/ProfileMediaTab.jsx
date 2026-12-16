import React, { useState, useMemo } from "react"
import { Image as ImageIcon, Play } from "lucide-react"
import { useGetUserWallMediaQuery } from "@/store/api/social/profilePostsApi"
import { Skeleton, EmptyState } from "@/shared/components/ui/indicators"
import FluentCard from "@/shared/components/ui/FluentCard"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import ChipFilter from "@/shared/components/ChipFilter"
import useColumnCount from "@/shared/hooks/useColumnCount"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const ProfileMediaTab = ({ targetAccountId }) => {
  const { t } = useLanguage()
  const [fullscreenMedia, setFullscreenMedia] = useState(null)
  const [selectedType, setSelectedType] = useState("all")

  const { data, isLoading } = useGetUserWallMediaQuery({
    accountId: targetAccountId,
    page: 1,
    pageSize: 50,
  })

  const medias = Array.isArray(data?.data)
    ? data.data
    : Array.isArray(data)
      ? data
      : []
  const columnsCount = useColumnCount({ xl: 1280, md: 768, sm: 0 })

  // Filter chips options
  const filterOptions = useMemo(() => {
    return [
      {
        key: "all",
        label: t.profile?.media?.all || "Tất cả",
      },
      {
        key: "Image",
        label: t.profile?.media?.photos || t.profile?.home?.photo || "Ảnh",
      },
      {
        key: "Video",
        label: t.profile?.media?.videos || "Video",
      },
    ]
  }, [t])

  // Filter media based on selected type
  const filteredMedias = useMemo(() => {
    if (selectedType === "all") return medias
    return medias.filter(
      (item) =>
        (item.mediaType || "").toLowerCase() === selectedType.toLowerCase(),
    )
  }, [medias, selectedType])

  // Distribute items sequentially across columns to fill column height evenly
  const columns = useMemo(() => {
    const cols = Array.from({ length: columnsCount }, () => [])
    filteredMedias.forEach((item, index) => {
      cols[index % columnsCount].push(item)
    })
    return cols
  }, [filteredMedias, columnsCount])

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Category Filter Chips Toolbar */}
      {!isLoading && medias.length > 0 && (
        <ChipFilter
          items={filterOptions}
          value={selectedType}
          onChange={setSelectedType}
        />
      )}

      <div className="w-full min-h-[500px]">
        {/* Masonry Media Grid */}
        {isLoading ? (
          <div className="flex flex-row w-full gap-2 items-start">
            {Array.from({ length: columnsCount }).map((_, colIndex) => (
              <div key={colIndex} className="flex flex-col flex-1 gap-2">
                {[220, 320, 260].map((height, i) => (
                  <Skeleton
                    key={i}
                    className="w-full rounded-xl"
                    style={{ height: `${height}px` }}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : medias.length === 0 ? (
          <FluentCard>
            <EmptyState
              message={t.profile?.media?.noMedia || "Chưa có phương tiện nào"}
              icon={ImageIcon}
            />
          </FluentCard>
        ) : filteredMedias.length === 0 ? (
          <FluentCard>
            <EmptyState
              message={
                selectedType.toLowerCase() === "video"
                  ? t.profile?.media?.noVideos || "Không có video nào"
                  : t.profile?.media?.noPhotos || "Không có ảnh nào"
              }
              icon={ImageIcon}
            />
          </FluentCard>
        ) : (
          <div className="flex flex-row w-full gap-2 items-start">
            {columns.map((col, colIndex) => (
              <div
                key={colIndex}
                className="flex flex-col flex-1 gap-2 min-w-0"
              >
                {col.map((media) => {
                  const resolvedUrl = getSafeMediaUrl(media.mediaUrl)
                  return (
                    <div
                      key={media.postMediaId}
                      onClick={() =>
                        resolvedUrl &&
                        setFullscreenMedia({ ...media, mediaUrl: resolvedUrl })
                      }
                      className="relative group cursor-pointer rounded-xl overflow-hidden isolate bg-gray-100 dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F]"
                    >
                      {media.mediaType === "Image" ? (
                        <img
                          src={resolvedUrl || undefined}
                          alt={media.fileName}
                          className="block w-full h-auto object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="relative w-full aspect-square flex items-center justify-center bg-black">
                          <video
                            src={resolvedUrl || undefined}
                            className="w-full h-full object-cover opacity-80"
                            preload="metadata"
                          />
                          <Play className="absolute w-12 h-12 text-white/80 drop-shadow-md z-10" />
                        </div>
                      )}

                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-200 pointer-events-none" />
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <MediaViewerModal
        media={fullscreenMedia}
        onClose={() => setFullscreenMedia(null)}
      />
    </div>
  )
}

export default ProfileMediaTab
