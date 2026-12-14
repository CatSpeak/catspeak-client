/** NAPAS 247 account-number limits (Ticket #20): 6-19 alphanumeric characters. */
export const ACCOUNT_NUMBER_MIN_LENGTH = 6
export const ACCOUNT_NUMBER_MAX_LENGTH = 19

/** Normalized account holder name limits enforced by the billing backend. */
export const ACCOUNT_HOLDER_MIN_LENGTH = 2
export const ACCOUNT_HOLDER_MAX_LENGTH = 70

/** Masked account-number prefix, e.g. `••••1234`. */
export const MASKED_ACCOUNT_PREFIX = "\u2022\u2022\u2022\u2022"

const ACCOUNT_NUMBER_PATTERN = /^[a-zA-Z0-9]{6,19}$/
const ACCOUNT_HOLDER_PATTERN = /^[A-Z0-9 ]{2,70}$/
const COMBINING_MARKS_PATTERN = /[\u0300-\u036f]/g
const SAFE_BANK_LOGO_KEY = /^banks\/[a-z0-9][a-z0-9._-]*\.(?:svg|png|webp)$/i
const SAFE_BANK_LOGO_PATH = /^\/images\/banks\/[a-z0-9][a-z0-9._-]*\.(?:svg|png|webp)$/i

/**
 * Resolves a catalog `logoKey` such as `banks/acb.svg` to a same-origin
 * `/images/banks/acb.svg` path. Returns an empty string (fail closed) for anything
 * that is not a clean relative asset key, so no external URL can ever be rendered.
 *
 * @param {unknown} logoKey
 * @returns {string}
 */
export const resolveBankLogoSrc = (logoKey) => {
  if (typeof logoKey !== "string") return ""
  const key = logoKey.trim().toLowerCase()
  return SAFE_BANK_LOGO_KEY.test(key) ? `/images/${key}` : ""
}

/**
 * Accepts a legacy `logo` value only when it is already a clean same-origin
 * `/images/banks/<name>.<ext>` path; any absolute/external URL fails closed.
 *
 * @param {unknown} logo
 * @returns {string}
 */
export const resolveLegacyBankLogoSrc = (logo) => {
  if (typeof logo !== "string") return ""
  const value = logo.trim()
  return SAFE_BANK_LOGO_PATH.test(value) ? value : ""
}

/**
 * Strips non-digit characters from string input for numeric fields.
 *
 * @param {string} val
 * @returns {string}
 */
export const sanitizeNumericInput = (val) => {
  if (typeof val !== "string") return ""
  return val.replace(/\D/g, "")
}

/**
 * Sanitizes a bank account number to the NAPAS 247 alphabet (alphanumeric only) and
 * caps it at 19 characters.
 *
 * @param {string} val
 * @returns {string}
 */
export const sanitizeAccountNumber = (val) => {
  if (typeof val !== "string") return ""
  return val.replace(/[^a-zA-Z0-9]/g, "").slice(0, ACCOUNT_NUMBER_MAX_LENGTH)
}

/**
 * Checks whether an account number matches the NAPAS 247 contract
 * (6-19 alphanumeric characters).
 *
 * @param {string} val
 * @returns {boolean}
 */
export const isValidAccountNumber = (val) => {
  if (typeof val !== "string") return false
  return ACCOUNT_NUMBER_PATTERN.test(val)
}

/**
 * Normalizes an account holder name to unsigned uppercase ASCII: `đ → d`, `Đ → D`,
 * NFD diacritics stripped, everything outside `[A-Z0-9 ]` removed, whitespace
 * collapsed, trimmed and uppercased (e.g. "Nguyễn Văn A" → "NGUYEN VAN A").
 *
 * @param {string} val
 * @returns {string}
 */
export const normalizeAccountHolderName = (val) => {
  if (!val || typeof val !== "string") return ""
  const replaced = val.trim().replace(/đ/g, "d").replace(/Đ/g, "D")
  const decomposed = replaced.normalize("NFD").replace(COMBINING_MARKS_PATTERN, "")
  let result = ""
  for (const character of decomposed) {
    if (/[A-Za-z0-9]/.test(character)) {
      result += character.toUpperCase()
    } else if (/\s/.test(character)) {
      if (result.length > 0 && !result.endsWith(" ")) result += " "
    }
  }
  return result.trimEnd()
}

/**
 * Checks if a (raw or normalized) account holder name is valid: 2-70 characters of
 * `[A-Z0-9 ]` after normalization.
 *
 * @param {string} val
 * @returns {boolean}
 */
export const isValidAccountHolderName = (val) => {
  const normalized = normalizeAccountHolderName(val)
  return ACCOUNT_HOLDER_PATTERN.test(normalized)
}

/**
 * Renders the masked account-number form the API returns (`••••1234`). Accepts either an
 * already-masked value or a plaintext number/last-4 snippet and never exposes more than
 * the final four alphanumeric characters.
 *
 * @param {string|number} maskedOrLast4
 * @returns {string}
 */
export const maskBankAccountNumber = (maskedOrLast4) => {
  if (maskedOrLast4 === null || maskedOrLast4 === undefined) {
    return MASKED_ACCOUNT_PREFIX
  }
  const characters = String(maskedOrLast4).replace(/[^0-9A-Za-z]/g, "")
  if (!characters) return MASKED_ACCOUNT_PREFIX
  const last4 =
    characters.length <= 4 ? characters : characters.slice(-4)
  return `${MASKED_ACCOUNT_PREFIX}${last4}`
}
