import { useLocation, useParams } from "react-router-dom"
import { DEFAULT_COMMUNITY_LANG } from "@/shared/utils/navigation"

export const useActiveLink = () => {
  const location = useLocation()
  const { lang } = useParams()
  const currentLang =
    lang || localStorage.getItem("communityLanguage") || DEFAULT_COMMUNITY_LANG

  const resolvePath = (path) => resolveNavigationPath(path, currentLang)

  // Checks if a navigation item or its dropdown sub-items are active
  const checkIsActive = (item) => {
    const subItems =
      item.subItems ||
      (item.groups ? item.groups.flatMap((g) => g.items) : null)
    if (item.hasDropdown && subItems && subItems.length > 0) {
      return subItems.some((sub) => {
        if (sub.hasDropdown && sub.subItems && sub.subItems.length > 0) {
          return sub.subItems.some((nestedSub) => {
            const res = resolvePath(nestedSub.path)
            return res && location.pathname.startsWith(res)
          })
        }
        const res = resolvePath(sub.path)
        return res && location.pathname.startsWith(res)
      })
    }

    const resolvedPath = resolvePath(item.path)
    if (!resolvedPath) return false

    return location.pathname.startsWith(resolvedPath)
  }

  return {
    resolvePath,
    checkIsActive,
    currentLang,
    pathname: location.pathname,
  }
}

// Resolves the path with the current language prefix if needed
export function resolveNavigationPath(p, currentLang) {
  if (!p) return p
  if (
    p.startsWith("/community") ||
    p.startsWith("/cat-speak") ||
    p.startsWith("/ai-tutor") ||
    p.startsWith("/learning-path") ||
    p.startsWith("/explore-courses") ||
    /^\/game(?:\/|$)/.test(p)
  ) {
    return `/${currentLang}${p}`
  }
  return p
}
