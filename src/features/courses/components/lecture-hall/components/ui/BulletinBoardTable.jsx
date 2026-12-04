import React from "react"
import { Pin, MoreVertical, Eye, EyeOff, MessageSquare, Search, SlidersHorizontal, Edit3, Trash2 } from "lucide-react"
import Dropdown from "@/shared/components/ui/Dropdown"
import { formatTimeAgo } from "@/shared/utils/dateUtils"

const BulletinBoardTable = ({ posts, dict, language, isStudent, onRowClick, onAction }) => {
  const bb = dict?.bulletinBoard || {}

  return (
    <div className="w-full overflow-x-auto bg-white dark:bg-[#1A1A1A] border border-[#E2E2E2] dark:border-[#3F3F3F] rounded-2xl">
      <table className="w-full min-w-[790px] border-collapse text-left text-sm text-[#191C1D] dark:text-gray-200">
        <thead>
          <tr className="bg-[#F8F9FA] dark:bg-[#222222] text-[#5B403C] dark:text-gray-300 border-b border-[#E2E2E2] dark:border-[#3F3F3F]">
            <th className="px-3 py-4 font-semibold text-center border-r border-[#E2E2E2] dark:border-[#3F3F3F] w-[60px] whitespace-nowrap">
              {bb.pin || "Ghim"}
            </th>
            <th className="px-3 py-4 font-semibold border-r border-[#E2E2E2] dark:border-[#3F3F3F] min-w-[180px]">
              <div className="flex items-center justify-between gap-2">
                <span>{bb.titleHeader || bb.topic || "Tiêu đề bài viết"}</span>
                <Search size={14} className="shrink-0 text-[#990011] dark:text-[#FF6B6B]" strokeWidth={2.5} aria-hidden="true" />
              </div>
            </th>
            <th className="px-3 py-4 font-semibold border-r border-[#E2E2E2] dark:border-[#3F3F3F] w-[125px] whitespace-nowrap">
              <div className="flex items-center justify-between gap-2">
                <span>{bb.createdAt || "Ngày tạo"}</span>
                <SlidersHorizontal size={14} className="shrink-0 text-[#990011] dark:text-[#FF6B6B]" strokeWidth={2.5} aria-hidden="true" />
              </div>
            </th>
            <th className="px-3 py-4 font-semibold border-r border-[#E2E2E2] dark:border-[#3F3F3F] w-[200px]">
              <div className="flex items-center justify-between gap-2">
                <span>{bb.creator || "Người đăng"}</span>
                <SlidersHorizontal size={14} className="shrink-0 text-[#990011] dark:text-[#FF6B6B]" strokeWidth={2.5} aria-hidden="true" />
              </div>
            </th>
            <th className="px-3 py-4 font-semibold border-r border-[#E2E2E2] dark:border-[#3F3F3F] w-[95px] whitespace-nowrap">
              <div className="flex items-center justify-between gap-2">
                <span>{bb.replies || "Phản hồi"}</span>
                <SlidersHorizontal size={14} className="shrink-0 text-[#990011] dark:text-[#FF6B6B]" strokeWidth={2.5} aria-hidden="true" />
              </div>
            </th>
            {!isStudent && (
              <th className="px-3 py-4 font-semibold text-center w-[130px] min-w-[130px] whitespace-nowrap">
                {bb.actionsHeader || "Hành động"}
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E2E2] dark:divide-[#3F3F3F]">
          {posts.map((post) => {
            const dateStr = post.date || "—"
            const timeStr = post.time || ""
            const updatedAgo = post.updatedAt ? formatTimeAgo(post.updatedAt, language) : ""
            const updatedLabel = updatedAgo
              ? (bb.lastUpdateAt
                  ? bb.lastUpdateAt.replace("{{time}}", updatedAgo)
                  : updatedAgo)
              : ""

            return (
              <tr
                key={post.id}
                onClick={() => onRowClick(post)}
                className="hover:bg-gray-50/50 dark:hover:bg-[#2A2A2A] cursor-pointer transition-colors"
              >
                {/* Pin cell */}
                <td className="px-3 py-4 border-r border-[#E2E2E2] dark:border-[#3F3F3F] text-center align-middle">
                  {post.isPinned && (
                    <Pin
                      size={18}
                      className="inline-block text-[#E2B60A]"
                      strokeWidth={2}
                      aria-label={bb.pinnedPostTooltip || bb.pin || "Pinned"}
                    />
                  )}
                </td>

                {/* Title cell */}
                <td className="px-3 py-4 border-r border-[#E2E2E2] dark:border-[#3F3F3F] align-middle">
                  <span className="font-bold text-sm sm:text-base text-[#191C1D] dark:text-white line-clamp-2">
                    {post.title}
                  </span>
                </td>

                {/* Date cell */}
                <td className="px-3 py-4 border-r border-[#E2E2E2] dark:border-[#3F3F3F] align-middle whitespace-nowrap">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-[#191C1D] dark:text-white">{dateStr}</span>
                    {timeStr && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">{timeStr}</span>
                    )}
                  </div>
                </td>

                {/* Author cell */}
                <td className="px-3 py-4 border-r border-[#E2E2E2] dark:border-[#3F3F3F] align-middle">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 bg-gray-200 dark:bg-[#333333] rounded-full flex-shrink-0" />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-medium text-[#191C1D] dark:text-white truncate">
                        {post.author || bb.userFallback || "Người dùng"}
                      </span>
                      {updatedLabel && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 truncate">
                          <span className="text-[10px]" aria-hidden="true">🕒</span> {updatedLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </td>

                {/* Replies cell */}
                <td className="px-3 py-4 border-r border-[#E2E2E2] dark:border-[#3F3F3F] text-center align-middle whitespace-nowrap">
                  <span className="text-sm font-medium text-[#191C1D] dark:text-white">
                    {post.replies > 0 ? post.replies : "–"}
                  </span>
                </td>

                {/* Actions cell */}
                {!isStudent && (
                  <td className="px-3 py-4 text-center align-middle">
                    <div className="flex items-center justify-center gap-2 text-[#990011] dark:text-[#FF6B6B]" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label={bb.replies || "Replies"}
                        className="hover:bg-red-50 dark:hover:bg-red-950/30 p-1.5 rounded-full transition-colors"
                        onClick={() => onAction('toggleReply', post.id)}
                      >
                        <MessageSquare size={18} strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        aria-label={post.status === bb.visibility?.visible ? (bb.visibility?.hideItem || "Hide") : (bb.visibility?.showItem || "Show")}
                        className="hover:bg-red-50 dark:hover:bg-red-950/30 p-1.5 rounded-full transition-colors"
                        onClick={() => onAction('toggleVisibility', post.id)}
                      >
                        {post.status === bb.visibility?.visible ? (
                          <Eye size={18} strokeWidth={2} />
                        ) : (
                          <EyeOff size={18} strokeWidth={2} />
                        )}
                      </button>

                      <Dropdown
                        trigger={
                          <button
                            type="button"
                            aria-label={bb.postActionsTooltip || bb.actionsHeader || "Post actions"}
                            className="hover:bg-red-50 dark:hover:bg-red-950/30 p-1.5 rounded-full transition-colors"
                          >
                            <MoreVertical size={18} strokeWidth={2} />
                          </button>
                        }
                        options={[
                          {
                            value: 'edit',
                            label: bb.edit || "Chỉnh sửa",
                            icon: <Edit3 size={14} />
                          },
                          {
                            value: 'togglePin',
                            label: post.isPinned
                              ? (bb.visibility?.unpin || "Bỏ ghim")
                              : (bb.visibility?.pin || "Ghim"),
                            icon: <Pin size={14} />
                          },
                          {
                            value: 'delete',
                            label: bb.delete || "Xóa",
                            icon: <Trash2 size={14} color="#EF4444" />,
                            color: "#EF4444"
                          }
                        ]}
                        onChange={(val) => onAction(val, post.id)}
                        align="right"
                        dropdownClassName="w-48"
                      />
                    </div>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default BulletinBoardTable
