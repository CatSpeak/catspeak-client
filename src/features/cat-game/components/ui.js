// Class dùng chung trong game. Phần nhìn port từ prototype nằm ở styles/catGame.css (scope .cs-game);
// ở đây chỉ gom tên class để component không lặp lại chuỗi dài.

export const PANEL = "g-card"

export const BTN_PRIMARY = "g-btn"
export const BTN_SECONDARY = "g-btn is-ghost is-small"
export const BTN_GHOST =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[var(--g-muted)] hover:bg-[var(--g-chip)] hover:text-[var(--g-ink)] disabled:opacity-40 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--g-acc)]"

/** Ô lựa chọn: trạng thái thường, đang chọn, đúng, sai. */
export const OPTION_BASE = "g-opt"
export const OPTION_IDLE = ""
export const OPTION_SELECTED = "is-selected"
export const OPTION_OK = "is-right"
export const OPTION_BAD = "is-wrong"

export const INPUT =
  "w-full rounded-2xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-4 py-3 text-base text-[var(--g-ink)] outline-none placeholder:text-[var(--g-muted)] focus:border-[var(--g-red)]"

export const TEXT_MUTED = "text-[var(--g-muted)]"
export const TEXT_STRONG = "text-[var(--g-ink)]"
