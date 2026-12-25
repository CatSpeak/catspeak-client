import { Link } from "react-router-dom"
import { ArrowRight, Cat } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const labels = {
  en: ["Community lounge", "Try preview"],
  vi: ["Sảnh cộng đồng", "Trải nghiệm thử"],
  zh: ["社区大厅", "体验预览"],
  ja: ["コミュニティラウンジ", "プレビュー"],
}

export default function LobbyEntry() {
  const { language } = useLanguage()
  const [title, action] = labels[language] ?? labels.en
  return (
    <Link
      to="lobby"
      className="mx-4 mt-4 flex items-center gap-3 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-orange-50 p-3 text-[#821731] hover:border-rose-400 dark:border-rose-900 dark:from-[#351d29] dark:to-[#302322] dark:text-rose-100"
    >
      <span className="rounded-xl bg-[#981434] p-2 text-white"><Cat /></span>
      <strong className="flex-1 text-sm sm:text-base">{title}</strong>
      <span className="flex items-center gap-1 text-sm font-semibold">
        {action} <ArrowRight size={17} />
      </span>
    </Link>
  )
}
