import { useEffect, useRef, useState } from "react"
import { useStore } from "react-redux"
import * as signalR from "@microsoft/signalr"
import { roomsApi } from "@/store/api/roomsApi"
import { getAuthItem } from "@/shared/utils/authStorage"

/**
 * Pure cache patch for the SignalR `GameSessionStarted` event. Handles both the
 * `ApiResponse` envelope (`{ data: { ... } }`) and the raw RoomState payload.
 */
export const applyActiveGameToRoomState = (draft, activeGame) => {
  if (!draft || typeof draft !== "object" || !activeGame) return draft
  const target =
    draft.data && typeof draft.data === "object" ? draft.data : draft
  target.activeGame = activeGame
  return draft
}

/**
 * useVideoChatSignalR — custom hook to establish real-time connection specifically
 * to the CatSpeak VideoChatHub. Handlers are dynamically registered to stream
 * recording events and other room actions.
 *
 * @param {number|string|null} sessionId - CatSpeak session ID.
 * @param {string|null} token - JWT bearer access token.
 * @param {function} onEventReceived - Callback fired when high-priority SignalR event is parsed.
 * @param {number|null} roomId - canonical numeric room id (SignalR room group).
 * @returns {{ isConnected: boolean, connection: HubConnection|null }}
 */
export const useVideoChatSignalR = (sessionId, token, onEventReceived, roomId) => {
  const [isConnected, setIsConnected] = useState(false)
  const [connection, setConnection] = useState(null)
  const [connectSeq, setConnectSeq] = useState(0)
  const connectionRef = useRef(null)
  const onEventReceivedRef = useRef(onEventReceived)
  // Session ids the hub reported as gone. Re-joining them after a reconnect
  // would only produce another 404, so skip them until this hook remounts.
  const staleSessionIdsRef = useRef(new Set())
  const store = useStore()
  const hasToken = Boolean(token)

  useEffect(() => {
    onEventReceivedRef.current = onEventReceived
  }, [onEventReceived])

  useEffect(() => {
    if (!hasToken) {
      console.warn(
        "[VideoChatSignalR] Missing token — skipping hub instantiation.",
      )
      return
    }

    const apiUrl = import.meta.env.VITE_API_BASE_URL || "/api"
    const baseUrl = apiUrl.replace(/\/api\/?$/, "")
    const hubUrl = `${baseUrl}/hubs/videochat`

    console.info("[VideoChatSignalR] Connecting to VideoChatHub at:", hubUrl)

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () =>
          getAuthItem("token") ||
          store.getState()?.auth?.token ||
          token ||
          "",
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.None)
      .build()

    connection.on(
      "RecordingStatusChanged",
      (sessId, status, egressId, startedByAccountId, reason, createdAt, serverNow) => {
        console.log("[VideoChatSignalR] Received RecordingStatusChanged:", {
          sessId,
          status,
          egressId,
          startedByAccountId,
          reason,
          createdAt,
          serverNow,
        })
        if (Number(sessId) === Number(sessionId)) {
          if (onEventReceivedRef.current) {
            onEventReceivedRef.current("RecordingStatusChanged", {
              status,
              egressId,
              startedByAccountId,
              reason,
              createdAt,
              serverNow,
            })
          }
        }
      },
    )

    connection.on("RecordingWarning", (sessId, message) => {
      console.log("[VideoChatSignalR] Received RecordingWarning:", {
        sessId,
        message,
      })
      if (Number(sessId) === Number(sessionId)) {
        if (onEventReceivedRef.current) {
          onEventReceivedRef.current("RecordingWarning", { message })
        }
      }
    })

    connection.on("MediaEnded", (sessId) => {
      console.log("[VideoChatSignalR] Received MediaEnded:", { sessId })
      if (Number(sessId) === Number(sessionId)) {
        if (onEventReceivedRef.current) {
          onEventReceivedRef.current("MediaEnded", {})
        }
      }
    })

    connection.on("PresentationStateChanged", (sessId, state) => {
      if (Number(sessId) === Number(sessionId) && onEventReceivedRef.current) {
        onEventReceivedRef.current("PresentationStateChanged", {
          sessionId: Number(sessId),
          state,
        })
      }
    })

    // Picture IT Events
    connection.on("OnSyncGameState", (sessId, senderId, statePayload) => {
      if (Number(sessId) === Number(sessionId) && onEventReceivedRef.current) {
        onEventReceivedRef.current("OnSyncGameState", {
          senderId,
          statePayload,
        })
      }
    })

    connection.on("OnGameAction", (sessId, senderId, actionType, payload) => {
      if (Number(sessId) === Number(sessionId) && onEventReceivedRef.current) {
        onEventReceivedRef.current("OnGameAction", {
          senderId,
          actionType,
          payload,
        })
      }
    })

    // Ticket 01: room governance group + settings event.
    connection.on("RoomSettingsChanged", (changedRoomId, settings) => {
      if (
        Number(changedRoomId) === Number(roomId) &&
        onEventReceivedRef.current
      ) {
        onEventReceivedRef.current("RoomSettingsChanged", {
          roomId: changedRoomId,
          settings,
        })
      }
    })

    // Cross-wave contract (W2-FE-Games ↔ W3-FE-Perf): a game starting on the
    // GameHub is re-broadcast on this room's VideoChatHub group. Wake the lazy
    // /hubs/game hub via a window event and patch the RoomState cache so late
    // joiners see `activeGame` without a refetch.
    connection.on("GameSessionStarted", (payload) => {
      const targetRoomId = Number(payload?.roomId)
      if (!Number.isInteger(targetRoomId) || targetRoomId <= 0) return
      if (Number(roomId) !== targetRoomId) return

      try {
        window.dispatchEvent(
          new CustomEvent("catspeak:game-session-started", { detail: payload }),
        )
      } catch (err) {
        console.warn("[VideoChatSignalR] GameSessionStarted dispatch failed:", err)
      }

      const activeGame = {
        gameType: payload?.gameType ?? null,
        status: "active",
      }
      try {
        store.dispatch(
          roomsApi.util.updateQueryData("getRoomState", targetRoomId, (draft) =>
            applyActiveGameToRoomState(draft, activeGame),
          ),
        )
        store.dispatch(
          roomsApi.util.invalidateTags([{ type: "RoomState", id: targetRoomId }]),
        )
      } catch (err) {
        console.warn("[VideoChatSignalR] GameSessionStarted cache patch failed:", err)
      }
    })

    // Ticket 03: co-host assignment/permission change (null on revoke).
    connection.on("CoHostChanged", (changedRoomId, coHost) => {
      if (
        Number(changedRoomId) === Number(roomId) &&
        onEventReceivedRef.current
      ) {
        onEventReceivedRef.current("CoHostChanged", {
          roomId: changedRoomId,
          coHost,
        })
      }
    })

    // Ticket 04: host/co-host waiting queue changed in real time.
    connection.on("WaitingQueueChanged", (changedRoomId, queue) => {
      if (
        (String(changedRoomId) === String(roomId) ||
          Number(changedRoomId) === Number(roomId)) &&
        onEventReceivedRef.current
      ) {
        onEventReceivedRef.current("WaitingQueueChanged", {
          roomId: changedRoomId,
          queue,
        })
      }
    })

    // Ticket 05: room-scoped chat/voice restriction changed mid-session.
    connection.on("ParticipantRestrictionChanged", (changedRoomId, restriction) => {
      if (
        (String(changedRoomId) === String(roomId) ||
          Number(changedRoomId) === Number(roomId)) &&
        onEventReceivedRef.current
      ) {
        onEventReceivedRef.current("ParticipantRestrictionChanged", {
          roomId: changedRoomId,
          restriction,
        })
      }
    })

    // Ticket 05: batch variant (Block All Mics) — one message carries the
    // list of members it restricted.
    connection.on("ParticipantRestrictionsChanged", (changedRoomId, restrictions) => {
      if (
        (String(changedRoomId) === String(roomId) ||
          Number(changedRoomId) === Number(roomId)) &&
        onEventReceivedRef.current
      ) {
        onEventReceivedRef.current("ParticipantRestrictionsChanged", {
          roomId: changedRoomId,
          restrictions: Array.isArray(restrictions) ? restrictions : [],
        })
      }
    })

    // Ticket 04: personal waiting outcomes (user_{accountId}), no room filter —
    // the account can only be waiting in one room at a time.
    connection.on("WaitingAdmitted", (changedRoomId, entry) => {
      onEventReceivedRef.current?.("WaitingAdmitted", {
        roomId: changedRoomId,
        entry,
      })
    })

    connection.on("WaitingRejected", (changedRoomId, entry) => {
      onEventReceivedRef.current?.("WaitingRejected", {
        roomId: changedRoomId,
        entry,
      })
    })

    connection.on("WaitingCancelled", (changedRoomId, entry) => {
      onEventReceivedRef.current?.("WaitingCancelled", {
        roomId: changedRoomId,
        entry,
      })
    })

    const joinSessionGroup = (rawSessionId) => {
      const numeric = Number(rawSessionId)
      if (!Number.isInteger(numeric) || numeric <= 0) return
      if (staleSessionIdsRef.current.has(numeric)) return
      connection.invoke("JoinSession", numeric).catch((err) => {
        const status = err?.statusCode ?? err?.status
        const message = String(err?.message || "")
        const isGone =
          status === 404 ||
          /not found|does not exist|no active session|404/i.test(message)
        if (isGone) {
          // The session ended while we were disconnected — stop retrying it on
          // every reconnect so the 16s recovery no longer spams stale 404s.
          staleSessionIdsRef.current.add(numeric)
          console.warn(
            "[VideoChatSignalR] Session is no longer active; skipping re-join:",
            numeric,
          )
          return
        }
        console.error("[VideoChatSignalR] Failed to invoke JoinSession:", err)
      })
    }

    const joinGroups = () => {
      joinSessionGroup(sessionId)
      if (roomId) {
        connection.invoke("JoinRoom", Number(roomId)).catch((err) => {
          console.error("[VideoChatSignalR] Failed to invoke JoinRoom:", err)
        })
      }
    }

    connection
      .start()
      .then(() => {
        setIsConnected(true)
        console.log(
          "[VideoChatSignalR] Connected successfully. Joining session/room:",
          sessionId,
          roomId,
        )
        joinGroups()
        setConnectSeq((prev) => prev + 1)
      })
      .catch((err) => {
        console.error("[VideoChatSignalR] Connection failed:", err)
      })

    connection.onreconnected(() => {
      console.log(
        "[VideoChatSignalR] Automatically reconnected. Re-joining session/room:",
        sessionId,
        roomId,
      )
      joinGroups()
      setConnectSeq((prev) => prev + 1)
    })

    connectionRef.current = connection
    setConnection(connection)

    return () => {
      if (connectionRef.current) {
        console.log("[VideoChatSignalR] Stopping connection...")
        connectionRef.current.stop()
      }
      setConnection(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, hasToken, roomId, store])

  return { isConnected, connection, connectSeq }
}

export default useVideoChatSignalR
