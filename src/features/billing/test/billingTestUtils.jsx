import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { baseApi } from "@/store/api/baseApi"
import authReducer from "@/store/slices/authSlice"
import serverStatusReducer from "@/store/slices/serverStatusSlice"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

/**
 * Ticket 17D: reusable, MSW-free helpers for billing tests.
 *
 * RTK Query, Redux and React Router are wired for real; only `globalThis.fetch`
 * is stubbed. Tests therefore exercise reducers, cache tags, router hooks and
 * query lifecycles without a network or service worker.
 */

function createJsonResponse({ status = 200, body = null, headers = {} } = {}) {
  const payload = body === null || body === undefined ? null : JSON.stringify(body)

  if (typeof Response !== "undefined") {
    return new Response(payload, {
      status,
      headers: { "content-type": "application/json", ...headers },
    })
  }

  // Fallback for environments without the Fetch API primitives.
  const text = payload ?? ""
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) =>
        String(name).toLowerCase() === "content-type"
          ? "application/json"
          : (headers[name] ?? null),
    },
    json: async () => (payload === null ? null : JSON.parse(text)),
    text: async () => text,
    clone() {
      return this
    },
  }
}

/**
 * Replaces `globalThis.fetch` with a handler-driven stub.
 *
 * The handler receives `{ url, method, init, body }` and returns either a
 * `Response` or a plain `{ status, body, headers }` descriptor.
 * Returns controls: `{ calls, fetch, restore }`.
 */
export function createFetchStub(handler) {
  const originalFetch = globalThis.fetch
  const calls = []

  const fetchStub = async (input, init = {}) => {
    const requestInput =
      typeof Request !== "undefined" && input instanceof Request ? input : null
    const url = requestInput
      ? requestInput.url
      : typeof input === "string"
        ? input
        : typeof input?.url === "string"
          ? input.url
          : String(input)
    const method = String(
      init?.method ?? requestInput?.method ?? "GET",
    ).toUpperCase()

    let body = init?.body ?? null
    if (body === null && requestInput) {
      // RTK Query can pass a Request for POST/PUT bodies; clone so the
      // original stream is still readable by the caller.
      body = await requestInput.clone().text()
    }
    if (body === "") body = null

    const call = { url, method, init, body }
    calls.push(call)

    const result = await handler(call)
    if (typeof Response !== "undefined" && result instanceof Response) {
      return result
    }
    return createJsonResponse(
      result ?? { status: 404, body: { message: "Not found" } },
    )
  }

  globalThis.fetch = fetchStub

  return {
    calls,
    fetch: fetchStub,
    restore() {
      if (originalFetch === undefined) {
        delete globalThis.fetch
      } else {
        globalThis.fetch = originalFetch
      }
    },
  }
}

/**
 * Builds a small RTK store containing the shared API slice plus any extra
 * reducers a billing test needs.
 */
export function createBillingTestStore({ reducers = {}, preloadedState } = {}) {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
      serverStatus: serverStatusReducer,
      ...reducers,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
    preloadedState,
  })
}

/**
 * Renders `ui` inside Redux (`Provider`) and React Router (`MemoryRouter`).
 *
 * Pass `routes` to render an explicit `<Routes>` tree; otherwise `ui` is
 * rendered directly so router hooks such as `useLocation`/`useSearchParams`
 * still work.
 */
export function renderBillingRoute({
  ui,
  route = "/",
  routes = null,
  store = createBillingTestStore(),
} = {}) {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)

  const routerContent = routes ? (
    <Routes>
      {routes.map((item) => (
        <Route key={item.path} path={item.path} element={item.element} />
      ))}
    </Routes>
  ) : (
    ui
  )

  act(() => {
    root.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>{routerContent}</MemoryRouter>
      </Provider>,
    )
  })

  return {
    container,
    root,
    store,
    unmount() {
      act(() => {
        root.unmount()
      })
      container.remove()
    },
  }
}

/**
 * Flushes pending query state updates inside `act` so React does not warn
 * while a stubbed request resolves.
 */
export async function flushBillingUpdates(delayMs = 0) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, delayMs))
  })
}

/**
 * Polls `callback` until it stops throwing (or returns `false`), flushing
 * queued React/RTK updates in between attempts.
 */
export async function waitFor(
  callback,
  { timeout = 2000, interval = 20 } = {},
) {
  const startedAt = Date.now()
  let lastError

  while (Date.now() - startedAt < timeout) {
    try {
      const result = await callback()
      if (result !== false) return result
    } catch (error) {
      lastError = error
    }
    await flushBillingUpdates(interval)
  }

  if (lastError) throw lastError
  throw new Error(`waitFor timed out after ${timeout}ms`)
}
