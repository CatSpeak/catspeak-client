import React from "react"

/**
 * Nền của Ngân hà khi chưa vẽ sao (loading, lỗi, không có dữ liệu).
 * Màu khớp với nền canvas (BACKGROUND_LIFT trong galaxyConfig): luôn tối,
 * không đổi theo light/dark mode, nên chữ trên nền này luôn là màu trắng.
 */
export const GALAXY_PANEL_CLASS =
  "flex min-h-[420px] flex-1 flex-col items-center justify-center gap-3 border-t border-border dark:border-darkBorder bg-[#161925] px-6 text-center text-white"

/** Bảng trạng thái của Ngân hà: icon, tiêu đề, mô tả và nút hành động, chữ trắng. */
const GalaxyStatePanel = ({ icon: Icon, title, description, action }) => (
  <div className={GALAXY_PANEL_CLASS}>
    <div className="flex max-w-md flex-col items-center gap-4">
      {Icon && <Icon className="h-8 w-8 text-white/80" aria-hidden="true" />}
      <div className="flex flex-col items-center gap-1">
        <p className="text-base font-bold text-white">{title}</p>
        {description && (
          <p className="text-sm text-white/70 break-words">{description}</p>
        )}
      </div>
      {action}
    </div>
  </div>
)

export default GalaxyStatePanel
