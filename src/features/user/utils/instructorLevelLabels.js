const LEVEL_LABEL_KEYS = {
  native: "levelNative",
  "vns 1": "levelVns1",
  "vns 2": "levelVns2",
  "vns 3": "levelVns3",
  "vns 4": "levelVns4",
  "vns 5": "levelVns5",
  "vns 6": "levelVns6",
}

/**
 * Localizes the level label shown in the instructor UI while the value sent to
 * the API stays the canonical "VNS 1".."VNS 6" / "Native".
 *
 * @param {string} level
 * @param {object} ins - t.profile.instructor dictionary
 * @returns {string}
 */
export const getInstructorLevelLabel = (level, ins) => {
  const raw = String(level ?? "")
  const key = raw.trim().toLowerCase().replace(/\s+/g, " ")
  const labelKey = LEVEL_LABEL_KEYS[key]
  return (labelKey && ins?.[labelKey]) || raw
}

export default getInstructorLevelLabel
