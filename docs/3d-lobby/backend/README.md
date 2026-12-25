# CatSpeak shared lobby · Backend handoff

**Request for the pilot** — Confirm whether an existing public Custom room can host one shared lobby for signed-in users. No backend implementation is requested if the checks below pass. The frontend will use the ordinary meeting flow.

Movement in the current 3D preview is local. Opening the lounge inside a meeting preserves the admitted session and current media controls. The standalone Community preview simulates guests and chat. Neither preview requests a new lobby session. Flashcards use sample data pending connection to existing queries. Resource search uses the client catalog. No new API is requested for those features.

## What the frontend needs

| Check | Expected behavior |
| --- | --- |
| One destination | Provide one stable, positive numeric room ID per environment, the room language and the moderation owner. All Community languages use the same destination. No credentials or sample tokens are needed. |
| Room lifetime | Two ordinary users can join the same active session, including when the owner is away. When the room empties, the next visitor can reopen it at the same ID. Confirm any expiry, host, admission or session time restrictions. |
| Admission and safety | Start with a proposed capacity of 10 people. Confirm the enforced limit, full-room behavior, kick and ban enforcement, moderator coverage and how to close the lobby. Confirm what happens after an intentional closure. |
| Movement | Check that an ordinary admitted member can send and receive small LiveKit data packets with their microphone and camera off, including after reconnecting. Confirm any rate limits and role restrictions. |
| Sharing | Confirm whether members may present under the current screen-share policy. Sharing is optional. Keep any existing restrictions. |

The team can provision the pilot through the current Custom room UI if those settings suffice. Please return the ID, answers and any existing constraints. A scheduled, moderated pilot is fine if the room requires a host. An always-open lobby would then need a separate decision.

## Contract to keep

- Continue existing room lookup, admission and `POST /livekit/token`. The body contains only applicable `roomId` and `sessionId` fields. The server resolves and authorizes the session. The client never chooses a LiveKit room name or signs a token.
- Movement is temporary. The proposed `catspeak.lobby.pose.v1` topic carries only presence and floor position, at up to 8 updates per moving user per second. No database writes, additional socket, browsing event stream or proxy are needed.
- Check the effective [LiveKit data publishing grant](https://docs.livekit.io/frontends/reference/tokens-grants/). It applies to room data generally. Topic names do not enforce permission boundaries. If policy blocks data, keep the restriction and report it. The client will keep the ordinary call available.

## Only if an existing capability is missing

If no stable room can be provisioned, first consider a managed room using the existing join contract. If IDs must rotate, propose a read-only lookup returning the current room ID and availability for authenticated users. If members cannot publish data safely, review a scoped lobby policy with the moderation owners before changing grants. Do not widen access across other rooms.

Higher concurrency needs a separate capacity and cost review. Both movement fan-out and room-wide audio matter. The pilot makes no claim of unlimited attendance.
