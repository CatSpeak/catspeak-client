import React from "react"
import { Info } from "lucide-react"
import Popover from "@/shared/components/ui/Popover"
import IconButton from "@/shared/components/ui/buttons/IconButton"

/**
 * Small "ⓘ" affordance that reveals a policy description in a popover.
 * Uses IconButton (48×48 touch target) for accessible mobile interaction.
 */
const InfoPopover = ({ text, label }) => {
  if (!text) return null

  return (
    <Popover
      placement="top-right"
      className="inline-flex shrink-0"
      triggerClassName="inline-flex"
      trigger={
        <IconButton
          variant="ghost"
          size="sm"
          aria-label={label || "Info"}
          title={label || "Info"}
        >
          <Info aria-hidden="true" />
        </IconButton>
      }
      content={
        <div className="w-64 rounded-lg bg-white dark:bg-[#272727] p-2 border border-border text-xs text-secondary shadow-lg">
          {text}
        </div>
      }
    />
  )
}

export default InfoPopover
