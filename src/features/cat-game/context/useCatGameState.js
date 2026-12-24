import { useContext } from "react"
import { CatGameStateContext } from "./CatGameContext"

export const useCatGameState = () => {
  const state = useContext(CatGameStateContext)
  if (!state) throw new Error("useCatGameState phải nằm trong CatGameProvider")
  return state
}

export default useCatGameState
