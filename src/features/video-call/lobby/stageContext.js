import { createContext, useContext, useLayoutEffect } from "react"
import { useLocation, useParams } from "react-router-dom"

export const StageContext = createContext(null)

// A mounted call or preview owns the scene. The router shell can retain it
// across page transitions without retaining the old route's component tree.
export function CampusStage({ visit, externalOpen, onExit }) {
  const register = useContext(StageContext)
  const { pathname, search, hash } = useLocation()
  const { lang } = useParams()
  useLayoutEffect(() => {
    return register({ visit, externalOpen, onExit, lang, home: { pathname, search, hash } })
  }, [register, visit, externalOpen, onExit, lang, pathname, search, hash])
  return null
}
