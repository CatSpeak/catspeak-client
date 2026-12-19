import React from "react"

export default function RecordingCardFrame({ children }) {
  return (
    <div className="flex min-h-[72px] flex-col gap-4 rounded border border-border bg-white p-4 text-foreground first:rounded-t-xl last:rounded-b-xl dark:border-darkBorder dark:bg-[#1A1A1A] dark:text-white sm:flex-row sm:items-center sm:justify-between sm:py-2">
      {children}
    </div>
  )
}
