# 3D lobby handoff · 2026-12-25

Read this first. Inspect only relevant files under `src/features/video-call/lobby/`. Keep replies short and end each with the recommended thinking effort for the next prompt. See [PLAN.md](PLAN.md) only for design details.

## Current behavior

See the [local multiplayer testing guide](LOCAL-MULTIPLAYER.md) for setup, controls and troubleshooting.

- Production needs `VITE_LOBBY_PREVIEW=true` at build time. Two signed-in users join the same call, choose 3D and enter the same scene. `VideoCallRoom` passes its admitted room through `visit.js` to `world/explore.js`. `presence.js` broadcasts poses to the call. Only matching scenes render peers. No guest login or shared standalone Community room.
- `npm run dev:lobby` → http://127.0.0.1:5176/en/community/lobby in two browsers. Temporary identities, mock API, paired spawns, data only. Same pose and rendering code. Requires `livekit-server` on PATH or the local Windows binary in `node_modules/.catspeak-livekit-1.14.1/`. Loopback only (TCP 5176/17880, UDP 17882). ICE/TCP disabled because it bound to all interfaces.
- `world/peers.js` renders upright peers with relaxed arms, detached blue or pink heads and name tags. First-person camera offsets stay local. Click and tap send one reliable hand raise per animation through `presence.js` to peers in the same scene. F or touch to sit, stand or open table news. 3D is call-only. No global link or waiting-room preview. Only dev:lobby registers the test route. Defer global entry until explicitly requested.

- Background tabs send a reliable grounded snapshot marked away. Peers retain it until resume, leave or LiveKit disconnect. Active snapshots still expire after 15 seconds. A suspended tab may not answer new arrivals until it resumes.
- Elbows and knees use curved joint profiles and midpoint corrections. The seated dress follows the hips and thighs. Arches, signs and collision bounds share a symmetric half-depth about the floor seam. Gold routes join full-width thresholds flush with both faces of each arch.
- Community has a sunset triptych, potted plants, wall sconces and an oval rug. The clock above the Cat Speak hologram shows local 24-hour time. Click, tap or aim and use the interact key to switch app themes. Seated players can click or tap.

- Removed crouching and its settings. Ctrl, Alt and Command shortcuts pass through. Old Ctrl and Alt bindings are ignored. Pose packets use `catspeak.lobby.pose.v2` without a crouch field. Refresh both browsers together when upgrading.

## Checks and next step

Local check on 2026-12-25 returned HTTP 200 for the lobby and confirmed LiveKit accepted TCP connections on 17880. Two-browser gameplay remains unverified.

65 lobby tests and lobby lint passed, including shortcut handling, saved bindings, movement and gestures. Preview-enabled production build passed.

Ran checks directly because the sibling verify script is missing. Full suite passed 3,090 tests with the same 16 failures outside the lobby. Full lint still reports 315 errors and 22 warnings. Audit found 7 moderate, 9 high and 3 critical vulnerabilities.

Next check (not deployed): use two authenticated accounts on a preview-enabled deployment. Verify browser shortcuts and walking from both views, clock clicks and theme changes in WebGL, backgrounding, seated gestures, scene changes, reconnect and leave. Backend source grants data publishing. Deployed grants remain unverified.
