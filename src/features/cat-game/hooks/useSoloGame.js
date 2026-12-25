import { useCallback, useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import { useSoloActionMutation, useStartSoloMutation } from "../api/catGameApi"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { newRequestId } from "../utils/catGameServer"

/** Lỗi mà thử lại cũng không qua: phiên đã hết hạn hoặc đã xong thì phải mở ván mới. */
const SESSION_GONE = new Set(["GAME_SESSION_NOT_FOUND", "GAME_SESSION_EXPIRED", "GAME_SESSION_ALREADY_COMPLETED"])

/** Server không có đủ từ cho ngôn ngữ, cấp này, hoặc không đọc được Word Atlas: chỉ còn cách chơi không lưu. */
const NO_WORDS = new Set(["NOT_FOUND", "GAME_MONGO_UNAVAILABLE"])

export const errorCodeOf = (error) => error?.data?.errorCode || ""

/**
 * Một ván minigame chơi một mình ở server (đợt 5): mở phiên, gửi từng lượt, ghi kết quả khi ván xong.
 *   game: mã trong URL của server (wordle, spelling-bee, word-chain, escape-room).
 *   autoStart: mở phiên ngay khi vào trang. Không thì gọi `restart(extra)` (Thoát phòng chọn phòng trước).
 * Mỗi lần mở có một clientRequestId: gửi lại khi lỗi mạng thì server trả lại đúng phiên đó.
 * `act(action, body, onData, expected)` gửi một lượt rồi gọi `onData(data)`. Lỗi có mã nằm trong `expected` (ví dụ
 * từ không có trong từ điển) thì gọi `onData(null, error)` để trang tự báo; lỗi khác hiện ở `actError`, bấm gửi lại thì
 * gửi đúng lượt đó và kết quả vẫn qua `onData`.
 * `finish(response, stat)` ghi thưởng server trả và thống kê ván ({ game, win, score?, room?, stars? }).
 */
const useSoloGame = (game, { autoStart = true } = {}) => {
  const { lang } = useParams()
  const dispatch = useCatGameDispatch()
  const [startSolo] = useStartSoloMutation()
  const [soloAction] = useSoloActionMutation()
  const [request, setRequest] = useState(() => (autoStart ? { id: newRequestId(), extra: {}, tries: 0 } : null))
  const [opened, setOpened] = useState({ id: null, session: null, error: null, at: 0 })
  const [busy, setBusy] = useState(false)
  const [actError, setActError] = useState(null)

  useEffect(() => {
    if (!request) return undefined
    let live = true
    startSolo({ game, lang, clientRequestId: request.id, ...request.extra })
      .unwrap()
      .then((session) => live && setOpened({ id: request.id, session, error: null, at: Date.now() }))
      .catch((error) => live && setOpened({ id: request.id, session: null, error, at: 0 }))
    return () => {
      live = false
    }
  }, [game, lang, request, startSolo])

  const current = request && opened.id === request.id ? opened : { session: null, error: null, at: 0 }

  const restart = useCallback((extra = {}) => {
    setActError(null)
    setRequest({ id: newRequestId(), extra, tries: 0 })
  }, [])
  // Thử lại lần mở bị lỗi: giữ clientRequestId, chỉ đổi object để effect chạy lại.
  const retryStart = useCallback(() => setRequest((r) => r && { ...r, tries: r.tries + 1 }), [])

  const act = useCallback(
    async (action, body, onData, expected = []) => {
      const sessionId = current.session?.sessionId
      if (!sessionId) return
      setBusy(true)
      setActError(null)
      let data = null
      try {
        data = await soloAction({ game, sessionId, action, ...body }).unwrap()
      } catch (error) {
        if (expected.includes(errorCodeOf(error))) onData(null, error)
        else {
          const retry = () => act(action, body, onData, expected)
          setActError({ error, gone: SESSION_GONE.has(errorCodeOf(error)), retry })
        }
        return
      } finally {
        setBusy(false)
      }
      onData(data)
    },
    [current.session, game, soloAction],
  )

  const finish = useCallback(
    (response, stat) => dispatch({ type: "serverFinished", kind: "minigame", lang, response, ...stat }),
    [dispatch, lang],
  )

  return {
    session: current.session,
    /** Lúc nhận được phiên (giờ máy), để tính giờ lượt đầu. */
    openedAt: current.at,
    startError: current.error,
    starting: Boolean(request) && !current.session && !current.error,
    noWords: NO_WORDS.has(errorCodeOf(current.error)),
    restart,
    retryStart,
    act,
    busy,
    actError,
    clearActError: () => setActError(null),
    finish,
  }
}

export default useSoloGame
