import { useState } from "react"
import { cards } from "./sample"
import styles from "./lobby.module.css"

export default function CardDeck({ copy }) {
  const [index, setIndex] = useState(0)
  const [back, setBack] = useState(false)
  return (
    <div className="space-y-4 text-center">
      <button onClick={() => setBack(!back)} className="flex min-h-52 w-full flex-col items-center justify-center gap-5 rounded-2xl bg-amber-100 text-amber-950">
        <span>{index + 1} / {cards.length}</span>
        <strong className="text-3xl">{cards[index][Number(back)]}</strong>
        <span>{copy.flip}</span>
      </button>
      <button className={styles.action} onClick={() => {
        setIndex((index + 1) % cards.length)
        setBack(false)
      }}>{copy.next}</button>
    </div>
  )
}
