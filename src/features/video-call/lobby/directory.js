import { CircleHelp, MessageCircle, User } from "lucide-react"
import {
  dockNavGroups, footerLinks, isNavGroupVisible, isNavItemVisible, navSections, settingNavLinks,
} from "@/features/navigation/config/navigation"

const account = {
  key: "account",
  items: [
    { key: "profile", path: "/workspace/profile", icon: User },
    { key: "chat", path: "/chat", icon: MessageCircle, isPrivate: true },
    ...settingNavLinks,
    ...footerLinks,
    { key: "help", path: "/help", icon: CircleHelp },
  ],
}

export function directory(options, nav, copy) {
  const headings = { main: copy.community, account: copy.personal, catSpeak: copy.social, workspace: copy.workspace }
  return [...navSections, account].flatMap(section => {
    if (!isNavItemVisible(section, options)) return []
    const items = section.groups
      ? section.groups.filter(group => isNavGroupVisible(group, options)).flatMap(group => group.items)
      : section.items
    const pages = items.filter(item => item.path && isNavItemVisible(item, options)).map(item => ({
      path: item.path,
      icon: item.icon,
      label: nav?.[item.key] || item.label || copy[item.key] || item.key,
    }))
    const label = headings[section.key] || nav?.[section.labelKey] || section.defaultLabel
    return pages.length ? [{ key: section.key, label, pages }] : []
  })
}

// The visual order starts at the northwest door and runs clockwise.
const clockwise = ["learningResources", "exploreCourses", "aiTutor", "workspace", "community", "catSpeak"]

export function dockRooms(options) {
  return dockNavGroups.flatMap(group => group.items)
    .filter(item => clockwise.includes(item.key) && isNavItemVisible(item, options))
    .map(item => item.key)
    .sort((a, b) => clockwise.indexOf(a) - clockwise.indexOf(b))
}
