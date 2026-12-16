import React from "react"
import { CircleAlert } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const CourseDetailError = ({ title, description, retryLabel, backLabel, onRetry, onBack }) => (
  <div role="alert" className="mx-auto flex min-h-[50vh] max-w-4xl flex-col items-center justify-center px-4 py-12 text-center">
    <CircleAlert aria-hidden="true" className="mb-3 size-16 text-amber-700 dark:text-amber-300" />
    <h2 className="text-lg font-semibold">{title}</h2>
    {description && <p className="mt-1 max-w-sm text-sm text-secondary">{description}</p>}
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      {onRetry && <PillButton onClick={onRetry}>{retryLabel}</PillButton>}
      <PillButton variant="secondary" onClick={onBack}>{backLabel}</PillButton>
    </div>
  </div>
)

export default CourseDetailError
