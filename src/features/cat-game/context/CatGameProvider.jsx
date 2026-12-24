import { useReducer } from "react"
import { CatGameDispatchContext, CatGameStateContext } from "./CatGameContext"
import { createInitialGameState, gameReducer } from "../utils/catGameState"

const CatGameProvider = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialGameState)
  return (
    <CatGameDispatchContext.Provider value={dispatch}>
      <CatGameStateContext.Provider value={state}>{children}</CatGameStateContext.Provider>
    </CatGameDispatchContext.Provider>
  )
}

export default CatGameProvider
