export const formatCountUnit = (count, singular, plural, language) => {
  if (language === "en") {
    return Number(count) === 1 ? singular : plural
  }
  return plural || singular
}
