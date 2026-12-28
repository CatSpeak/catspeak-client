import React, { useId } from "react"
import {
  BookOpen,
  CalendarDays,
  Fish,
  Flame,
  Gamepad2,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Stamp,
  Zap,
} from "lucide-react"
import { MEDAL_TIERS } from "../../utils/medals"

/** Ký hiệu giữa huy chương (prototype dùng emoji: 🔥 📅 📗 💯 ⚡ 🛂 🎓 🔁 🐟 🎮). */
const MEDAL_ICONS = {
  streak: Flame,
  days: CalendarDays,
  lessons: BookOpen,
  perfect: Sparkles,
  xp: Zap,
  stamps: Stamp,
  levels: GraduationCap,
  review: RotateCcw,
  fed: Fish,
  games: Gamepad2,
}

const LOCKED = ["#eef0f2", "#c9ced4", "#9aa3ad"]
const CX = 50
const CY = 72

const star = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 ? 24 : 31
  const a = (i * Math.PI) / 8 - Math.PI / 2
  return `${CX + r * Math.cos(a)},${CY + r * Math.sin(a)}`
}).join(" ")
const gem = `${CX},${CY - 30} ${CX + 26},${CY - 12} ${CX + 18},${CY + 24} ${CX - 18},${CY + 24} ${CX - 26},${CY - 12}`

/** Lá nguyệt quế hai bên của bậc Bạc. */
const Laurel = () =>
  Array.from({ length: 7 }, (_, i) =>
    [130 + i * 14, 50 - i * 14].map((deg) => {
      const a = (deg * Math.PI) / 180
      const x = CX + 31 * Math.cos(a)
      const y = CY + 31 * Math.sin(a)
      return (
        <ellipse key={deg} cx={x} cy={y} rx="5" ry="2.4" fill="#58a55c" transform={`rotate(${deg + 90} ${x} ${y})`} />
      )
    }),
  )

/**
 * Huy chương SVG (prototype: mdSVG). Hình đổi theo bậc: Đồng tròn, Bạc có nguyệt quế, Vàng hình sao, Kim cương ngũ giác.
 * `tier` là -1 khi chưa đạt: huy chương xám. Hình chỉ để trang trí, tên và bậc luôn có chữ đi kèm.
 * `emoji`: ký hiệu server gửi, dùng cho huy chương mà client không có icon.
 */
const Medal = ({ id, tier, emoji, className = "" }) => {
  const uid = useId().replace(/:/g, "")
  const lock = tier < 0
  const t = MEDAL_TIERS[Math.max(0, tier)]
  const c = lock ? LOCKED : t.c
  const rib = lock ? "#b8bec6" : t.ribbon
  const Icon = MEDAL_ICONS[id]
  const fill = `url(#${uid}g)`

  let body
  if (tier <= 0) {
    body = (
      <>
        <circle cx={CX} cy={CY} r="27" fill={c[2]} />
        <circle cx={CX} cy={CY} r="24" fill={fill} />
        <circle cx={CX} cy={CY} r="19" fill="none" stroke={c[2]} strokeWidth="1.6" strokeDasharray="2 2.4" />
      </>
    )
  } else if (tier === 1) {
    body = (
      <>
        <Laurel />
        <circle cx={CX} cy={CY} r="27" fill={c[2]} />
        <circle cx={CX} cy={CY} r="24" fill={fill} />
        <circle cx={CX} cy={CY} r="20" fill="none" stroke="#fff" strokeWidth="1.5" opacity=".8" />
      </>
    )
  } else if (tier === 2) {
    body = (
      <>
        <polygon points={star} fill={c[2]} transform="translate(0 1.5)" />
        <polygon points={star} fill={fill} stroke={c[2]} strokeWidth="1.5" />
        <circle cx={CX} cy={CY} r="18" fill="none" stroke="#fff6c4" strokeWidth="2" />
      </>
    )
  } else {
    body = (
      <>
        <polygon points={gem} fill={c[2]} transform="translate(0 2)" />
        <polygon points={gem} fill={fill} stroke="#1f5fa8" strokeWidth="1.5" />
        <path
          d={`M${CX} ${CY - 30} L${CX} ${CY + 24} M${CX - 26} ${CY - 12} L${CX + 18} ${CY + 24} M${CX + 26} ${CY - 12} L${CX - 18} ${CY + 24}`}
          stroke="#fff"
          strokeWidth="1"
          opacity=".5"
        />
      </>
    )
  }

  return (
    <span className={`relative block ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 106" className={`g-medal block w-full ${lock ? "is-lock" : ""}`}>
        <defs>
          <radialGradient id={`${uid}g`} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor={c[0]} />
            <stop offset=".55" stopColor={c[1]} />
            <stop offset="1" stopColor={c[2]} />
          </radialGradient>
        </defs>
        <path d="M34 6 L48 46 L40 50 L28 14Z" fill={rib} />
        <path d="M66 6 L52 46 L60 50 L72 14Z" fill={rib} opacity=".85" />
        <path d="M34 6 L66 6 L60 20 L40 20Z" fill={rib} opacity=".7" />
        {body}
      </svg>
      {Icon ? (
        <Icon
          className={`absolute left-1/2 top-[68%] size-[26%] -translate-x-1/2 -translate-y-1/2 ${
            lock ? "text-[#8a929c]" : "text-[#3b2a12]"
          }`}
          strokeWidth={2.4}
        />
      ) : (
        emoji && (
          <span
            className={`absolute left-1/2 top-[68%] -translate-x-1/2 -translate-y-1/2 text-[1.4em] leading-none ${
              lock ? "opacity-50 grayscale" : ""
            }`}
          >
            {emoji}
          </span>
        )
      )}
    </span>
  )
}

export default Medal
