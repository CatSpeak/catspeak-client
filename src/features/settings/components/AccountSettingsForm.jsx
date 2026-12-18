import React from "react"
import AccountPersonalInfoSection from "./AccountPersonalInfoSection"
import AccountSecuritySection from "./AccountSecuritySection"

const AccountSettingsForm = (props) => (
  <div className="grid grid-cols-1 gap-4 w-full">
    <AccountPersonalInfoSection {...props} />
    <AccountSecuritySection {...props} />
  </div>
)

export default AccountSettingsForm
