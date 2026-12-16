import React from "react"

const BADGE =
  "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold"
const DEFAULT_TONE =
  "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"

const formatVnd = (value) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? `${amount.toLocaleString("vi-VN")} ₫` : "—"
}
const formatDateTime = (value) => {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })
}
const formatCode = (cert) =>
  [
    cert?.formSymbol || "03/TNCN",
    cert?.seriesSymbol,
    cert?.sequentialNumber != null
      ? String(cert.sequentialNumber).padStart(7, "0")
      : null,
  ]
    .filter(Boolean)
    .join(" · ")
const formatPeriod = (cert) =>
  [cert?.taxPeriodMonth, cert?.taxPeriodQuarter].filter(Boolean).join(" · ") ||
  (cert?.taxYear != null ? String(cert.taxYear) : "—")

const SignedMeta = ({ cert, ct }) => {
  if (cert?.status !== "Signed" || (!cert.signerFullName && !cert.signedAtUtc)) {
    return null
  }
  return (
    <p className="mt-1 text-[11px] text-[#6E788C] dark:text-neutral-400">
      {ct.signedBy || ""}: {cert.signerFullName || "—"} ·{" "}
      {formatDateTime(cert.signedAtUtc)}
    </p>
  )
}

const ReplacementBadges = ({ cert, ct }) => {
  if (
    cert?.replacementOfCertId == null &&
    cert?.replacedByCertificateId == null
  ) {
    return null
  }
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {cert.replacementOfCertId != null && (
        <span
          data-testid="pit-certificate-replaces"
          className={`${BADGE} ${DEFAULT_TONE}`}
        >
          {ct.replacesCert || ""} #{cert.replacementOfCertId}
        </span>
      )}
      {cert.replacedByCertificateId != null && (
        <span
          data-testid="pit-certificate-replaced-by"
          className={`${BADGE} border-rose-200 bg-rose-50 text-rose-700 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-300`}
        >
          {ct.replacedByCert || ""} #{cert.replacedByCertificateId}
        </span>
      )}
    </div>
  )
}

export default function PitCertificatesList({
  rows,
  ct,
  statusBadge,
  downloadButton,
}) {
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#DEE0E5] text-xs uppercase tracking-wide text-[#6E788C] dark:border-[#3F3F3F] dark:text-neutral-400">
              {[
                "certificate",
                "period",
                "gross",
                "pit",
                "net",
                "status",
                "actions",
              ].map((key) => (
                <th
                  key={key}
                  scope="col"
                  className={`px-2 py-2 font-semibold ${
                    ["gross", "pit", "net", "actions"].includes(key)
                      ? "text-right"
                      : ""
                  }`}
                >
                  {ct.columns?.[key] || ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cert) => (
              <tr
                key={cert.id}
                className="border-b border-[#DEE0E5]/60 align-top last:border-0 dark:border-[#2E2E2E]"
              >
                <td className="px-2 py-3">
                  <p className="whitespace-nowrap font-mono text-xs font-semibold text-[#14171F] dark:text-white">
                    {formatCode(cert)}
                  </p>
                  <SignedMeta cert={cert} ct={ct} />
                  <ReplacementBadges cert={cert} ct={ct} />
                </td>
                <td className="px-2 py-3 text-xs text-[#14171F] dark:text-neutral-200">
                  {formatPeriod(cert)}
                </td>
                <td className="px-2 py-3 text-right text-xs font-semibold tabular-nums text-[#14171F] dark:text-white">
                  {formatVnd(cert.grossIncomeVnd)}
                </td>
                <td className="px-2 py-3 text-right text-xs tabular-nums text-rose-700 dark:text-rose-300">
                  {formatVnd(cert.withheldPitVnd)}
                </td>
                <td className="px-2 py-3 text-right text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatVnd(cert.netPaidVnd)}
                </td>
                <td className="px-2 py-3">{statusBadge(cert.status)}</td>
                <td className="px-2 py-3 text-right">
                  {downloadButton(cert)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 lg:hidden">
        {rows.map((cert) => (
          <article
            key={cert.id}
            className="rounded-xl border border-[#DEE0E5] bg-white p-3 dark:border-[#3F3F3F] dark:bg-[#1E1E1E]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-mono text-xs font-semibold text-[#14171F] dark:text-white">
                  {formatCode(cert)}
                </p>
                <SignedMeta cert={cert} ct={ct} />
                <ReplacementBadges cert={cert} ct={ct} />
              </div>
              {statusBadge(cert.status)}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              <dt className="text-[#6E788C] dark:text-neutral-400">
                {ct.columns?.period || ""}
              </dt>
              <dd className="text-right font-medium text-[#14171F] dark:text-neutral-200">
                {formatPeriod(cert)}
              </dd>
              <dt className="text-[#6E788C] dark:text-neutral-400">
                {ct.columns?.gross || ""}
              </dt>
              <dd className="text-right font-semibold tabular-nums text-[#14171F] dark:text-white">
                {formatVnd(cert.grossIncomeVnd)}
              </dd>
              <dt className="text-[#6E788C] dark:text-neutral-400">
                {ct.columns?.pit || ""}
              </dt>
              <dd className="text-right tabular-nums text-rose-700 dark:text-rose-300">
                {formatVnd(cert.withheldPitVnd)}
              </dd>
              <dt className="text-[#6E788C] dark:text-neutral-400">
                {ct.columns?.net || ""}
              </dt>
              <dd className="text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatVnd(cert.netPaidVnd)}
              </dd>
            </dl>
            <div className="mt-3">{downloadButton(cert, "w-full")}</div>
          </article>
        ))}
      </div>
    </>
  )
}
