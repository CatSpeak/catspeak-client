# AI Agent Guidelines

## 1. Clean Code
- **Simplicity & Readability:** Write clean, readable, self-documenting code. Avoid over-engineering, premature abstractions, and dead code.
- **Single Responsibility:** Keep components, functions, and hooks focused on a single task.
- **Dark Mode:** Always ensure UI components support dark mode.

## 2. Feature-Based Architecture
- **Features (`src/features/<feature-name>/`):** Colocate all feature-specific components, hooks, state, and API calls within their feature folder.
- **Shared (`src/shared/`):** Place reusable UI primitives, generic hooks, utilities, and layout wrappers used across multiple features here.

## 3. Architecture & Design Guidelines
- Consult `docs/` for domain-specific architectural baselines and UX conventions before modifying feature logic (e.g., `docs/GALAXY_DESIGN_GUIDELINES.md`, `docs/LOADING_GUIDELINES.md`, `docs/TOAST_GUIDELINES.md`).

## 4. Dev & Mock Environment
- Do not create `.env.development.local` for dev/mock toggles; use `npm run mock-api` with `npm run dev:mock` (`vite --mode mock`) instead.
