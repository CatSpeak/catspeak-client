import { useEffect, useReducer } from "react"
import { useSelector } from "react-redux"
import { selectCurrentUser } from "@/store/slices/authSlice"
import { CatGameDispatchContext, CatGameStateContext } from "./CatGameContext"
import { createInitialGameState, gameReducer, withToday } from "../utils/catGameState"
import { loadGameState, ownerOf, saveGameState } from "../utils/catGameStorage"

/**
 * Mở game với ngăn khách đã lưu (qua ngày thì tính lại đói, streak như lúc có thao tác đầu tiên);
 * CatGameServerGate chuyển sang ngăn tài khoản khi hydrate.
 */
const initGameState = () => {
  const saved = loadGameState("guest")
  return saved ? withToday(saved) : createInitialGameState()
}

const CatGameProvider = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, undefined, initGameState)
  const accountId = useSelector(selectCurrentUser)?.accountId
  useEffect(() => {
    saveGameState(ownerOf(state, accountId), state)
  }, [state, accountId])
  return (
    <CatGameDispatchContext.Provider value={dispatch}>
      <CatGameStateContext.Provider value={state}>{children}</CatGameStateContext.Provider>
    </CatGameDispatchContext.Provider>
  )
}

export default CatGameProvider
