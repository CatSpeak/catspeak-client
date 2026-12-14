/**
 * Offline NAPAS 247 / EMVCo QR Payload generator (Ticket #20 / ADR-0004).
 *
 * Mirrors `cath-billing/Banks/NapasQrPayloadGenerator.cs` byte-for-byte so a teacher
 * payout QR can be rendered from CatSpeak-owned catalog data alone: no HTTP call and
 * no external QR image provider is ever involved.
 *
 * EMVCo Merchant-Presented Mode layout:
 *   00 payload format indicator            "01"
 *   01 point of initiation                 "11" static / "12" dynamic (amount present)
 *   38 NAPAS consumer account              38.00 AID "A000000727"
 *                                          38.01 beneficiary (00 BIN, 01 account number)
 *                                          38.02 service code "QRIBFTTA"
 *   53 currency                            "704" (VND)
 *   54 transaction amount                  integer VND (dynamic only)
 *   58 country code                        "VN"
 *   62.08 purpose / reference              normalized unsigned uppercase ASCII
 *   63.04 CRC-16/CCITT-FALSE               uppercase 4-hex over the payload incl. "6304"
 */

export const NAPAS_AID = "A000000727"
export const SERVICE_CODE_ACCOUNT_TRANSFER = "QRIBFTTA"
export const CURRENCY_VND = "704"
export const COUNTRY_VN = "VN"
export const MAX_ACCOUNT_NUMBER_LENGTH = 19
export const MIN_ACCOUNT_NUMBER_LENGTH = 6
export const MAX_PURPOSE_LENGTH = 25

/**
 * Well-known NAPAS 247 BINs by bank short name. Used only when a caller supplies a
 * legacy `bankName` instead of a numeric `bankBin` (e.g. older deposit-info payloads).
 */
export const BANK_BIN_BY_SHORT_NAME = Object.freeze({
  ACB: "970416",
  VCB: "970436",
  TCB: "970407",
  MBB: "970422",
  BIDV: "970418",
  VTB: "970415",
  VPB: "970432",
  TPB: "970423",
  STB: "970403",
  VIB: "970441",
  SHB: "970443",
  HDB: "970437",
  OCB: "970448",
  MSB: "970426",
  VBA: "970405",
  LPB: "970449",
  SEAB: "970440",
  EIB: "970431",
  SCB: "970429",
  NAB: "970428",
  ABB: "970425",
  PGB: "970430",
  PVC: "970439",
})

const BANK_BIN_ALIASES = {
  ...BANK_BIN_BY_SHORT_NAME,
  VIETCOMBANK: "970436",
  TECHCOMBANK: "970407",
  MBBANK: "970422",
  VIETINBANK: "970415",
  AGRIBANK: "970405",
  SACOMBANK: "970403",
  SEABANK: "970440",
  EXIMBANK: "970431",
  LPBANK: "970449",
  NAMABANK: "970428",
  ABBANK: "970425",
  PGBANK: "970430",
  HDBANK: "970437",
  VPBANK: "970432",
  TPBANK: "970423",
  MSBBANK: "970426",
  OCBANK: "970448",
  SHBBANK: "970443",
  VIBBANK: "970441",
  BIDVBANK: "970418",
  PVCOMBANK: "970439",
  DONGABANK: "970440",
}

const BIN_PATTERN = /^[0-9]{6}$/
const ACCOUNT_NUMBER_PATTERN = /^[a-zA-Z0-9]+$/
const COMBINING_MARKS_PATTERN = /[\u0300-\u036f]/g
const PRINTABLE_ASCII_PATTERN = /^[\x20-\x7e]+$/

/**
 * Resolves a clean 6-digit NAPAS BIN from an explicit `bankBin` or a legacy `bankName`.
 * Returns an empty string when it cannot be resolved safely (fail closed).
 *
 * @param {{ bankBin?: string, bankName?: string }} input
 * @returns {string}
 */
export const resolveBankBin = ({ bankBin, bankName } = {}) => {
  const explicit = String(bankBin ?? "").trim()
  if (BIN_PATTERN.test(explicit)) return explicit

  const rawName = String(bankName ?? "").trim().toUpperCase()
  if (!rawName) return ""
  if (BANK_BIN_ALIASES[rawName]) return BANK_BIN_ALIASES[rawName]

  // Tolerate a descriptive label such as "ACB - Ngan hang A Chau".
  const leadingToken = rawName.split(/[^A-Z0-9]+/).filter(Boolean)[0] || ""
  return BANK_BIN_ALIASES[leadingToken] || ""
}

/**
 * Normalizes a value to unsigned uppercase ASCII: `đ → d`, `Đ → D`, NFD diacritics
 * stripped, everything outside `[A-Z0-9 ]` removed, whitespace collapsed, trimmed.
 *
 * @param {string} value
 * @returns {string}
 */
export const normalizeUnsignedAscii = (value) => {
  if (!value || typeof value !== "string") return ""
  const replaced = value.trim().replace(/đ/g, "d").replace(/Đ/g, "D")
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
 * Normalizes the optional `62.08` purpose/reference and truncates it to the NAPAS limit.
 *
 * @param {string} purpose
 * @returns {string}
 */
export const normalizeNapasPurpose = (purpose) => {
  const normalized = normalizeUnsignedAscii(purpose)
  return normalized.length <= MAX_PURPOSE_LENGTH
    ? normalized
    : normalized.slice(0, MAX_PURPOSE_LENGTH).trimEnd()
}

/**
 * CRC-16/CCITT-FALSE (`poly 0x1021`, `init 0xFFFF`, `xorOut 0x0000`, no reflection)
 * rendered as uppercase 4-hex.
 *
 * @param {string} payload
 * @returns {string}
 */
export const crc16CcittFalse = (payload) => {
  let crc = 0xffff
  const bytes = new TextEncoder().encode(String(payload ?? ""))
  for (const value of bytes) {
    crc ^= value << 8
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0")
}

const emvField = (id, value) => {
  if (value.length > 99) {
    throw new Error(`EMVCo field ${id} exceeds the two-digit length limit.`)
  }
  return `${id}${String(value.length).padStart(2, "0")}${value}`
}

const buildPayload = ({ bankBin, bankName, accountNumber, amountVnd, purpose, isDynamic }) => {
  const bin = resolveBankBin({ bankBin, bankName })
  if (!bin) return ""

  const account = String(accountNumber ?? "").trim()
  if (account.length < MIN_ACCOUNT_NUMBER_LENGTH) return ""
  if (account.length > MAX_ACCOUNT_NUMBER_LENGTH) return ""
  if (!ACCOUNT_NUMBER_PATTERN.test(account)) return ""

  const hasSuppliedAmount = amountVnd !== undefined && amountVnd !== null
  const amount = Number(amountVnd)
  const flooredAmount = Math.floor(amount)

  // Fail closed: mirrors `NapasQrPayloadGenerator.BuildPayload`, where any supplied
  // amount (or an explicitly dynamic QR) must be a positive integer VND value.
  if (hasSuppliedAmount || isDynamic) {
    if (!Number.isFinite(amount) || flooredAmount <= 0) return ""
  }

  const dynamic = hasSuppliedAmount || Boolean(isDynamic)

  const beneficiary = emvField("00", bin) + emvField("01", account)
  const consumerAccount =
    emvField("00", NAPAS_AID) + emvField("01", beneficiary) + emvField("02", SERVICE_CODE_ACCOUNT_TRANSFER)

  let payload = ""
  payload += emvField("00", "01")
  payload += emvField("01", dynamic ? "12" : "11")
  payload += emvField("38", consumerAccount)
  payload += emvField("53", CURRENCY_VND)
  if (dynamic) payload += emvField("54", String(flooredAmount))
  payload += emvField("58", COUNTRY_VN)

  const normalizedPurpose = normalizeNapasPurpose(purpose)
  if (normalizedPurpose) payload += emvField("62", emvField("08", normalizedPurpose))

  payload += "6304"
  return `${payload}${crc16CcittFalse(payload)}`
}

/**
 * Builds a deterministic NAPAS 247 EMVCo payload. Returns an empty string (fail closed)
 * for an invalid BIN, an account number outside the 6-19 alphanumeric NAPAS limit, or a
 * dynamic QR whose amount is missing, non-numeric, zero or negative.
 *
 * @param {Object} input
 * @param {string} [input.bankBin] 6-digit NAPAS BIN (or a known short name).
 * @param {string} [input.bankName] Legacy bank short name used when `bankBin` is absent.
 * @param {string} input.accountNumber Alphanumeric account number (6-19 chars).
 * @param {number} [input.amountVnd] VND amount; a positive integer produces a dynamic QR.
 * @param {string} [input.purpose] Transfer purpose/reference (tag 62.08).
 * @param {boolean} [input.isDynamic] Mark the QR dynamic; still requires a positive amount.
 * @returns {string}
 */
export const generateNapasQrPayload = (input = {}) => {
  try {
    return buildPayload(input || {})
  } catch {
    return ""
  }
}

/**
 * Accepts a backend-supplied payload only when it is a printable-ASCII EMVCo string
 * whose trailing CRC-16/CCITT-FALSE actually matches its own bytes.
 *
 * @param {unknown} payload
 * @returns {boolean}
 */
export const isValidNapasQrPayload = (payload) => {
  if (typeof payload !== "string") return false
  const value = payload.trim()
  if (value.length < 20 || value.length > 1024) return false
  if (!PRINTABLE_ASCII_PATTERN.test(value)) return false
  if (!value.startsWith("000201")) return false
  if (!/6304[0-9A-F]{4}$/.test(value)) return false
  return crc16CcittFalse(value.slice(0, -4)) === value.slice(-4)
}

/**
 * Picks the payload to encode: a trusted backend payload when it validates, otherwise a
 * freshly generated one. Always an empty string when neither is available.
 *
 * @param {Object} input see {@link generateNapasQrPayload}
 * @param {string} [input.napasQrPayload] Backend-provided payload candidate.
 * @returns {string}
 */
export const resolveNapasQrPayload = ({ napasQrPayload, ...input } = {}) => {
  if (isValidNapasQrPayload(napasQrPayload)) return napasQrPayload.trim()
  return generateNapasQrPayload(input)
}
