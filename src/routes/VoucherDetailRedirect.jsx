import { Navigate, useParams } from "react-router-dom"

const VoucherDetailRedirect = () => {
  const { templateId } = useParams()
  const rawId = String(templateId || "")
  if (!/^[1-9]\d*$/.test(rawId)) {
    return <Navigate to="/workspace/points-and-offers" replace />
  }
  return (
    <Navigate
      to={`/workspace/points-and-offers/${encodeURIComponent(rawId)}`}
      replace
    />
  )
}

export default VoucherDetailRedirect
