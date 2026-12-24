import { useLanguage } from "@/shared/context/LanguageContext"
import vi from "../i18n/vi"

/**
 * Chữ giao diện của game theo ngôn ngữ giao diện của client.
 * Ngôn ngữ giao diện khác ngôn ngữ đang học (`:lang` trên URL). Thiếu bản dịch thì lấy tiếng Việt.
 */
const useCatGameText = () => {
  const { t } = useLanguage()
  return t?.catGame || vi.catGame
}

export default useCatGameText
