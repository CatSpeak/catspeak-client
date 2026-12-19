export const exploreBackState = { canReturnToExploreOrigin: true }

export function goBackToExploreOrigin(navigate, location, fallbackPath) {
  if (location.state?.canReturnToExploreOrigin === true) {
    navigate(-1)
  } else {
    navigate(fallbackPath, { replace: true })
  }
}
