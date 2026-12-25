# 3D lobby handoff · 2026-12-25

Read this first. Inspect only relevant files under `src/features/video-call/lobby/`. Keep replies short and end each with the recommended thinking effort for the next prompt. See [PLAN.md](PLAN.md) only for design details.

## Current behavior

See the [local multiplayer testing guide](LOCAL-MULTIPLAYER.md) for setup, controls and troubleshooting.

- Removed the build flag. New calls start in 2D in every build. Each connected participant can choose 3D in the header and return with Video. The choice stays local to that call. `VideoCallRoom` passes its admitted room through `visit.js` to `world/explore.js`. `presence.js` broadcasts poses to the call. Only matching scenes render peers.
- Local testing uses the normal meeting flow on port 5173 with the seeded student and teacher. Removed the standalone test server, mock token endpoint, temporary identities, route and server SDK.
- `world/peers.js` renders upright peers with relaxed arms, detached blue or pink heads and name tags. First-person camera offsets stay local. Click and tap send one reliable hand raise per animation through `presence.js` to peers in the same scene. F or touch to sit, stand or open table news. 3D is call-only. No global link or waiting-room preview. Defer global entry until explicitly requested.

- Background tabs send a reliable grounded snapshot marked away. Peers retain it until resume, leave or LiveKit disconnect. Active snapshots still expire after 15 seconds. A suspended tab may not answer new arrivals until it resumes.
- Elbows and knees use curved joint profiles and midpoint corrections. The seated dress follows the hips and thighs. Arches, signs and collision bounds share a symmetric half-depth about the floor seam. Gold routes join full-width thresholds flush with both faces of each arch.
- Community has a sunset triptych, potted plants, wall sconces and an oval rug. The clock above the Cat Speak hologram shows local 24-hour time. Click, tap or aim and use the interact key to switch app themes. Seated players can click or tap.

- Removed crouching and its settings. Ctrl, Alt and Command shortcuts pass through. Old Ctrl and Alt bindings are ignored. Pose packets use `catspeak.lobby.pose.v2` without a crouch field. Refresh both browsers together when upgrading.

## Checks and next step

Local normal flow (2026-12-25) — user confirmed joining via localhost. [Local LiveKit Test](http://localhost:5173/zh/meet/6) belongs to the seeded student. Stopped both standalone processes and removed the downloaded server. Normal Vite and Docker LiveKit still listen on 5173 and 7880.

Fixed StrictMode sending an immediate leave on mount by checking for a real unmount after one microtask. Regression failed before the fix and passed afterward.

Ran checks directly because the sibling verify script is missing. Production build passed with a separate MeetingLounge bundle. Full suite had 16 existing failures and a call-provider timeout. All 73 lobby and provider tests passed on rerun. Full lint flagged an unused development token plugin beyond the baseline 315 errors and 22 warnings. Removed that unregistered plugin and verified targeted lint and references. Audit found 7 moderate, 9 high and 3 critical vulnerabilities.

Next check after deployment — confirm both accounts start in 2D, switching one to 3D leaves the other in 2D, and both see each other after entering the same scene. Deployed grants remain unverified.
