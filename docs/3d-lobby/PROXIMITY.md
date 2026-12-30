# Two independent features for the 3D lobby

**You own Nearby text chat. Your teammate owns proximity voice.** Each person builds the UI, LiveKit behavior and tests for their own feature. Both start from `feature/3d-lobby` in `catspeak-client`. Either PR can merge first.

| | You · Nearby chat | Teammate · Proximity voice |
| --- | --- | --- |
| Branch | `feature/3d-nearby-chat` | `feature/3d-proximity-voice` |
| First working demo | Two nearby avatars exchange a message with both microphones off. | Two people in 3D hear each other fade out as they walk apart. A third person in 2D hears neither. |
| Independent test | Use the current app with no voice changes. | Use the current app with no new chat UI. |
| Deliverable | Working chatbox, delivery and speech bubbles | Working microphone isolation, distance audio and participant locations |

## You · Nearby text chat

1. Add a **Nearby** chatbox in the 3D view. Support Enter, Escape and touch. Suspend movement shortcuts while typing. Keep messages temporary and clear them when changing scenes or leaving 3D.
2. In [explore.js](../../src/features/video-call/lobby/world/core/explore.js), use the player's existing coordinates and the validated same-scene poses already passed to `peers.receive`. Keep only fresh, in-bounds peers. Clear them on removal, scene unload or reconnect. Use world positions, independent of whether an avatar is visible on screen.
3. Send plain text directly through the existing room on `catspeak.lobby.nearby.v1`. Use [reliable targeted delivery](https://docs.livekit.io/transport/data/packets/) to people within 6 m in the same scene. With no recipients, show “Nobody nearby” and send nothing. Check the actual sender, scene, distance, message size and rate on receipt. Never send Nearby text through room-wide chat.
4. Show a short-lived bubble above the sender and keep a bounded chat history. Add local translations, dark mode and tests. Leave waves and the player action menu for a separate follow-up.

**Done when** two nearby recipients see one message each, a distant or different-scene observer receives no packet, a 2D observer receives no packet, and typing does not move the player. Test with microphones disabled. No voice branch or mock audio service is needed.

## Teammate · Proximity voice

1. Reuse the admitted LiveKit room and existing microphone. In [presence.js](../../src/features/video-call/lobby/presence.js), read the existing local `update` and validated remote poses internally. Preserve the public `connectPresence` interface and pose format used by the renderer. Keep movement at up to 8 Hz.
2. Track explicit 2D or 3D membership at call level even when the canvas is absent. Use a separate reliable topic, `catspeak.lobby.location.v1`, for mode and scene changes. Show locations and speaking state in the existing participant list. Hiding the canvas for a screen share must never silently move someone into 2D audio.
3. Keep 2D microphones within 2D. In 3D, require the same scene and a fresh position. Start at full volume through 2 m, fade to silence at 6 m and unsubscribe beyond range. Apply direction locally. Keep unknown, stale or transitioning peers silent. Handle late join, reconnect, republish and explicit return to 2D.
4. Apply [publisher permissions](https://docs.livekit.io/transport/media/publish/) and [selective subscriptions](https://docs.livekit.io/transport/media/subscribe/) in both modes. Preserve host mute, saved volumes and existing camera and screen-share rules. Prevent duplicate playback from the call audio renderer. Update subscriptions when the audience changes, never every frame.

**Done when** two people in 2D and two in 3D can talk simultaneously within their own pairs. Everyone sees all four locations. Walk away, teleport, reconnect and switch back to 2D. Check excluded microphone traffic stops, with no double audio or automatic unmute. No chat branch is needed.

## File ownership

Paths are relative to [src/features/video-call](../../src/features/video-call/). Each developer owns tests and styles alongside their code.

| You | Teammate |
| --- | --- |
| New `lobby/nearby-chat/` | New `lobby/proximity-voice/` |
| `lobby/MeetingLounge.jsx`, `lobby/FirstPerson.jsx`, `lobby/copy.js` | `lobby/presence.js`, `lobby/visit.js`, `lobby/registry.js` |
| `lobby/world/core/explore.js`, `lobby/world/avatar/peers.js` | `pages/VideoCallRoom.jsx`, `components/ParticipantList.jsx`, `components/ParticipantItem.jsx` |
| Chat input, bubble rendering and message transport | Call providers, microphone hooks, subscription policy and media utilities |

Use the existing boundary between `explore.js` and `presence.js`. Neither feature imports the other, creates another room connection or broadcasts a second movement stream. Keep unrelated formatting and lockfile edits out of both PRs. Record results in each PR. The integration owner consolidates the [handoff](PROGRESS.md).

**One existing limitation** — presence currently accepts only the lobby, classroom and studio. Both developers can start there today. The voice owner should submit the small nine-scene allowlist fix separately, using [registry.js](../../src/features/video-call/lobby/registry.js) and testing unknown scene rejection. Either branch can pull that fix without taking the other feature. It is required for testing all nine scenes.

## Branches and merge order

Run `git fetch origin` from a clean working tree. Both use the same starting commit on `origin/feature/3d-lobby`.

| Developer | Create your branch once |
| --- | --- |
| You | `git switch -c feature/3d-nearby-chat origin/feature/3d-lobby` |
| Teammate | `git switch -c feature/3d-proximity-voice origin/feature/3d-lobby` |

Commit and push your own branch with `git push -u origin HEAD`. Open separate PRs into `feature/3d-lobby`. Whichever feature passes its own tests first can merge first. A push to a personal branch does not update the shared branch.

After a PR merges, commit your local work, stay on your own feature branch and run the following.

```powershell
git fetch origin
git merge origin/feature/3d-lobby
```

On a clean local `feature/3d-lobby` instead, use `git pull --ff-only origin feature/3d-lobby`. File ownership reduces conflicts. Run both feature checks together after merging.

## Before a combined pilot

- **Existing meeting chat** — the new Nearby box does not change the old room-wide channel. After the independent PRs, the chat owner uses the confirmed mode roster to restrict ordinary meeting chat to 2D participants. Verify recipients on the wire. Keep system notices and moderation meeting-wide. Complete this before promising full communication separation.
- **Testing** — begin with [two local accounts](LOCAL-MULTIPLAYER.md), then test mixed groups, all nine scenes and a third person joining a conversation. Run 10 people for 15 minutes, then 20 if permitted. Compare clustered and spread-out groups. Record server CPU, LiveKit outgoing traffic, inbound tracks, packet loss, reconnects and mobile frame time. Run the repository verification gate.
- **Backend scope** — both features are frontend-only for the pilot assuming deployed LiveKit grants allow data, subscriptions and role-appropriate microphone publishing. No new API, token fields, database or SignalR work is planned. Keep the existing token request unchanged. Confirm deployed grants, older clients, recording, transcription and screen-share audio before rollout.
- **Privacy** — clients report positions. LiveKit can enforce a publisher's recipient list, but it cannot establish that a reported position is genuine. If independently verified membership or location is required, involve the backend developer before describing the experience as private.
