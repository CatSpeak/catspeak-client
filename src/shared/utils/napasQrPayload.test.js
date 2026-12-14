import { describe, expect, it } from "vitest"
import {
  BANK_BIN_BY_SHORT_NAME,
  MAX_ACCOUNT_NUMBER_LENGTH,
  crc16CcittFalse,
  generateNapasQrPayload,
  isValidNapasQrPayload,
  normalizeNapasPurpose,
  normalizeUnsignedAscii,
  resolveBankBin,
  resolveNapasQrPayload,
} from "./napasQrPayload"

/**
 * Independent, table-driven CRC-16/CCITT-FALSE implementation used only by this
 * test so the module's bit-loop is cross-checked against a second code path.
 */
const CRC_TABLE = (() => {
  const table = new Uint16Array(256)
  for (let index = 0; index < 256; index += 1) {
    let crc = index << 8
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
    table[index] = crc
  }
  return table
})()

const referenceCrc = (value) => {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(value)) {
    crc = ((crc << 8) ^ CRC_TABLE[((crc >> 8) ^ byte) & 0xff]) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, "0")
}

const referenceField = (id, value) =>
  `${id}${String(value.length).padStart(2, "0")}${value}`

const referencePayload = ({ bin, account, amount, purpose }) => {
  const beneficiary = referenceField("00", bin) + referenceField("01", account)
  const consumer =
    referenceField("00", "A000000727") +
    referenceField("01", beneficiary) +
    referenceField("02", "QRIBFTTA")
  let payload =
    referenceField("00", "01") +
    referenceField("01", amount ? "12" : "11") +
    referenceField("38", consumer) +
    referenceField("53", "704")
  if (amount) payload += referenceField("54", String(amount))
  payload += referenceField("58", "VN")
  if (purpose) payload += referenceField("62", referenceField("08", purpose))
  payload += "6304"
  return payload + referenceCrc(payload)
}

describe("napasQrPayload CRC-16/CCITT-FALSE", () => {
  it("matches the canonical CRC check value for '123456789'", () => {
    expect(crc16CcittFalse("123456789")).toBe("29B1")
    expect(referenceCrc("123456789")).toBe("29B1")
  })

  it("is uppercase 4-hex for arbitrary payloads", () => {
    expect(crc16CcittFalse("6304")).toMatch(/^[0-9A-F]{4}$/)
    expect(crc16CcittFalse("6304")).toBe(referenceCrc("6304"))
  })
})

describe("generateNapasQrPayload dynamic EMVCo vector", () => {
  it("matches an independently assembled NAPAS 247 payload byte-for-byte", () => {
    const payload = generateNapasQrPayload({
      bankBin: "970436",
      accountNumber: "123456",
      amountVnd: 50000,
      purpose: "Thanh toan don hang",
    })

    expect(payload).toBe(
      referencePayload({
        bin: "970436",
        account: "123456",
        amount: 50000,
        purpose: "THANH TOAN DON HANG",
      }),
    )

    // Structural assertions on the EMVCo TLV layout.
    expect(payload.startsWith("000201")).toBe(true)
    expect(payload).toContain("010212")
    expect(payload).toContain("A000000727")
    expect(payload).toContain("QRIBFTTA")
    expect(payload).toContain("5303704")
    expect(payload).toContain("5405" + "50000")
    expect(payload).toContain("5802VN")
    expect(payload).toContain("6223" + "0819" + "THANH TOAN DON HANG")
    expect(payload.slice(-8, -4)).toBe("6304")
    expect(payload.slice(-4)).toBe(referenceCrc(payload.slice(0, -4)))
    expect(isValidNapasQrPayload(payload)).toBe(true)
  })

  it("floors the amount to an integer", () => {
    const payload = generateNapasQrPayload({
      bankBin: "970416",
      accountNumber: "30218037",
      amountVnd: 100000.87,
    })
    expect(payload).toContain("5406" + "100000")
  })

  it("produces a static QR without an amount", () => {
    const payload = generateNapasQrPayload({
      bankBin: "970436",
      accountNumber: "123456",
    })
    expect(payload).toContain("010211")
    expect(payload).not.toContain("540")
    expect(payload).not.toContain("6208")
    expect(isValidNapasQrPayload(payload)).toBe(true)
  })

  it("keeps the QR dynamic when isDynamic is combined with a valid amount", () => {
    const payload = generateNapasQrPayload({
      bankBin: "970436",
      accountNumber: "123456",
      amountVnd: 75000,
      isDynamic: true,
    })
    expect(payload).toContain("010212")
    expect(payload).toContain("5405" + "75000")
    expect(isValidNapasQrPayload(payload)).toBe(true)
  })

  it("resolves a legacy bank short name when bankBin is absent", () => {
    const payload = generateNapasQrPayload({
      bankName: "ACB",
      accountNumber: "30218037",
      amountVnd: 100000,
    })
    expect(payload).toContain("970416")
    expect(payload).toContain("30218037")
    expect(payload).toContain("5406" + "100000")
    expect(isValidNapasQrPayload(payload)).toBe(true)
  })

  it("fails closed for zero, negative, fractional or missing dynamic amounts", () => {
    const base = { bankName: "ACB", accountNumber: "30218037" }
    expect(generateNapasQrPayload({ ...base, amountVnd: 0 })).toBe("")
    expect(generateNapasQrPayload({ ...base, amountVnd: -100 })).toBe("")
    expect(generateNapasQrPayload({ ...base, amountVnd: 0.5 })).toBe("")
    expect(generateNapasQrPayload({ ...base, amountVnd: "abc" })).toBe("")
    expect(generateNapasQrPayload({ ...base, isDynamic: true })).toBe("")
  })

  it("emits a static QR when no amount is supplied and isDynamic is untouched", () => {
    const payload = generateNapasQrPayload({
      bankName: "ACB",
      accountNumber: "30218037",
    })
    expect(payload).toContain("010211")
    expect(payload).not.toContain("540")
    expect(isValidNapasQrPayload(payload)).toBe(true)
  })
})

describe("generateNapasQrPayload fail-closed contract", () => {
  it("returns an empty string for an account number longer than 19 characters", () => {
    const tooLong = "9".repeat(MAX_ACCOUNT_NUMBER_LENGTH + 1)
    expect(generateNapasQrPayload({ bankBin: "970436", accountNumber: tooLong })).toBe("")
    expect(
      generateNapasQrPayload({
        bankBin: "970436",
        accountNumber: tooLong,
        amountVnd: 1000,
      }),
    ).toBe("")
  })

  it("returns an empty string for short, non-alphanumeric or unknown BIN input", () => {
    expect(generateNapasQrPayload({ bankBin: "970436", accountNumber: "12345" })).toBe("")
    expect(generateNapasQrPayload({ bankBin: "970436", accountNumber: "12345-6" })).toBe("")
    expect(generateNapasQrPayload({ bankBin: "12345", accountNumber: "123456" })).toBe("")
    expect(generateNapasQrPayload({ bankBin: "", accountNumber: "123456" })).toBe("")
    expect(generateNapasQrPayload({})).toBe("")
  })

  it("never emits a payload whose CRC does not verify", () => {
    const payload = generateNapasQrPayload({
      bankBin: "970422",
      accountNumber: "0123456789",
      amountVnd: 250000,
      purpose: "COC VOUCHER VC100",
    })
    expect(isValidNapasQrPayload(payload)).toBe(true)
    const tampered = payload.slice(0, -1) + (payload.endsWith("0") ? "1" : "0")
    expect(isValidNapasQrPayload(tampered)).toBe(false)
    expect(isValidNapasQrPayload("javascript:alert(1)")).toBe(false)
    expect(isValidNapasQrPayload("https://example.com/qr.png")).toBe(false)
  })
})

describe("NAPAS text normalization", () => {
  it("strips Vietnamese diacritics including Đ/đ and uppercases", () => {
    expect(normalizeUnsignedAscii("Nguyễn Văn Đức")).toBe("NGUYEN VAN DUC")
    expect(normalizeUnsignedAscii("  đỗ   thị   hạnh  ")).toBe("DO THI HANH")
  })

  it("drops characters outside [A-Z0-9 ] to keep HTML/URL syntax out of the QR", () => {
    expect(normalizeUnsignedAscii("<script>alert(1)</script>")).toBe("SCRIPTALERT1SCRIPT")
    expect(normalizeUnsignedAscii("VC100 / CatSpeak")).toBe("VC100 CATSPEAK")
  })

  it("truncates the 62.08 purpose to 25 characters", () => {
    const purpose = normalizeNapasPurpose("A".repeat(40))
    expect(purpose).toHaveLength(25)
  })
})

describe("bank BIN resolution", () => {
  it("maps well-known catalog short names", () => {
    expect(resolveBankBin({ bankName: "ACB" })).toBe("970416")
    expect(resolveBankBin({ bankName: "VCB" })).toBe("970436")
    expect(resolveBankBin({ bankName: "vcb" })).toBe("970436")
    expect(resolveBankBin({ bankName: "Vietcombank" })).toBe("970436")
    expect(BANK_BIN_BY_SHORT_NAME.ACB).toBe("970416")
  })

  it("prefers an explicit 6-digit BIN and fails closed otherwise", () => {
    expect(resolveBankBin({ bankBin: "970423", bankName: "ACB" })).toBe("970423")
    expect(resolveBankBin({ bankBin: "97042" })).toBe("")
    expect(resolveBankBin({ bankName: "Unknown Bank" })).toBe("")
    expect(resolveBankBin({})).toBe("")
  })
})

describe("resolveNapasQrPayload", () => {
  it("accepts a backend payload only when its CRC verifies", () => {
    const generated = generateNapasQrPayload({
      bankBin: "970416",
      accountNumber: "30218037",
      amountVnd: 100000,
      purpose: "VC100",
    })
    expect(
      resolveNapasQrPayload({ napasQrPayload: generated, bankBin: "970416", accountNumber: "30218037" }),
    ).toBe(generated)
  })

  it("regenerates deterministically when the supplied payload is invalid", () => {
    const expected = generateNapasQrPayload({
      bankBin: "970416",
      accountNumber: "30218037",
      amountVnd: 100000,
      purpose: "VC100",
    })
    expect(
      resolveNapasQrPayload({
        napasQrPayload: "https://img.example.com/qr.png",
        bankBin: "970416",
        accountNumber: "30218037",
        amountVnd: 100000,
        purpose: "VC100",
      }),
    ).toBe(expected)
  })
})
