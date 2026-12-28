import { useLanguage } from "@/shared/context/LanguageContext"
import vi from "../i18n/vi"

/** Chữ của tab Học theo ngôn ngữ giao diện; thiếu bản dịch thì dùng tiếng Việt. */
const useLearnText = () => {
  const { t } = useLanguage()
  return t?.catGame?.learn || vi.catGame.learn
}

export default useLearnText
