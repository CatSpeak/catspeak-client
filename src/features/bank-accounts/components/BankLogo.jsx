import React, { useState } from "react"
import {
  resolveBankLogoSrc,
  resolveLegacyBankLogoSrc,
} from "../utils/bankAccountUtils"

/**
 * Internal bank logo (Ticket #20). The catalog only stores a static asset key such as
 * `banks/acb.svg`; it is resolved to a same-origin `/images/...` path and never to an
 * external QR-provider URL. When the asset is missing or the key is not a clean
 * `banks/<name>.<ext>` key, a self-contained SVG initials badge is rendered instead.
 */
const initialsOf = (name) =>
  String(name || "")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 2)
    .toUpperCase() || "?"

export default function BankLogo({
  logoKey,
  logo,
  name,
  size = 56,
  className = "",
}) {
  const [hasError, setHasError] = useState(false)
  const src = resolveBankLogoSrc(logoKey) || resolveLegacyBankLogoSrc(logo)
  const label = name || "Bank"

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setHasError(true)}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-xl border border-border bg-white object-contain p-1 dark:border-[#3F3F3F] ${className}`}
      />
    )
  }

  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className={`shrink-0 ${className}`}
    >
      <rect width="40" height="40" rx="11" fill="#EFF4FF" />
      <text
        x="20"
        y="25"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fontFamily="inherit"
        fill="#2E6FE8"
      >
        {initialsOf(name)}
      </text>
    </svg>
  )
}
