import { useContext } from "react"
import { CatGameDispatchContext } from "./CatGameContext"

export const useCatGameDispatch = () => {
  const dispatch = useContext(CatGameDispatchContext)
  if (!dispatch) throw new Error("useCatGameDispatch phải nằm trong CatGameProvider")
  return dispatch
}

export default useCatGameDispatch
