import { useEffect } from "react"

/**
 * Module-level refs that bridge the Router's navigate/location into the
 * GlobalVideoCallProvider which lives ABOVE the RouterProvider.
 *
 * Components inside the router call `useRegisterNavigate(navigate, location)`
 * to keep these refs current. The global provider reads them via getNavigate()
 * and getLocation() when it needs to perform navigation (PiP transitions,
 * leaving a call, etc.).
 */
const navigateRef = { current: null }
const locationRef = { current: null }
const locationListeners = new Set()

/** Read the current navigate function (may be null before router mounts). */
export const getNavigate = () => navigateRef.current

/** Read the current location object (may be null before router mounts). */
export const getLocation = () => locationRef.current

/**
 * Subscribe to router location updates (and browser popstate) for components
 * rendered outside the RouterProvider. Returns an unsubscribe fn.
 */
export const subscribeLocation = (listener) => {
  if (typeof listener !== "function") return () => {}
  locationListeners.add(listener)
  if (typeof window !== "undefined") {
    const onPopState = () => listener(locationRef.current)
    window.addEventListener("popstate", onPopState)
    return () => {
      locationListeners.delete(listener)
      window.removeEventListener("popstate", onPopState)
    }
  }
  return () => locationListeners.delete(listener)
}

export const subscribeToLocation = subscribeLocation

const notifyLocationListeners = () => {
  for (const listener of locationListeners) {
    try {
      listener(locationRef.current)
    } catch {
      // A broken listener must never break navigation.
    }
  }
}

/**
 * Call from any component inside the Router to register the navigate function.
 * Typically placed in a root layout rendered by the router.
 */
export const useRegisterNavigate = (navigate, location) => {
  useEffect(() => {
    navigateRef.current = navigate
    locationRef.current = location
    notifyLocationListeners()
  }, [navigate, location])
}
