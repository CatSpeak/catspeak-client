import React from "react"
import GuestSettingsDropdown from "./GuestSettingsDropdown"

/**
 * GuestSettingsControls
 * - Renders the compact GuestSettingsDropdown (gear menu) across all screen sizes
 *   (desktop popover on >= sm, fullscreen portal on < sm).
 */
const GuestSettingsControls = ({ className = "" }) => {
  return (
    <div className={`flex shrink-0 items-center ${className}`}>
      <GuestSettingsDropdown />
    </div>
  )
}

export default GuestSettingsControls
