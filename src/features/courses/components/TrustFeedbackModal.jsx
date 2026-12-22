import React, { useState } from "react"
import {
  ShieldCheck,
  Star,
  Clock,
  AlertCircle,
  CheckCircle2,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useSubmitStudentTrustFeedbackMutation } from "@/store/api/teacherTrustApi"

const DIMENSIONS = [
  { key: "clarityScore", labelKey: "clarity" },
  { key: "organizationScore", labelKey: "organization" },
  { key: "interactionScore", labelKey: "interaction" },
  { key: "supportScore", labelKey: "support" },
]

const SCORE_VALUES = [1, 2, 3, 4, 5]

const FALLBACK_LABELS = {
  clarity: "Clarity",
  organization: "Organization",
  interaction: "Interaction",
  support: "Support",
}

const INITIAL_SCORES = {
  clarityScore: 0,
  organizationScore: 0,
  interactionScore: 0,
  supportScore: 0,
}

const resolveErrorMessage = (err, tf) => {
  const errors = tf?.errors || {}
  const status = Number(err?.status)
  switch (status) {
    case 409:
      return errors.alreadySubmitted || "You have already submitted feedback."
    case 410:
      return errors.expired || "This feedback request has expired."
    case 403:
      return errors.forbidden || "You are not allowed to submit feedback."
    case 404:
      return errors.notFound || "This session could not be found."
    case 400:
      return errors.validation || "Please check your ratings and try again."
    default:
      return errors.generic || "Something went wrong. Please try again."
  }
}

const TrustFeedbackModalBody = ({ open, invite, onClose, onSubmitted, tf }) => {
  const [submitFeedback, { isLoading }] = useSubmitStudentTrustFeedbackMutation()
  const [scores, setScores] = useState(INITIAL_SCORES)
  const [errorMessage, setErrorMessage] = useState("")
  const [showRequired, setShowRequired] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [now] = useState(() => Date.now())

  const inviteId = invite?.inviteId ?? null

  const expiresMs = invite?.expiresAtUtc ? Date.parse(invite.expiresAtUtc) : NaN
  const remainingMs = Number.isFinite(expiresMs) ? expiresMs - now : NaN
  const isExpired = Number.isFinite(remainingMs) && remainingMs <= 0
  const hoursLeft = Number.isFinite(remainingMs)
    ? Math.max(0, Math.ceil(remainingMs / 3600000))
    : 0

  const dimensions = tf.dimensions || {}
  const hints = tf.dimensionHints || {}
  const ariaTemplate = tf.ratingAria || "{{dimension}}"

  const handleSelectScore = (dimensionKey, score) => {
    if (isLoading) return
    setScores((prev) => ({ ...prev, [dimensionKey]: score }))
    setErrorMessage("")
    setShowRequired(false)
  }

  const allScoresValid = DIMENSIONS.every(({ key }) => {
    const value = scores[key]
    return Number.isInteger(value) && value >= 1 && value <= 5
  })

  const handleSubmit = async () => {
    if (isLoading) return
    if (!allScoresValid) {
      setShowRequired(true)
      return
    }
    if (!inviteId) {
      setErrorMessage(tf.errors?.notFound || "This session could not be found.")
      return
    }
    setShowRequired(false)
    setErrorMessage("")
    try {
      await submitFeedback({
        inviteId,
        clarityScore: scores.clarityScore,
        organizationScore: scores.organizationScore,
        interactionScore: scores.interactionScore,
        supportScore: scores.supportScore,
      }).unwrap()
      setSubmitted(true)
      if (typeof onSubmitted === "function") {
        onSubmitted(inviteId)
      }
    } catch (err) {
      setErrorMessage(resolveErrorMessage(err, tf))
    }
  }

  const renderBody = () => {
    if (submitted) {
      return (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            <CheckCircle2 size={34} aria-hidden="true" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {tf.successTitle || "Thank you for your feedback!"}
          </h3>
          <p className="max-w-sm text-sm text-gray-600 dark:text-gray-300">
            {tf.successDesc || "Your feedback has been submitted successfully."}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#990011] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#7a000d] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
          >
            {tf.close || "Close"}
          </button>
        </div>
      )
    }

    const sessionNumber = invite?.sessionNumber
    const sessionDate = invite?.sessionDate || ""
    const sessionStart = invite?.sessionStartTime || ""
    const sessionEnd = invite?.sessionEndTime || ""
    const timeRange =
      sessionStart && sessionEnd
        ? `${sessionStart} – ${sessionEnd}`
        : sessionStart || sessionEnd
    const sessionLine = [
      sessionNumber !== undefined &&
      sessionNumber !== null &&
      sessionNumber !== ""
        ? `#${sessionNumber}`
        : null,
      sessionDate || null,
      timeRange || null,
    ]
      .filter(Boolean)
      .join(" · ")

    const expiresText =
      Number.isFinite(remainingMs) && !isExpired
        ? (tf.expiresInHours || "Expires in {{hours}} hours").replace(
            "{{hours}}",
            String(hoursLeft),
          )
        : ""

    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
          <div className="flex items-start gap-2">
            <ShieldCheck size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p className="text-sm leading-relaxed">
              {tf.anonymousNotice || "Your feedback is anonymous."}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-[#3F3F3F] dark:bg-[#232323]">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {tf.sessionMeta || "Session details"}
          </p>
          {invite?.classTitle ? (
            <p className="text-base font-semibold text-gray-900 dark:text-white">
              {invite.classTitle}
            </p>
          ) : null}
          {sessionLine ? (
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
              {sessionLine}
            </p>
          ) : null}
          {invite?.teacherDisplayName ? (
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
              <span className="text-gray-500 dark:text-gray-400">
                {tf.teacherLabel || "Teacher"}:
              </span>{" "}
              {invite.teacherDisplayName}
            </p>
          ) : null}
          {isExpired ? (
            <p
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400"
            >
              <AlertCircle size={16} aria-hidden="true" />
              {tf.expired || "This feedback request has expired."}
            </p>
          ) : expiresText ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-amber-700 dark:text-amber-400">
              <Clock size={16} aria-hidden="true" />
              {expiresText}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          {DIMENSIONS.map(({ key, labelKey }) => {
            const label = dimensions[labelKey] || FALLBACK_LABELS[labelKey]
            const hint = hints[labelKey] || ""
            const selected = scores[key] || 0
            const ariaLabelFor = (score) =>
              `${ariaTemplate.replace("{{dimension}}", label)} ${score}/5`

            return (
              <div key={key} className="flex flex-col gap-2">
                <div>
                  <p
                    id={`trust-dim-label-${key}`}
                    className="text-sm font-semibold text-gray-900 dark:text-white"
                  >
                    {label}
                  </p>
                  {hint ? (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {hint}
                    </p>
                  ) : null}
                </div>
                <div
                  role="radiogroup"
                  aria-label={`${tf.ratingLabel || "Your rating"} – ${label}`}
                  className="flex items-center gap-1.5"
                >
                  {SCORE_VALUES.map((score) => {
                    const active = score <= selected
                    return (
                      <button
                        key={score}
                        type="button"
                        role="radio"
                        aria-checked={selected === score}
                        aria-label={ariaLabelFor(score)}
                        onClick={() => handleSelectScore(key, score)}
                        disabled={isLoading}
                        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-60 ${
                          active
                            ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/30"
                            : "border-gray-200 bg-white hover:bg-gray-50 dark:border-[#3F3F3F] dark:bg-[#232323] dark:hover:bg-[#2c2c2c]"
                        }`}
                      >
                        <Star
                          size={22}
                          aria-hidden="true"
                          className={
                            active
                              ? "fill-amber-400 text-amber-400"
                              : "text-gray-300 dark:text-gray-600"
                          }
                        />
                      </button>
                    )
                  })}
                  <span className="ml-1 min-w-[32px] text-sm font-semibold text-gray-600 dark:text-gray-300">
                    {selected > 0 ? `${selected}/5` : ""}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {showRequired ? (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400"
          >
            <AlertCircle size={16} aria-hidden="true" />
            {tf.requiredError || "Please rate all dimensions before submitting."}
          </p>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400"
          >
            <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
            {errorMessage}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tf.modalTitle || "Session feedback"}
      description={tf.modalSubtitle || ""}
      className="max-w-lg"
      footer={
        !submitted ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-gray-300 px-5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60 motion-reduce:transition-none dark:border-[#3F3F3F] dark:text-gray-200 dark:hover:bg-[#252525] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
            >
              {tf.skip || tf.close || "Skip"}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#990011] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#7a000d] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1A1A1A]"
            >
              {isLoading
                ? tf.submitting || "Submitting..."
                : tf.submit || "Submit feedback"}
            </button>
          </div>
        ) : null
      }
    >
      {renderBody()}
    </Modal>
  )
}

const TrustFeedbackModal = ({ open, invite, onClose, onSubmitted, ts }) => {
  const { t } = useLanguage()
  const tf = ts?.feedback || t?.trustScore?.feedback || {}

  if (!open || !invite) return null

  return (
    <TrustFeedbackModalBody
      key={invite.inviteId ?? "trust-feedback"}
      open={open}
      invite={invite}
      onClose={onClose}
      onSubmitted={onSubmitted}
      tf={tf}
    />
  )
}

export default TrustFeedbackModal
