import { lazy, Suspense, useState } from "react"
import { Cat, LayoutGrid, Loader2 } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"
import { lobbyCopy } from "./copy"

const MeetingLounge = lazy(() => import("./MeetingLounge"))

function LoungeStage({ onExit }) {
  return (
    <Suspense fallback={<Loader2 role="status" className="m-auto animate-spin" />}>
      <MeetingLounge prejoin onExit={onExit} />
    </Suspense>
  )
}

export function PreviewLoungeButton({ disabled }) {
  const { language } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-rose-50 text-sm font-semibold text-rose-900 hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-950 dark:text-rose-100 dark:hover:bg-rose-900"
        onClick={() => setOpen(true)}
      >
        <Cat size={18} /> {copy.tryLounge}
      </button>
      {open && (
        <Modal
          open
          ariaLabel={copy.tryLounge}
          showCloseButton={false}
          onClose={() => setOpen(false)}
          className="fixed inset-0 h-dvh !w-screen !max-w-none rounded-none"
          bodyClassName="min-h-0 p-0"
          fullScreenOnMobile={false}
        >
          <LoungeStage onExit={() => setOpen(false)} />
        </Modal>
      )}
    </>
  )
}

export function LoungeToggle({ active, busy, onToggle }) {
  const { language } = useLanguage()
  const copy = lobbyCopy[language] ?? lobbyCopy.en
  const Icon = active ? LayoutGrid : Cat
  return (
    <button
      type="button"
      disabled={busy}
      title={busy ? copy.busy : copy.title}
      onClick={onToggle}
      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-[#981434] px-2.5 text-sm font-semibold text-white hover:bg-rose-900 disabled:opacity-60 sm:gap-2 sm:px-4 dark:bg-rose-800 dark:hover:bg-rose-700"
    >
      <Icon size={18} aria-hidden="true" />
      {active ? copy.grid : "3D"}
    </button>
  )
}
