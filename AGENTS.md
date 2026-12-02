# CatSpeak Web Client (`catspeak-client`) Agent Guidelines

Enforce these guidelines alongside `catspeak-security-checklist` for auth, media downloads, rich HTML/URLs, checkout, LiveKit calls, and `vercel.json`.

## 1. Clean Code, Dark Mode & Feature Architecture
- **Simplicity & Focus:** Write clean, single-responsibility React components, hooks, and RTK Query endpoints without dead fallbacks or fabricated metrics on API error.
- **Dark Mode:** Ensure all UI components and modals support dark mode with readable contrast.
- **Features (`src/features/<feature-name>/`, `src/shared/`):** Colocate feature components, hooks, state, and API modules in the feature directory; share reusable UI primitives and security utilities via `src/shared/`.

## 2. Security & Runtime Wiring Guardrails
- **Safe URLs, Previews & Rich HTML:** Always normalize/validate stored or user URLs via `getSafeMediaUrl`, `getSafeHttpUrlOrRelative`, or `getSafeExternalHttpUrl` (rejecting `\\`, `//`, control chars, and non-`http(s)`) **before** `getImageUrl`, `getYouTubeVideoId`, `<a href>`, `<iframe src>`, or `window.open(..., "_blank", "noopener,noreferrer")`. Keep `FilePreview` `blob:` previews strictly same-origin, sanitize rich HTML with `sanitizeHtml` (`dompurify` + `FORBIDDEN_TAGS`), and keep `vercel.json` CSP strict without `https:` wildcards or staging hosts.
- **Bearer Tokens & Material Downloads:** Send `Authorization: Bearer` only to exact `isTrustedApiOrigin` matches (use native/non-CORS open/download for public CDN/presigned links outside protected API gateways). Enforce `!isOwner && (allowDownload === false || downloadAllowed === false)` across previews, `PublicMaterialModal`, `ProfileMaterialsTab`, and `zipDownloader`, and append `withDownloadParam` (`?download=true`) on `/api/media/personal/` downloads.
- **Checkout & LiveKit:** Keep sequential discount UI aligned with backend rounding via `calculateVoucherDiscountsSequential` (`OrderSummary`, `CheckoutClassPage`), gate speaking stats with `canViewSpeakingTimeBalance(user, isHost)` + numeric `apiRoomId` (`GlobalCallContent`, `BreakoutActiveView`), and send only `{ roomId, sessionId }` via `buildLivekitTokenRequest` to `/livekit/token`.

## 3. Verification & Zero-Server Security Gate
- Verify helpers are wired at real runtime call sites, and run `npm run lint` (`eslint`), `npm audit --audit-level=high`, `npx vitest run --run`, and `npm run build` (`vite build`) before finishing.
