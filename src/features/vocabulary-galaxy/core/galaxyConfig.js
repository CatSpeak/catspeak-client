// ============================================================================
// GALAXY VISUAL & SPECTRAL CONFIGURATION
// ============================================================================

/**
 * Độ sáng cộng thêm cho nền Ngân hà (0..1 mỗi kênh màu): 0.05 = sáng hơn 5%.
 * Áp dụng cho nền tinh vân (NEBULA_FS), nền khi tắt tinh vân (clearColor) và
 * nền Canvas 2D dự phòng. Nền CSS (#161925, GALAXY_PANEL_CLASS) đã cộng sẵn giá trị này.
 */
export const BACKGROUND_LIFT = 0.05

/**
 * Harvard Stellar Spectral Classes and reference colors.
 */
export const HARVARD_SPECTRAL_CLASSES = {
  O: { temp: 40000, color: [0.608, 0.690, 1.000], hex: "#9BB0FF", label: "Blue" },
  B: { temp: 18000, color: [0.749, 0.816, 1.000], hex: "#BFD0FF", label: "Blue-white" },
  A: { temp: 8500, color: [0.918, 0.941, 1.000], hex: "#EAF0FF", label: "White" },
  F: { temp: 6600, color: [1.000, 0.957, 0.898], hex: "#FFF4E5", label: "Warm white" },
  G: { temp: 5778, color: [1.000, 0.941, 0.690], hex: "#FFF0B0", label: "Yellow" },
  K: { temp: 4400, color: [1.000, 0.816, 0.604], hex: "#FFD09A", label: "Orange" },
  M: { temp: 3100, color: [1.000, 0.608, 0.459], hex: "#FF9B75", label: "Orange-red" },
}

/**
 * Maps the 4 vocabulary mastery states (aState 0..3) to visual spectral stages:
 * - 0: Unlearned - Class M Red Dwarf (Base 4.0px)
 * - 1: Learning - Class G Solar-type (Base 6.5px)
 * - 2: Mastered - Class B Blue-White (Base 10.5px)
 * - 3: Long-term - Class O Supergiant (Base 16.0px)
 */
export const STATE_SPECTRAL_STAGES = [
  {
    class: "M",
    temp: 3100,
    color: [1.000, 0.608, 0.459], // #FF9B75
    baseSize: 4.0,
  },
  {
    class: "G",
    temp: 5778,
    color: [1.000, 0.941, 0.690], // #FFF0B0
    baseSize: 6.5,
  },
  {
    class: "B",
    temp: 18000,
    color: [0.749, 0.816, 1.000], // #BFD0FF
    baseSize: 10.5,
  },
  {
    class: "O",
    temp: 40000,
    color: [0.608, 0.690, 1.000], // #9BB0FF
    baseSize: 16.0,
  },
]
