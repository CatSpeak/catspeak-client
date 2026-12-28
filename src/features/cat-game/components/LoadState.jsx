import React from "react"
import useLearnText from "../hooks/useLearnText"
import { TEXT_MUTED } from "./ui"

/** Chờ tải chunk trang hoặc dữ liệu ngôn ngữ. */
const LoadState = ({ className = "" }) => {
  const g = useLearnText()
  return (
    <div role="status" className={`p-6 text-sm ${TEXT_MUTED} ${className}`}>
      {g.loading}
    </div>
  )
}

export default LoadState
