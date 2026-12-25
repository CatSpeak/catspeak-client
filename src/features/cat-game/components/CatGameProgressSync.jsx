import { useEffect } from "react"
import { useGetLearnPathQuery, useGetPassportQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { levelOf } from "../utils/catGameState"
import { isServerPath } from "../utils/catGameServer"

/**
 * Đưa tiến độ Lộ trình của server vào state (đợt 4c): Hộ chiếu (mọi cấp) và lộ trình của cấp đang học.
 * Nhờ vậy các màn đọc state.done, state.tests vẫn đúng sau khi tải lại trang. Hai query dùng tag CatPath, nên học
 * xong bài, nhảy unit hay qua Challenge thì tự lấy lại. Ngôn ngữ chưa dùng Lộ trình server thì không làm gì.
 */
const CatGameProgressSync = ({ lang }) => {
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const skip = !isServerPath(state, lang)
  const level = levelOf(state, lang)
  const passport = useGetPassportQuery({ lang }, { skip })
  const path = useGetLearnPathQuery({ lang, level }, { skip })

  useEffect(() => {
    if (skip || !passport.data) return
    dispatch({ type: "serverProgress", lang, passport: passport.data, path: path.data })
  }, [skip, lang, passport.data, path.data, dispatch])

  return null
}

export default CatGameProgressSync
