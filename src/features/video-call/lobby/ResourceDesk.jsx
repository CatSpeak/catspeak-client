import { useState } from "react"
import { ExternalLink } from "lucide-react"
import { useGetWebsitesQuery } from "@/features/websites/api/websiteApi"
import { WEBSITE_GROUPS } from "@/features/websites/config/websitesCatalog"
import { getSafeExternalHttpUrl, hasControlCharacter } from "@/shared/utils/safeUrl"

const entries = WEBSITE_GROUPS.flatMap(group =>
  group.subItems.map(item => ({ ...item, lang: group.lang })),
)

function resourceUrl(url) {
  if (typeof url !== "string" || url.trim().startsWith("//") || hasControlCharacter(url)) return null
  return getSafeExternalHttpUrl(url)
}

export default function ResourceDesk({ copy, lang }) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState(lang)
  const { data = [] } = useGetWebsitesQuery()
  const links = new Map(data.filter(item => item.lang === filter)
    .map(item => [item.id, resourceUrl(item.url)]))
  const results = entries.filter(item =>
    item.lang === filter && links.get(item.key) &&
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <div className="space-y-3">
      <input type="search" data-autofocus="" value={query} onChange={e => setQuery(e.target.value)}
        placeholder={copy.search} aria-label={copy.search}
        className="w-full rounded-xl border border-neutral-400 bg-transparent p-3" />
      <div className="flex gap-2">
        {["en", "vi", "zh", "ja"].map(code => (
          <button key={code} aria-pressed={code === filter} onClick={() => setFilter(code)}
            className="min-h-11 flex-1 rounded-xl border uppercase aria-pressed:bg-[#981434] aria-pressed:text-white">
            {code}
          </button>
        ))}
      </div>
      <p className="text-sm">{results.length ? copy.external : copy.empty}</p>
      {results.map(item => (
        <a key={item.key} href={links.get(item.key)} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-between gap-4 rounded-xl bg-neutral-100 p-3 hover:underline dark:bg-neutral-800">
          {item.label}<ExternalLink size={16} className="shrink-0"/>
        </a>
      ))}
    </div>
  )
}
