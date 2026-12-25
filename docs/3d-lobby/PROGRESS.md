# 3D lobby progress

Updated 2026-12-25. See [PLAN.md](PLAN.md) for the architecture and budgets. Code lives in `src/features/video-call/lobby/`.

## Resume here

The last three requested changes are complete. No further design change is queued. Wait for the user's next request. Full-app keyboard and physical touch checks remain open.

Conserve usage. Keep file reads, tool output and replies focused. Recommend a different reasoning effort or a fresh conversation when it would help.

## Working now

- The central table has a 1.6 m radius. Eight stools sit 2.19 m from center. Gold lines run straight to the ring. Both shadow maps were rebaked. The Cat Speak logo floats above the table.
- Aim at furniture within 1.5 m of its edge to see one action. Use F, a custom binding or the touch prompt. Aim at cushions to sit and press F again to stand. The table opens CatSpeak News.
- `world/nearby.js` checks reach before testing the camera ray against nearby batch ranges or classic scene instance bounds. Seat highlights reuse the existing batches.
- The seated pose bends the knees over the seat edge and adjusts hip height while keeping feet on the floor. Both avatars retain the single body mesh.
- Diagonal movement checks the full step before sliding along obstacles. The first step after idle is capped.

## Verification

All 53 lobby tests passed. No lobby lint errors. Production build passed. Headless Edge rendered the isolated lobby, table prompt and both seated avatars looking down in light and dark examples. Full-app keyboard and physical touch testing remain open. Use `npm run dev:mock` and `/en/community/lobby` to check W+D, targeting beside desks and getting up from sofas.

The sibling verification script was absent. Direct repository checks reported 16 test failures outside the lobby, 315 lint errors and 22 warnings. npm audit reported 7 moderate, 9 high and 3 critical vulnerabilities.
