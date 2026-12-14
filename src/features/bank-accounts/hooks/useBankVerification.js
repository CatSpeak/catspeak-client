import { useCallback } from "react"
import {
  isValidAccountNumber,
  sanitizeAccountNumber,
} from "../utils/bankAccountUtils"

/**
 * Offline bank-account input helper (Ticket #20).
 *
 * The legacy VietQR account-lookup mutation is retired: verifying or enriching an
 * account now happens exclusively on the CatSpeak backend during the email-OTP
 * flow, so this hook performs **zero** network calls. It only normalizes the
 * double-entry account number and exposes the offline validity flags the form
 * needs, while keeping the previous return shape so legacy importers keep working.
 *
 * @param {{ bin?: string } | null} selectedBank - Selected catalog bank.
 * @param {string} accountNumber - Raw entered account number.
 * @param {boolean} [enabled=true] - Whether the helper is active.
 */
export default function useBankVerification(
  selectedBank,
  accountNumber,
  enabled = true,
) {
  const resetVerification = useCallback(() => {
    // No remote verification state to clear; kept for backwards compatibility.
  }, [])

  const cleanedAccountNumber = enabled
    ? sanitizeAccountNumber(accountNumber || "")
    : ""
  const isAccountNumberValid =
    enabled && isValidAccountNumber(cleanedAccountNumber)
  const bankBin = String(selectedBank?.bin || "").trim()
  const isBankSelected = /^[0-9]{6}$/.test(bankBin)

  return {
    cleanedAccountNumber,
    isAccountNumberValid,
    isBankSelected,
    // Legacy fields: the offline flow never looks up a holder name.
    verifiedName: "",
    verifyError: "",
    canBypass: false,
    isChecking: false,
    isVerifying: false,
    resetVerification,
  }
}
