# CatSpeak Web Client (`catspeak-client`) Agent Guidelines

Enforce these guidelines alongside `catspeak-security-checklist` for auth, media downloads, rich HTML/URLs, checkout, LiveKit calls, and `vercel.json`.

## 1. Clean Code, Dark Mode & Feature Architecture
- **Simplicity & Focus:** Write clean, single-responsibility React components, hooks, and RTK Query endpoints without dead fallbacks or fabricated metrics on API error.
- **Dark Mode:** Ensure all UI components and modals support dark mode with readable contrast.
- **Features (`src/features/<feature-name>/`, `src/shared/`):** Colocate feature components, hooks, state, and API modules in the feature directory; share reusable UI primitives and security utilities via `src/shared/`.

## 2. Security & Runtime Wiring Guardrails
- **Safe URLs, Previews & Rich HTML:** Always normalize/validate stored or user URLs via `getSafeMediaUrl`, `getSafeHttpUrlOrRelative`, or `getSafeExternalHttpUrl` (rejecting `\\`, `//`, control chars, and non-`http(s)`) **before** `getImageUrl`, `getYouTubeVideoId`, `<a href>`, `<iframe src>`, or `window.open(..., "_blank", "noopener,noreferrer")`. Keep `FilePreview` `blob:` previews strictly same-origin, sanitize rich HTML with `sanitizeHtml` (`dompurify` + `FORBIDDEN_TAGS`), and keep `vercel.json` CSP strict without `https:` wildcards or staging hosts. Whenever editing `vercel.json` or adding `<iframe>`/`blob:`/media/worker/third-party sinks, cross-check every directive (`frame-src` needs `blob:` for PDF iframe previews; `vitest` does not enforce HTTP CSP headers) and verify in a real browser.
- **Bearer Tokens & Material Downloads:** Send `Authorization: Bearer` only to exact `isTrustedApiOrigin` matches (use native/non-CORS open/download for public CDN/presigned links outside protected API gateways). Enforce `!isOwner && (allowDownload === false || downloadAllowed === false)` across previews, `PublicMaterialModal`, `ProfileMaterialsTab`, and `zipDownloader`, and append `withDownloadParam` (`?download=true`) on `/api/media/personal/` downloads.
- **Checkout & LiveKit:** Keep sequential discount UI aligned with backend rounding via `calculateVoucherDiscountsSequential` (`OrderSummary`, `CheckoutClassPage`), gate speaking stats with `canViewSpeakingTimeBalance(user, isHost)` + numeric `apiRoomId` (`GlobalCallContent`, `BreakoutActiveView`), and send only `{ roomId, sessionId }` via `buildLivekitTokenRequest` to `/livekit/token`.

## 3. Verification & Zero-Server Security Gate
- Verify helpers are wired at real runtime call sites.
- Iterate with `../scripts/verify.ps1 -Repo catspeak-client` (changed files only); run the full gate once before reporting completion — this is the final gate, not a per-edit gate.
- Full gate: `../scripts/verify.ps1 -Repo catspeak-client -Full` (`npm run lint`, `npx vitest run`, `npm run build`), plus `npm audit --audit-level=high` when the network is available.

## 4. 3D lobby handoff
- Read `docs/3d-lobby/PROGRESS.md` first when resuming lobby work. Inspect only relevant files and keep replies concise.
- Update that file after each meaningful change, decision or verification result and before pausing unfinished work. Keep it short and current. Record what changed, what was verified, any blockers and the next agreed step. Keep proposals separate from completed work.
