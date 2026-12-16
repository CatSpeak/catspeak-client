import React from "react"
import { useNavigate } from "react-router-dom"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Landmark,
  Lock,
  ShieldCheck,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const TONES = {
  ok: "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200 dark:hover:bg-emerald-950/50",
  warn: "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:bg-amber-950/50",
  danger:
    "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-red-900/60 dark:bg-red-950/20 dark:text-rose-200 dark:hover:bg-red-950/40",
}

const STATE_TONES = {
  Verified: "ok",
  Clear: "ok",
  Unverified: "warn",
  NeedsUpdate: "warn",
  B2BPending: "warn",
  TaxPending: "warn",
  NameMismatchReview: "danger",
  Missing: "danger",
  HardBlock: "danger",
  ClawbackReceivable: "danger",
  ManualHold: "danger",
}

const resolveBankState = (overview) => {
  if (!overview?.readiness) return "Missing"
  const r = overview.readiness
  const blocking = Array.isArray(r.blockingReasons) ? r.blockingReasons : []
  const warnings = Array.isArray(r.warningReasons) ? r.warningReasons : []
  if (r.hasVerifiedBankAccount) return "Verified"
  if (r.isBankInNameMismatchReview || blocking.includes("NAME_MISMATCH_REVIEW_OPEN"))
    return "NameMismatchReview"
  if (blocking.includes("BANK_CATALOG_UNSUPPORTED")) return "NeedsUpdate"
  if (
    r.bankShortName ||
    r.bankBin ||
    r.accountNumberLast4 ||
    warnings.includes("BANK_UNVERIFIED_TIER1")
  )
    return "Unverified"
  return "Missing"
}

const resolveTaxState = (readiness = {}) => {
  if (readiness.hasVerifiedTaxProfile) {
    return readiness.requiresB2BInvoice ? "B2BPending" : "Verified"
  }
  if (readiness.taxVerificationStatus === "Rejected") return "HardBlock"
  return "TaxPending"
}

const resolveHoldState = (overview) => {
  const r = overview?.readiness || {}
  const debt = Number(r.clawbackDebtVnd || 0) || Number(overview?.clawbackReceivableVnd || 0)
  if (r.hasClawbackDebt || debt > 0) return "ClawbackReceivable"
  if (r.hasAccountFreezeOrManualHold) return "ManualHold"
  return "Clear"
}

const TeacherReadinessStrip = ({ overview, onSelectSubTab, onFocusHolds }) => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const rt = t.billing?.payouts?.readiness || {}
  const readiness = overview?.readiness || {}

  const bankState = resolveBankState(overview)
  const taxState = resolveTaxState(readiness)
  const holdState = resolveHoldState(overview)

  const stateLabel = (group, state) => rt[group]?.[state] || state

  const gates = [
    {
      id: "bank",
      title: rt.bankGate || "",
      state: bankState,
      label: stateLabel("bankStates", bankState),
      hint: rt.bankHint || "",
      Icon: Landmark,
      onClick: () => navigate("/setting/instructor"),
    },
    {
      id: "tax",
      title: rt.taxGate || "",
      state: taxState,
      label: stateLabel("taxStates", taxState),
      hint: readiness.requiresB2BInvoice ? rt.b2bHint || "" : rt.taxHint || "",
      Icon: ShieldCheck,
      onClick: () =>
        onSelectSubTab?.(readiness.requiresB2BInvoice ? "b2b" : "tax"),
    },
    {
      id: "holds",
      title: rt.clawbackGate || "",
      state: holdState,
      label: stateLabel("holdStates", holdState),
      hint: rt.holdsHint || "",
      Icon: holdState === "Clear" ? CheckCircle2 : AlertTriangle,
      onClick: () => onFocusHolds?.(),
    },
  ]

  return (
    <section
      aria-label={rt.regionLabel || ""}
      className="rounded-xl border border-[#DEE0E5] bg-white p-3 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-4"
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#6E788C] dark:text-neutral-400">
        <Lock aria-hidden="true" className="h-3.5 w-3.5" />
        {rt.title || ""}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {gates.map((gate) => {
          const Icon = gate.Icon
          const tone = TONES[STATE_TONES[gate.state] || "warn"]
          return (
            <button
              key={gate.id}
              type="button"
              data-testid={`readiness-gate-${gate.id}`}
              onClick={gate.onClick}
              aria-label={`${gate.title}: ${gate.label}`}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B] ${tone}`}
            >
              <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-80">
                  {gate.title}
                </span>
                <span className="block text-sm font-bold">{gate.label}</span>
                <span className="block text-[11px] opacity-90">{gate.hint}</span>
              </span>
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default TeacherReadinessStrip
