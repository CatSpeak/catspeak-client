/**
 * Nạp nội dung tĩnh theo ngôn ngữ. Mỗi ngôn ngữ là một chunk riêng (khoảng 70–85 KB),
 * chỉ tải khi vào mục Học của ngôn ngữ đó. Không gọi API.
 */
import { use } from "react"
import shared from "./shared"

const loaders = {
  en: () => import("./en"),
  zh: () => import("./zh"),
  ja: () => import("./ja"),
}

const cache = new Map()

/** Promise dữ liệu của một ngôn ngữ, nhớ lại để `use()` không tạo promise mới mỗi lần render. */
export const loadLangData = (lang) => {
  if (!cache.has(lang)) {
    const load = loaders[lang]
    cache.set(lang, load ? load().then((m) => m.default) : Promise.resolve(null))
  }
  return cache.get(lang)
}

/** Dùng trong component nằm dưới <Suspense>: treo cho tới khi dữ liệu ngôn ngữ tải xong. */
export const useLangData = (lang) => use(loadLangData(lang))

export { shared }
