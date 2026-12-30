import { useEffect, useRef, useState } from "react"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { feedOutcome } from "../utils/catGameState"
import useCatGameText from "./useCatGameText"

/** Mèo đổi dáng sau khi bấm rồi trở lại sau 3,5 giây (feed.t của prototype). */
const MOOD_MS = 3500

const MOODS = {
  fed: { pose: "hold", props: ["bowl", "hearts"], eyes: "happy" },
  full: { pose: "down", eyes: "happy", mouth: "smile", props: [] },
  noFood: { pose: "down", mouth: "o", props: [] },
  pet: { pose: "wave", eyes: "happy", props: ["hearts"] },
}

/**
 * Cho mèo ăn và vuốt ve (prototype: feed() trong 055-cho-meo-an.js, act "pet"), dùng ở Home và tab Mèo.
 * Trả về `mood` cho CatStage (dáng và câu nói tạm thời, hoặc dáng đói khi độ no dưới 35)
 * và `status` là câu báo kết quả cho vùng `role="status"`.
 */
const useFeedCat = () => {
  const h = useCatGameText().home
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const [feedback, setFeedback] = useState(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const show = (outcome) => {
    setFeedback(outcome)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setFeedback(null), MOOD_MS)
  }
  const feed = () => {
    const outcome = feedOutcome(state)
    if (outcome === "fed") dispatch({ type: "feedCat" })
    show(outcome)
  }

  const { cost, gain, hungryBelow } = GAME_RULES.feed
  const say = { fed: h.fed[state.personality], full: h.sayFull, noFood: h.sayNoFood, pet: h.sayPet }
  const mood = feedback
    ? { ...MOODS[feedback], say: say[feedback] }
    : state.full < hungryBelow
      ? { pose: "down", mouth: "o", props: [], say: h.hungry[state.personality] }
      : null
  const status =
    feedback && feedback !== "pet"
      ? { fed: fmt(h.feedDone, { cost, gain }), full: h.feedFull, noFood: fmt(h.feedNoFood, { n: cost }) }[feedback]
      : ""

  return { feed, pet: () => show("pet"), mood, status }
}

export default useFeedCat
