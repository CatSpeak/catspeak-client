import React from "react"
import { Link } from "react-router-dom"
import { ChevronLeft } from "lucide-react"
import { TEXT_MUTED, TEXT_STRONG } from "./ui"

/** Tiêu đề của một trang trong mục Học: link quay lại (nếu có), tiêu đề, mô tả và nút bên phải. */
const SectionHeader = ({ title, subtitle, backTo, backLabel, actions, className = "" }) => (
  <div className={`flex flex-wrap items-end justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      {backTo && (
        <Link
          to={backTo}
          className={`mb-1 inline-flex items-center gap-1 text-sm font-medium ${TEXT_MUTED} hover:text-[var(--g-acc)]`}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          {backLabel}
        </Link>
      )}
      <h1 className={`g-display text-2xl font-extrabold lg:text-3xl ${TEXT_STRONG}`}>{title}</h1>
      {subtitle && <p className={`mt-1 max-w-3xl text-sm ${TEXT_MUTED}`}>{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
)

export default SectionHeader
