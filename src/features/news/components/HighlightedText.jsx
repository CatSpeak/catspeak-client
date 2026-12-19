import React, { useMemo } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { tokenizeHighlight } from "../utils/contentHighlighter"

/**
 * HighlightedText renders plain text with search keywords wrapped in <mark>
 * and hashtags as keyboard-accessible tokens. It is pure JSX: no
 * `dangerouslySetInnerHTML`, no HTML string construction.
 */
const HighlightedText = ({
  text = "",
  searchKeyword = "",
  className = "",
  onHashtagClick = null,
}) => {
  const navigate = useNavigate()
  const { lang } = useParams()
  const tokens = useMemo(
    () => tokenizeHighlight(text, searchKeyword),
    [text, searchKeyword],
  )

  if (!text) return null

  const handleHashtagClick = (event, tag) => {
    event.preventDefault()
    event.stopPropagation()
    if (onHashtagClick) {
      onHashtagClick(tag)
      return
    }
    navigate(
      `/${lang || "en"}/cat-speak/global-news?search=${encodeURIComponent(tag)}`,
    )
  }

  return (
    <span className={className}>
      {tokens.map((token, index) => {
        if (token.type === "mark") {
          return (
            <mark
              key={index}
              className="bg-amber-200/90 dark:bg-amber-500/30 text-inherit rounded-xs px-0.5"
            >
              {token.value}
            </mark>
          )
        }

        if (token.type === "hashtag") {
          const hashtag = (
            <span
              key={index}
              role="button"
              tabIndex={0}
              data-hashtag={token.value}
              className="hashtag-token cursor-pointer text-cath-red-700 dark:text-red-400 font-semibold hover:underline"
              onClick={(event) => handleHashtagClick(event, token.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  handleHashtagClick(event, token.value)
                }
              }}
            >
              {token.value}
            </span>
          )

          if (!token.keywordMatch) return hashtag

          return (
            <mark
              key={index}
              className="bg-amber-200/90 dark:bg-amber-500/30 text-inherit rounded-xs px-0.5"
            >
              {hashtag}
            </mark>
          )
        }

        return <React.Fragment key={index}>{token.value}</React.Fragment>
      })}
    </span>
  )
}

export default HighlightedText
