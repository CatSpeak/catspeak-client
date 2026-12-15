import React from "react"
import { ArrowLeft } from "lucide-react"
import PageTitle from "@/shared/components/ui/PageTitle"
import { IconButton } from "@/shared/components/ui/buttons"

const CheckoutClassLayout = ({ isWorkspace, title, backLabel, onBack, details, summary, header }) => (
  <div className="min-h-screen bg-primaryBg dark:bg-[#0F0F0F]">
    <div className={`mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 ${isWorkspace ? "pb-24" : "pb-28"}`}>
      {header ?? <div className="flex items-center gap-4">
        <IconButton variant="secondary" title={backLabel} aria-label={backLabel} onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </IconButton>
        <PageTitle>{title}</PageTitle>
      </div>}
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <div className="flex min-w-0 flex-col gap-4">{details}</div>
        <div className="flex min-w-0 flex-col gap-4 sm:sticky sm:top-24">{summary}</div>
      </div>
    </div>
  </div>
)

export default CheckoutClassLayout
