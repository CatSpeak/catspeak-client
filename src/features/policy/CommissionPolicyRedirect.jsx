import { Navigate } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * Public entry point: `/commission-policy` redirects to the language-prefixed
 * policy route so the page is reachable for logged-out users and keeps the
 * currently selected UI language.
 */
const CommissionPolicyRedirect = () => {
  const { language } = useLanguage()
  return <Navigate to={`/${language}/commission-policy`} replace />
}

export default CommissionPolicyRedirect
