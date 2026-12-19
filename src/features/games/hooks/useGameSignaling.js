import { useState, useRef, useEffect, useCallback } from "react"
import {
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
  HttpTransportType,
} from "@microsoft/signalr"
import { useAuth } from "@/features/auth"
import { store } from "@store"

/**
 * SignalR client for `/hubs/game`.
 *
 * RC-09: the hub connection is lazy. It stays closed until `enabled` flips true
 * (host opens the setup modal / starts a game, `roomState.activeGame` exists for
 * late joiners, or a `catspeak:game-session-started` wake-up event arrives), or
 * until `ensureConnected()` is awaited by the caller before starting a game.
 */
export const useGameSignaling = (handlers = {}, enabled = false) => {
  const { token } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [connectionEnabled, setConnectionEnabled] = useState(Boolean(enabled))
  // The provider may enable the hub later; derive instead of syncing via an
  // effect so enabling never triggers a second render pass.
  const shouldConnect = connectionEnabled || enabled
  const connectionRef = useRef(null)
  const handlersRef = useRef(handlers)
  // Pending connect deferred, resolved once the lazy hub finishes starting.
  const connectPromiseRef = useRef(null)
  const connectResolveRef = useRef(null)
  const startPromiseRef = useRef(null)
  const tokenRef = useRef(token)

  useEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  useEffect(() => {
    tokenRef.current = token
  }, [token])

  useEffect(() => {
    if (!token || !shouldConnect) return undefined

    const apiUrl = import.meta.env.VITE_API_BASE_URL || "/api"
    const baseUrl = apiUrl.replace(/\/api\/?$/, "")
    const hubUrl = `${baseUrl}/hubs/game`

    const newConnection = new HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => store.getState().auth.token,
        transport:
          HttpTransportType.ServerSentEvents | HttpTransportType.LongPolling,
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.None)
      .build()

    connectionRef.current = newConnection

    const safeHandler =
      (name) =>
      (...args) => {
        const handler = handlersRef.current[name]
        if (handler) handler(...args)
      }

    const events = [
      "GAME_SETUP",
      "GAME_COUNTDOWN",
      "ROUND_START",
      "CORRECT_ANSWER",
      "ROUND_RESULT",
      "GAME_OVER",
      "PLAYER_LEFT",
      "SYNC_GAME_STATE",
      "GAME_FORCE_STOP",
      "ROUND_START_DESCRIBER",
      "DESCRIBE_STARTED",
      "DESCRIBE_ENDED",
      "FLAG_SUBMITTED",
      "ROUND_FLAGGED",
      "RATING_OPEN",
      "ROUND_SKIPPED",
      "PICTURE_IT_ERROR",
      "GAME_ERROR",
      "PLAYER_SPECTATING",
      "SPECTATOR_LEFT",
    ]

    events.forEach((evt) => newConnection.on(evt, safeHandler(evt)))

    const settleConnect = (value) => {
      connectResolveRef.current?.(value)
      connectResolveRef.current = null
      connectPromiseRef.current = null
    }

    startPromiseRef.current = newConnection
      .start()
      .then(() => {
        setIsConnected(true)
        settleConnect(true)
        return true
      })
      .catch((err) => {
        console.error("[GameSignalR] Connection Error:", err)
        settleConnect(false)
        return false
      })

    return () => {
      newConnection.stop().catch(() => {})
      setIsConnected(false)
      startPromiseRef.current = null
      settleConnect(false)
      connectionRef.current = null
    }
  }, [token, shouldConnect])

  /** Enable the lazy hub connection without awaiting it. */
  const enable = useCallback(() => setConnectionEnabled(true), [])

  /**
   * Enable the hub and resolve `true` once it is connected (or `false` if the
   * start failed). Callers must await this before invoking any hub method —
   * `GameHub` rejects game starts coming from a connection it has not seen.
   */
  const ensureConnected = useCallback(() => {
    if (!tokenRef.current) return Promise.resolve(false)
    if (connectionRef.current?.state === HubConnectionState.Connected) {
      return Promise.resolve(true)
    }
    if (startPromiseRef.current) return startPromiseRef.current
    if (!connectPromiseRef.current) {
      connectPromiseRef.current = new Promise((resolve) => {
        connectResolveRef.current = resolve
      })
    }
    setConnectionEnabled(true)
    return connectPromiseRef.current
  }, [])

  const send = useCallback(async (methodName, ...args) => {
    if (connectionRef.current?.state === HubConnectionState.Connected) {
      try {
        await connectionRef.current.invoke(methodName, ...args)
        return true
      } catch (err) {
        console.error(`[GameSignalR] Send ${methodName} error:`, err)
        return false
      }
    } else {
      console.warn("[GameSignalR] Cannot send, not connected.")
      return false
    }
  }, [])

  return { isConnected, send, enable, ensureConnected }
}
