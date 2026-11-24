// Bốn mức hiển thị trạng thái học — dùng chung cho shader, tooltip và legend.
// Khớp bảng mapping trong Task_galaxy.md §1.4.

export const GALAXY_STATE = {
  UNLEARNED: 0,
  LEARNING: 1,
  MASTERED: 2,
  LONG_TERM: 3,
}

/** Nhãn tiếng Việt (fallback khi thiếu i18n). */
export const GALAXY_STATE_LABELS = {
  0: "Chưa học",
  1: "Đang học",
  2: "Đã thuộc",
  3: "Nhớ lâu dài",
}

/** Màu đại diện từng mức theo phân loại quang phổ Harvard (dùng cho legend, khớp màu trong shader). */
export const GALAXY_STATE_COLORS = {
  0: "#FF9B75", // Class M Red Dwarf (3,100 K)
  1: "#FFF0B0", // Class G Solar-type (5,778 K)
  2: "#BFD0FF", // Class B Blue-White (18,000 K)
  3: "#9BB0FF", // Class O Supergiant (40,000 K)
}
