import { useCallback, useState } from "react"

// A call can outlive the meeting route. Keep only local camera data for its lifetime.
const activeVisits = new WeakMap()

export function createVisit() {
  return { scene: "lobby", poses: {} }
}

export function useLoungeVisit(room) {
  const [visit, setVisit] = useState(() => activeVisits.get(room))
  const toggle = useCallback(() => {
    const next = visit ? undefined : createVisit()
    if (room) {
      if (next) activeVisits.set(room, next)
      else activeVisits.delete(room)
    }
    setVisit(next)
  }, [room, visit])
  return [visit, toggle]
}
