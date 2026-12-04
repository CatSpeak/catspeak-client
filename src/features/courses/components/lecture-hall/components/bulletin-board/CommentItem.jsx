import React, { useState } from "react"
import Avatar from "@/shared/components/ui/Avatar"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getSafeExternalHttpUrl } from "@/shared/utils/safeUrl"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const CommentAttachmentImage = ({ src, alt }) => {
  const safeSrc = getSafeMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState(null)
  const imgError = Boolean(safeSrc) && failedSrc === safeSrc

  if (!safeSrc || imgError) return null

  return (
    <div className="rounded-2xl overflow-hidden mb-3 bg-[#E2E2E2] dark:bg-[#222222] h-[160px]">
      <img
        src={safeSrc}
        alt={alt}
        onError={() => setFailedSrc(safeSrc)}
        className="w-full h-full object-cover"
      />
    </div>
  )
}

/**
 * Hiển thị một bình luận đơn lẻ trong danh sách phản hồi.
 *
 * @param {object}   comment                - Dữ liệu bình luận
 * @param {string}   comment.id             - ID duy nhất
 * @param {string}   comment.authorName     - Tên tác giả
 * @param {string}   [comment.authorAvatar] - URL avatar
 * @param {boolean}  [comment.isTeacher]    - Là giáo viên hay không
 * @param {string}   comment.time           - Thời gian (chuỗi hiển thị)
 * @param {string}   [comment.image]        - URL ảnh đính kèm
 * @param {string}   comment.content        - Nội dung bình luận (text)
 * @param {string}   [comment.link]         - Link đính kèm
 * @param {number}   [comment.replyCount]   - Số lượng phản hồi con
 * @param {function} [onReply]              - Callback khi bấm "Phản hồi"
 * @param {function} [onViewReplies]        - Callback khi bấm "Xem XX phản hồi"
 */
const CommentItem = ({ comment = {}, onReply, onViewReplies }) => {
  const {
    authorName,
    authorAvatar,
    isTeacher,
    time,
    image,
    content,
    link,
    replyCount = 0,
  } = comment

  const { t } = useLanguage()
  const dict = t.courses.lectureHall.postDetail
  // CS-21: comment links are user-controlled; never render an unsafe scheme.
  const safeLink = getSafeExternalHttpUrl(link)

  return (
    <div className="flex gap-4">
      {/* Avatar */}
      <div className="shrink-0 pt-1">
        <Avatar src={getSafeMediaUrl(authorAvatar)} name={authorName} alt={authorName} size={40} className="w-10 h-10" />
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0">
        {/* Author + time */}
        <div className="flex items-center gap-2 mb-2">
          <span className="font-semibold text-[15px] text-[#191C1D] dark:text-white">{authorName}</span>
          {isTeacher && (
            <span className="bg-[#750000] dark:bg-[#B20514] text-white text-[10px] font-bold px-2 py-0.5 rounded">
              {dict.teacher}
            </span>
          )}
          <span className="text-sm text-[#7B7979] dark:text-gray-400"> . {time}</span>
        </div>

        {/* Image attachment */}
        <CommentAttachmentImage src={image} alt={dict.commentAttachmentAlt} />

        {/* Text content */}
        {content && (
          <div className="text-[14px] text-[#333333] dark:text-gray-200 leading-relaxed mb-2">
            <RenderHTML html={content} />
          </div>
        )}

        {/* Link attachment */}
        {link && (
          safeLink ? (
            <a
              href={safeLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[14px] text-blue-500 dark:text-blue-400 hover:underline block mb-2"
            >
              {link}
            </a>
          ) : (
            <span className="text-[14px] text-[#333333] dark:text-gray-200 break-all block mb-2">
              {link}
            </span>
          )
        )}

        {/* Action Links */}
        <div className="flex items-center gap-2 mt-2">
          {replyCount > 0 && typeof onViewReplies === "function" && (
            <>
              <button
                type="button"
                onClick={() => onViewReplies(comment)}
                className="text-[13px] font-semibold text-[#990011] dark:text-[#FF6B6B] hover:underline"
              >
                {dict.viewMoreReplies ? dict.viewMoreReplies.replace("{{count}}", replyCount) : `Xem ${replyCount} phản hồi`}
              </button>
              <span className="text-[#990011] dark:text-[#FF6B6B] text-[13px]">.</span>
            </>
          )}
          {typeof onReply === "function" && (
            <button
              type="button"
              onClick={() => onReply(comment)}
              className="text-[13px] font-semibold text-[#990011] dark:text-[#FF6B6B] hover:underline"
            >
              {dict.reply || "Phản hồi"}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default CommentItem
