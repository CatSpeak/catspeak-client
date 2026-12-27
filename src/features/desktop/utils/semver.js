/**
 * Pure SemVer 2.0.0 comparison helpers for Catspeak Desktop update checks.
 */

const SEMVER_PATTERN =
  /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

const NUMERIC_ID = /^\d+$/

export function parseSemver(raw) {
  if (typeof raw !== "string") return null
  const match = raw.trim().match(SEMVER_PATTERN)
  if (!match) return null

  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (
    !Number.isSafeInteger(major) ||
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(patch)
  ) {
    return null
  }

  const prerelease = match[4]
    ? match[4].split(".").map((part) => (NUMERIC_ID.test(part) ? Number(part) : part))
    : []

  return { major, minor, patch, prerelease }
}

export function compareSemver(aRaw, bRaw) {
  const a = parseSemver(aRaw)
  const b = parseSemver(bRaw)
  if (!a || !b) return null

  if (a.major !== b.major) return a.major > b.major ? 1 : -1
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1

  const aPre = a.prerelease
  const bPre = b.prerelease
  if (aPre.length === 0 && bPre.length === 0) return 0
  if (aPre.length === 0) return 1
  if (bPre.length === 0) return -1

  const maxLen = Math.max(aPre.length, bPre.length)
  for (let i = 0; i < maxLen; i += 1) {
    if (i >= aPre.length) return -1
    if (i >= bPre.length) return 1

    const left = aPre[i]
    const right = bPre[i]
    if (left === right) continue

    const leftIsNum = typeof left === "number"
    const rightIsNum = typeof right === "number"
    if (leftIsNum && rightIsNum) return left > right ? 1 : -1
    // SemVer 2.0.0 §11.4.3: numeric identifiers always have lower precedence
    // than non-numeric identifiers.
    if (leftIsNum && !rightIsNum) return -1
    if (!leftIsNum && rightIsNum) return 1
    return left > right ? 1 : -1
  }

  return 0
}

export function isNewerDesktopVersion(currentVersion, latestVersion) {
  const diff = compareSemver(latestVersion, currentVersion)
  return diff === 1
}
