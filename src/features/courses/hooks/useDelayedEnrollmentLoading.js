import { useEffect, useState } from "react"

const useDelayedEnrollmentLoading = (isEnrolling) => {
  const [delayElapsed, setDelayElapsed] = useState(false)

  if (!isEnrolling && delayElapsed) setDelayElapsed(false)

  useEffect(() => {
    if (!isEnrolling) return
    const timeout = setTimeout(() => setDelayElapsed(true), 200)
    return () => clearTimeout(timeout)
  }, [isEnrolling])

  return Boolean(isEnrolling && delayElapsed)
}

export default useDelayedEnrollmentLoading
