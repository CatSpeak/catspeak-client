import { useSyncExternalStore } from "react"
import { DEFAULT_LOCATION } from "./constants"
import { getProximityVoiceManager } from "./manager"

const EMPTY_SNAPSHOT = Object.freeze({
  localLocation: DEFAULT_LOCATION,
  locations: Object.freeze({}),
})

export function useProximityVoice(room) {
  const manager = getProximityVoiceManager(room)
  return useSyncExternalStore(
    (onStoreChange) => (manager ? manager.subscribe(onStoreChange) : () => {}),
    () => (manager ? manager.getSnapshot() : EMPTY_SNAPSHOT),
    () => EMPTY_SNAPSHOT,
  )
}
