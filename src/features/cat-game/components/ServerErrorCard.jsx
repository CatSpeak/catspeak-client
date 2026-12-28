import React from "react"
import { Link } from "react-router-dom"
import useLearnText from "../hooks/useLearnText"
import { serverErrorKind } from "../utils/catGameServer"

/** Không tải được dữ liệu từ server: báo mất mạng hay lỗi server, cho thử lại và (nếu có) quay về. */
const ServerErrorCard = ({ error, onRetry, retrying = false, backTo, backLabel }) => {
  const x = useLearnText().exercise
  return (
    <section role="alert" className="g-card flex flex-col items-start gap-3 p-6">
      <p className="text-sm text-[var(--g-ink)]">
        {serverErrorKind(error) === "offline" ? x.serverOffline : x.serverFailed}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="g-btn" onClick={onRetry} disabled={retrying} aria-busy={retrying}>
          {x.retry}
        </button>
        {backTo && (
          <Link to={backTo} className="g-btn is-ghost">
            {backLabel}
          </Link>
        )}
      </div>
    </section>
  )
}

export default ServerErrorCard
