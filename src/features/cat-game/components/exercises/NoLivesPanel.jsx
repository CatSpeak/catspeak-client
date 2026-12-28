import React from "react"
import { Link } from "react-router-dom"
import { HeartIcon } from "../GameIcons"
import useCatGameText from "../../hooks/useCatGameText"

/** Hết tim thì dừng bài (prototype: CFG.lifeZero = "stop", modal life0). */
const NoLivesPanel = ({ backTo }) => {
  const t = useCatGameText().rewards.noLives
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--g-bg)] px-4">
      <section className="g-card flex max-w-md flex-col items-center gap-3 p-8 text-center" role="alert">
        <span className="flex size-16 items-center justify-center rounded-full bg-[var(--g-chip)]">
          <HeartIcon className="size-8 opacity-50" />
        </span>
        <h1 className="g-display text-2xl text-[var(--g-ink)]">{t.title}</h1>
        <p className="text-sm text-[var(--g-muted)]">{t.body}</p>
        <Link to={backTo} className="g-btn mt-3 w-full">
          {t.back}
        </Link>
      </section>
    </div>
  )
}

export default NoLivesPanel
