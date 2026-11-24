# Vocabulary Galaxy — Architectural Guardrails

> **Scope:** `src/features/vocabulary-galaxy/`  
> **Philosophy:** Guardrails, not handcuffs. Architectural invariants are strict; visual tuning is completely open.

---

## 1. Non-Negotiable Guardrails (Do Not Break)
1. **100% Interactive Word Pool:** Every rendered star must map 1:1 to a real vocabulary word with a valid `id` and clickable hitbox. Never inject decorative/unclickable particles or ambient dust into the scene. Only actual clickable items are visible.
2. **ID-Deterministic Layout:** Star positions, tiers, and colors must derive strictly from `hashSeed(word.id)` so words never jump across refreshes or devices.
3. **New-User Visibility (State 0):** Unlearned words (`aState = 0`) must retain enough luminance, alpha, and anatomical color tint that a brand-new user with 0 studied words still sees a full, colorful Milky Way rather than a faint grey cloud.
4. **True 3D Structure & Clickability:** Maintain vertical disk thickness (no flat $y = 0$ collapse in edge-on view), natural $1/\text{dist}$ perspective scaling, and spatial collision relaxation so dense clusters remain clickable.

---

## 2. Open for Aesthetic Tuning (No Handcuffs)
All visual parameters live in code (`layoutGenerator.js`, `shaders.js`, `galaxyConfig.js`) and are **freely adjustable** whenever iterating on the look:
- Spiral pitch angle, arm dispersion/feathering, bar proportions, and population ratios.
- Spectral color palettes, radial color blending, glow/PSF exponents, and State 0–3 radiance curves.
- Constellation stick-figure opacity, scale, and camera framing.

---

## 3. Verification
Run `npx vitest run src/features/vocabulary-galaxy` after any change to ensure determinism, bounds, and separation invariants remain intact.
