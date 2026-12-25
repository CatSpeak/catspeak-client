# CatSpeak 3D campus

**Decision** — Use the 3D campus to reach CatSpeak pages, learning tools and other spaces. Each caller can choose their own environment or return to video. Changing scenes never joins a meeting, changes audio access or moves other participants. Everyone in the same call can still hear each other.

The current frontend is a local prototype on `feature/3d-lobby`. A future shared Community entry depends on a reusable meeting and existing LiveKit permissions. See the [backend handoff](backend/README.md) for the checks. Capacity and frame rates below are pilot targets to validate.

## Rooms and destinations

Follow any gold line from the [central ring](hub/zh-overview.png) to a doorway. The [original plan](community-floor-plan.png) shows the Chinese layout. The southwest room now opens Community, and a round table with eight stools and a floating Cat Speak logo fills the center. The following images predate the table. Compare the six-room entrance in [daylight](hub/zh-start.png) and [dark mode](hub/zh-dark-start.png) with the [five-room entrance](hub/en-start.png) and the [view back toward Workspace and Community](hub/zh-back.png).

| Dock destination | What to try |
| --- | --- |
| [Home](hub/zh-pair.png) | Walk up to the table or sofa to open Community. |
| [Learning Resources](hub/zh-learningResources.png) | The shelves and open book take you to Resources. |
| [Explore Courses](hub/zh-arch.png) | The frame, tables and board open Courses. The lectern opens Flashcards. |
| [Cat Speak](hub/zh-news.png) | The globe opens Global News. The calendar and benches offer Events, News and Messages. |
| [AI Tutor](hub/zh-aiTutor.png) | The microphone opens the vocabulary notebook in the Chinese community. |
| [My Workspace](hub/zh-workspace.png) | The writing desk opens your own profile. The shelf opens Flashcards. |

Choose **3D settings → Avatar** to switch between the blue and pink players. Only the local player uses this model. The camera occupies the head position while walking. The [Community room in dark mode](hub/zh-dark-pair.png) has a table and sofa.

Press **Esc** or tap the room button in [landscape mode](hub/landscape.png) to open the [menu](hub/menu.png). The original 32 × 28 m Classroom and Classic Studio remain optional scenes in this menu. The connected classroom is always accessible on foot. Search pages, filter by section, open shortcuts, change controls, toggle fullscreen or leave. The page directory also works from the portrait prompt and WebGL error screen. Use the flag beside Resume to change the interface language. Room names follow the website dock. For example, the English dock calls the Community destination **Home**. Changing the interface language or theme preserves your position, view direction and selected community.

### Layout and rendering

Community, prejoin and in-call views share the [same scene](../../src/features/video-call/lobby/world/lobby.js). The [directory](../../src/features/video-call/lobby/directory.js) filters the primary dock items. Pricing remains available in the page directory. The [layout](../../src/features/video-call/lobby/world/loungePlan.js) divides a full turn by the remaining room count. Six doorways sit 12.21 m from center at 60° intervals. Five sit 9.70 m from center at 72° intervals. The wall outlines and furniture footprints also drive movement checks.

Each room batches its furniture in a single mesh. Furniture footprints limit the reach of [crosshair targeting](../../src/features/video-call/lobby/world/nearby.js). Vertex ranges let the renderer highlight a single item. The renderer skips interiors outside the view through their doorways. Scene tests enforce the triangle and mesh budgets below.

The [central skylight](hub/zh-skylight.png) shares the floor ring’s center and radius. The library uses the same ceiling lamp as the other rooms in [daylight](hub/zh-library-lamp.png) and [dark mode](hub/zh-dark-library-lamp.png). [Lighting](../../src/features/video-call/lobby/world/lighting.js) shades each furniture vertex once from its own room’s lamp position. The floor and rug share one grayscale shadow texture per layout. The hub uses no live lights or shadow passes.

The [classroom](hub/zh-exploreCourses.png) shows soft shadows spreading away from the lamp. To rebake after moving furniture, render each room’s black, double-sided furniture mesh against white from 25 points across its overhead light. Project each view onto the floor and average the masks. Use a sampling radius of 0.87 m per lamp and 1.42 m for the central skylight. Clip each mask to its room outline and composite at 37% opacity with a 1 px blur. Save each layout as a 1280 × 1280 grayscale PNG spanning ±23 m with negative Z up.

The center table routes to `/:lang/cat-speak/news`. [CampusShell](../../src/features/video-call/lobby/CampusShell.jsx) holds the same canvas at the root of the router. A page opens above the paused scene. The regular route outlet handles nested links, loaders and access checks. The global call provider stays connected and supplies microphone and camera controls above the page. **Back to 3D** returns to the starting route, room, position and view direction. Entering another meeting uses the normal admission flow. External sites and full document reloads are outside this experience.

Add ordinary page links to the existing [navigation configuration](../../src/features/navigation/config/navigation.js). The [directory](../../src/features/video-call/lobby/directory.js) reads the sidebar sections, grouped workspace items, settings and footer links with role and language visibility rules. Details that need an ID remain reachable from their parent page.

For a dedicated physical landmark, register a named page, group or panel in [registry.js](../../src/features/video-call/lobby/registry.js), supply a translated label, then place a station in [lobby.js](../../src/features/video-call/lobby/world/lobby.js) or [classroom.js](../../src/features/video-call/lobby/world/classroom.js). Each placement defines its anchor and footprint. Keep routing in React. Scene modules only emit local action IDs.

## Try the UI preview

Run `npm run dev:mock` and open `/en/community/lobby` on the printed local origin. You can also choose **Community lounge** above the session actions on Community. Substitute `vi`, `zh` or `ja` for the community language. Interface labels follow the app's language preference. This route is available in development. Production builds omit the entry and route unless built with `VITE_LOBBY_PREVIEW=true`.

**Inside a meeting** — Open `/:lang/meet/:id` through normal admission. Select **Preview lounge** below the join actions to explore before joining. In the call, use **3D** in the header and **Video** to return to the grid. Screen sharing, games and Watch Together take priority on the meeting stage. This local view is available in development meetings regardless of room ID. A caller in room 4 stays in room 4.

**Standalone** — The Community preview requires no sign-in and makes no call. It has simulated controls and practice chat. Leave returns to Community.

## Controls and implementation handoff

The lounge fills the viewport on desktop, tablet and phone. Entry from a button requests mouse capture. On direct navigation click the canvas first. The call bar stays visible. Use Close lounge in the menu to return to video or Community. Unsupported graphics show retry and exit actions.

| Action | Default |
| --- | --- |
| Walk and look | WASD by default, mouse to look. Base speed is 4 m/s. On touch, turn to landscape, use the bottom-left stick and drag to look. Fullscreen requests landscape where supported. Click or tap without dragging to [raise both hands](hub/zh-hands.png). |
| Use a station | Look at an item within 1.5 m of its edge. Press F or tap the single prompt on touchscreens. |
| Menu | Esc releases mouse capture and opens the menu. Press Esc again or choose Resume to return. Browsers may require another click for capture. |
| Sit or stand | Aim at the seat of a nearby stool, bench or sofa and press F. Press F again to return to your previous spot. Touch users can tap the same actions. |
| Jump | Press Space once per jump. Land before jumping again. Furniture still blocks movement. |
| Sprint | Hold either Shift key for 1.65× walking speed. Crouching takes priority. |
| Crouch | Hold either Ctrl key to [crouch](hub/zh-crouch.png). The camera lowers by 0.5 m over 280 ms. Toggle mode is available. |
| Settings | Menu or O. Click a binding and press a letter, digit, arrow, Space, Shift, Ctrl or Alt. Conflicting bindings swap. Reset restores defaults. |

[Settings](../../src/features/video-call/lobby/settings.js) are stored locally. Mouse yaw uses movementX × sensitivity × 0.022 × π / 180 radians per event. Sensitivity defaults to 5. Use the 1–10 slider or enter the exact value in steps of 0.01. DPI stays on the mouse. The expected distance is 914.4 / (DPI × sensitivity × 0.022) cm per turn. At 400 DPI and sensitivity 5 that gives 20.78 cm. [Capture](../../src/features/video-call/lobby/useImmersiveView.js) requests unadjusted movement, then tries regular pointer lock if raw input is unsupported. Verify physical travel on target hardware. Touch uses a separate swipe scale.

[Studio](../../src/features/video-call/lobby/world/studio.js) builds the 26 × 22 hall. Keep furniture colliders in [plan.js](../../src/features/video-call/lobby/world/plan.js) aligned with visible props. [Explore](../../src/features/video-call/lobby/world/explore.js) owns movement, camera, interaction and rendering. A local [body](../../src/features/video-call/lobby/world/body.js) follows yaw and crouch height in one draw. Walking animates the continuous silhouette based on distance traveled. Reduced motion disables stride and hand gestures. No body poses are sent to peers. [MeetingLounge](../../src/features/video-call/lobby/MeetingLounge.jsx) manages panels and input focus.

Earlier Classic Studio references — [Fullscreen](first-person.png) · [Mobile](mobile.png) · [Body](body.png)

| Feature | Current preview | Path to live use |
| --- | --- | --- |
| Floor, stations and movement | Local first-person WebGL 2 view | Share the same floor coordinates across clients. |
| People and positions | Three sample guests in the standalone participant list. No simulated guests in calls. | Use the admitted LiveKit roster and data packets after the room and grants are confirmed. |
| Mic, camera and chat | Existing controls inside meetings, simulated controls on Community | Keep the existing meeting policy and permission flow. |
| Browse | Existing CatSpeak catalog, language filters, search and validated external links | No new endpoint. External websites open in another tab. |
| Flashcards | Three sample Japanese cards | Connect the existing authenticated deck and card queries. |

When connecting the real room, replace the standalone preview entry with the guarded meeting flow below. Never load the sample roster or practice messages into an active call.

## Future shared visits

The planned shared experience starts with **Join Lobby** on Community, followed by the normal device check. Explore a study lounge in first person. Shared cat avatars and speaker indicators are planned. Everyone hears the same conversation regardless of distance. Moving away never implies privacy.

| Place | What I can do | What other people see |
| --- | --- | --- |
| Plaza | Walk with WASD or the mobile stick. Open the existing chat and participant panel. | My avatar moves and lights up when I speak. Normal call and chat visibility still applies. |
| Library and classroom board | Search CatSpeak resources, filter by language or category, open a detail view and go back. Follow a validated external link in a new tab. | My location. The lobby sends no search terms, clicks, URLs or browsing history. |
| Lectern or Studio bookshelf | Browse one of my flashcard decks and flip cards privately. | My location. Card content and answers stay out of lobby traffic. |
| Presentation screen | Choose **Share screen** through the current permission and browser picker flow. Stop with the existing controls. | Only content I explicitly select for sharing. The presentation takes over the main stage. |

Keep resources in one React panel across all scenes. Keep text selectable, inputs native and scrolling normal. On phones, expand the same panel into a sheet. Close it to return to the same spot. Stop movement while a field, panel, menu or dialog has focus. Support keyboard focus return, reduced motion, dark mode and the existing four UI languages.

## One destination, one call

1. Add a featured entry to [RoomsPage](../../src/features/rooms/pages/RoomsPage.jsx) at `/:lang/community`. Use one public deployment setting such as `VITE_LOBBY_ROOM_ID` for an existing persistent Custom room. Use the same ID across languages. Hide the entry when unconfigured. Never create a room per visitor or find one by display name.
2. Reuse the existing meeting URL `/:lang/meet/:id`, active-call and cross-tab switch checks, authentication, launcher, pre-join, capacity, approval and ban handling. Return an existing lobby caller to their session. Ask before switching from another call. Offer a retry if full or unavailable. Never silently put arrivals in a second lobby.
3. Enable the lobby view only after the approved, connected room matches the configured ID. Keep the choice local to that call, separate from the saved video layout. A direct meeting link must work too. Defer a standalone route until there is a use for the lobby outside a call.
4. Keep [GlobalVideoCallProvider](../../src/features/video-call/context/GlobalVideoCallProvider.jsx) and [GlobalCallContent](../../src/features/video-call/context/GlobalCallContent.jsx) in charge of LiveKit, audio, devices, subscriptions, chat and moderation. The scene never joins a room, fetches a token or opens a second microphone.
5. In [VideoCallRoom](../../src/features/video-call/pages/VideoCallRoom.jsx), select one central view. Preserve Watch Together and [VideoGrid](../../src/features/video-call/components/VideoGrid.jsx) behavior for active media, games and screen shares. Pause the scene for those activities and restore the previous view afterwards. Retain the header, captions, call controls and participant access. Avoid a hidden video grid and stale pinned-camera subscriptions.

## Frontend stack and ownership

| Area | Choice | Implementation boundary |
| --- | --- | --- |
| UI and data | Existing React 19, JavaScript, Vite, Tailwind, RTK Query and i18n | Keep discovery in `features/rooms`. Put the meeting-specific code under `src/features/video-call/lobby/`. Reuse existing UI primitives. |
| 3D | Three.js WebGL 2 | [FirstPerson](../../src/features/video-call/lobby/FirstPerson.jsx) imports the renderer on demand. Static objects share geometry and materials through instancing. |
| Movement | Each scene supplies bounds, spawn, obstacles and station anchors | Keyboard and stick input drive movement. Keep frame updates in the render loop. No physics engine or per-frame Redux actions. |
| Shared presence | Current `livekit-client` and the room provided by the app | One `useLobbyPresence` hook owns the topic and cleanup. Test the packet codec and interpolation separately. |
| Desk | One normal HTML panel alongside the canvas | Reuse catalog filtering from [ResourcesHubPage](../../src/features/websites/pages/ResourcesHubPage.jsx) and the existing [website lookup](../../src/features/websites/api/websiteApi.js). Fetch [flashcards](../../src/features/ai-tutor/api/flashcardApi.js) one page at a time on demand. Show real loading, empty and error states. |

Keep the React panel in the existing provider tree. Do not mount another app, render pages to canvas textures or run a second WebGL vocabulary scene. The room artist needs a floor layout, nearby interaction points and an original low-poly avatar with a few color variants. One frontend engineer can prototype all of this with primitives before art production.

## Browsing and sharing boundaries

CatSpeak's [deployment policy](../../vercel.json) sets `frame-ancestors 'none'` and `X-Frame-Options: DENY`. Embedding CatSpeak routes within another CatSpeak page would fail. The wider external site list is scoped to `/resources/:id`. An allowed site can still refuse embedding through its own [frame policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors). The [call document's frame sources](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-src) also apply.

- Keep the MVP free of new frames and CSP changes. Offer in-room browsing of CatSpeak content and mark external destinations **Open in new tab**. Keep the call tab intact. Check audio continuity on mobile when switching tabs.
- Resolve catalog IDs locally. Reject raw protocol-relative paths, backslashes and control characters before [getSafeExternalHttpUrl](../../src/shared/utils/safeUrl.js), which currently normalizes some inputs. Open only validated links with `noopener noreferrer`. Never send a bearer token to an external site.
- Movement packets cannot trigger navigation or capture. Keep sharing behind the existing [screen-share action](../../src/features/video-call/hooks/useScreenShare.js) and [browser permission prompt](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) where supported. Warn that sharing a whole window or screen can reveal private panels. Keep a visible sharing indicator and Stop control.

If users often leave the desk for the same partner site, evaluate that site's supported embed separately. Require an exact origin, a sandbox with minimal permissions, an external link fallback and a review of every applicable CSP directive. Check direct loads and in-app navigation in a deployed browser. Avoid wildcard sources and proxies that bypass framing restrictions.

## How everyone sees movement

Future work. Use the existing [LiveKit data packet API](https://docs.livekit.io/transport/data/packets/) on `catspeak.lobby.pose.v1`. Include an allowlisted scene ID and render peers only in the matching scene. Clear old poses when a peer changes scenes. All scenes share call audio. No additional WebSocket or server tick loop is planned.

- Take roster, names, speaking state and departures from LiveKit. Reuse [human participant filtering](../../src/features/video-call/utils/participantIdentity.js). Show callers without a position in the participant list. Never invent a location for them.
- Send compact absolute floor position, heading and sequence number at up to **8 Hz while moving**, using lossy delivery. Render local motion immediately. Interpolate remote samples over about 120 ms. Stop at the latest known position after loss. A missing packet must never cause continuous walking.
- Send a reliable final position on stop. On entry and reconnect, request a fresh snapshot and have each active peer reply with only its own position to the requester. Rate-limit requests and replies. Use a low-frequency visibility heartbeat to expire stale avatars when a tab sleeps. Clear state on departure, session change or breakout. Reannounce on return.
- Validate topic, sender, size, schema, bounds, rate and ordering before applying updates. Key positions by the actual LiveKit participant and connection lifetime. Discard payload identity claims. Skip this topic before decoding in [useSystemMessages](../../src/features/video-call/hooks/useSystemMessages.js). Unsubscribe on cleanup, including React Strict Mode remounts.
- If data permission is missing or publishing fails, clearly indicate unavailable movement and keep the call and private tools usable. A local walk must never appear to be shared when it is not.

At 8 updates per second, 10 people moving continuously produce up to 720 movement deliveries per second across the room. At 50 people the same pattern produces 19,600. This estimate assumes every update reaches every other person and excludes audio, video and protocol overhead. Measure before increasing the room limit.

## Performance budget

[Scene tests](../../src/features/video-call/lobby/world/scenes.test.js) count both indexed and non-indexed triangles and mesh batches for all three rooms in light and dark mode. Keep each under 50,000 triangles and 40 batches including the local body. These counts exclude driver overhead and do not predict sustained FPS. The renderer lowers resolution after sustained slow walking frames and stops drawing once motion settles.

The planning build reported **1,402.52 kB gzip** for the existing `index` JavaScript chunk and **121.45 kB gzip** for `VideoCallRoom`. These are individual chunk sizes. Measure total transfers separately with a cold browser cache. Keep the 3D imports out of both chunks and verify this on each pilot build.

| Measure | Proposed acceptance target |
| --- | --- |
| Ordinary calls and Community before entering 3D | Zero requests for the 3D engine or room art. Check the production network waterfall. |
| First 3D visit | Aim for at most 350 KiB compressed incremental JS and 1 MiB transferred room art. Measure all lazy dependencies. |
| While walking | Target 60 fps on a typical laptop and 30 fps on a midrange phone during a call. Start at a pixel ratio capped at 1.4 desktop and 1 mobile. |
| Idle or background | Use [on-demand rendering](https://r3f.docs.pmnd.rs/advanced/scaling-performance). Stop drawing once motion settles. Suspend drawing and movement sends when hidden or in picture-in-picture. Leave audio under the call provider. |
| Meeting quality | Compare the same 10-person test in grid and 3D. Check audio dropouts, video freezes, CPU, memory and sustained frame time over 15 minutes. Reject a mode that repeatedly disrupts audio. |

Keep live shadows, post-processing and video textures off. Measure resolution scaling on real phones. On WebGL failure, keep retry and exit available while the call stays connected.

## Delivery order

| Milestone | Ready when |
| --- | --- |
| 1. Validate navigation | Test all three rooms in light and dark mode. Use reception during a call and return to the same position. Verify the same audio session remains connected and shortcuts work with WebGL disabled. |
| 2. Profile the local experience | Check sustained frame time and audio quality on a laptop and phone. Verify mute, chat, leave, view changes, private panels and renderer recovery. Closing a share, game or Watch Together restores the previous room. |
| 3. Prove shared presence | Two accounts entering from different languages reach the same session and see each other move in the same scene. A late joiner sees stationary users. Reconnecting, being removed and joining a full room behave correctly. |
| 4. Pilot and measure | Test 2, 5 and 10 people on desktop browsers, iOS Safari and Android Chrome. Repeat with camera effects, slow networks, tab switching and PiP. Check a deployed build with real HTTP headers. Disable the lobby entry if quality regresses. |

Write Vitest coverage for movement, packet validation, focus, scene selection and cleanup. Test the actual join and stage components. Run the repository lint, full tests, production build and dependency audit. The [Custom room form](../../src/features/rooms/hooks/useCreateCustomRoomForm.js) defaults to 10 and caps input at 50. Confirm the enforced limit and check real-device results before raising capacity.
