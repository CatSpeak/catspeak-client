/**
 * Icon của game, port nguyên nét từ prototype (IC trong 037-icon-hinh.js, IC.coin trong 087-vi-catxu.js).
 * Không thay bằng lucide để giữ đúng nét vẽ của game. Icon trang trí luôn kèm chữ hoặc aria-label ở nơi dùng.
 */
const Svg = ({ children, viewBox = "0 0 24 24", className = "", ...rest }) => (
  <svg viewBox={viewBox} className={className} aria-hidden="true" focusable="false" {...rest}>
    {children}
  </svg>
)

export const HeartIcon = ({ className }) => (
  <Svg viewBox="-12 -4 24 22" className={className}>
    <path d="M0 6C-8-2-14 2-10 8L0 16L10 8C14 2 8-2 0 6Z" fill="#e3222f" />
  </Svg>
)

export const FishIcon = ({ className }) => (
  <Svg className={className}>
    <path d="M2 12q7-8 15-2l5-4v12l-5-4q-8 6-15-2Z" fill="#f59a23" />
    <circle cx="7" cy="11" r="1.3" fill="#3b0d0d" />
  </Svg>
)

export const FireIcon = ({ className }) => (
  <Svg className={className}>
    <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9Z" fill="#f2702a" />
    <path d="M12 13c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5Z" fill="#f2b632" />
  </Svg>
)

export const CoinIcon = ({ className }) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="10" fill="#f5b014" />
    <circle cx="12" cy="12" r="7.6" fill="#ffd34d" stroke="#e09a00" strokeWidth="1.2" />
    <path d="M14.6 9.3a3.4 3.4 0 1 0 0 5.4" fill="none" stroke="#b86e00" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M6.5 8.2a6.6 6.6 0 0 1 3-2.4" stroke="#fff6d6" strokeWidth="1.4" fill="none" strokeLinecap="round" />
  </Svg>
)

export const SoundIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor" />
    <path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" />
  </Svg>
)

export const MuteIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor" />
    <path d="M17 9l5 6M22 9l-5 6" />
  </Svg>
)

export const HomeTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M3 11 12 3l9 8v10h-6v-6H9v6H3Z" />
  </Svg>
)

export const LearnTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M2 6c4-2 7-2 10 1 3-3 6-3 10-1v13c-4-2-7-2-10 1-3-3-6-3-10-1Z" />
    <path d="M12 7v13" />
  </Svg>
)

export const PracticeTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
  </Svg>
)

export const CatTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M4 20v-9L3 3l5 4h8l5-4-1 8v9Z" />
    <circle cx="9" cy="13" r="1" fill="currentColor" />
    <circle cx="15" cy="13" r="1" fill="currentColor" />
  </Svg>
)

export const ShopTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M4 8h16l-1.3 12H5.3Z" />
    <path d="M9 10V6a3 3 0 0 1 6 0v4" />
  </Svg>
)

export const ProgressTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Svg>
)

export const ProfileTabIcon = ({ className }) => (
  <Svg className={className} fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
  </Svg>
)
