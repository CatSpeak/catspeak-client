/** Đường dẫn trong game, có tiền tố ngôn ngữ: catGamePath("zh", "home") → "/zh/game/home". */
export const catGamePath = (lang, sub = "") =>
  `/${lang}/game${sub ? `/${String(sub).replace(/^\/+/, "")}` : ""}`
