import http from "node:http"
import { pathToFileURL } from "node:url"
import {
  GALAXY_CLUSTERS,
  generateMockGalaxyWords,
} from "../src/features/vocabulary-galaxy/mocks/mockGalaxyData.js"
import { handleInteractiveScriptMock } from "./interactiveScript.mjs"

const DEFAULT_PORT = Number(process.env.MOCK_API_PORT || 4000)

/** Create an unsigned JWT with a future `exp` so client-side expiry checks pass. */
function createMockJwt(payload = {}) {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url")
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60
  const body = Buffer.from(
    JSON.stringify({
      sub: "mock-user-1",
      role: "Student",
      exp,
      ...payload,
    }),
  ).toString("base64url")
  return `${header}.${body}.mock-signature`
}

const MOCK_USER = {
  id: "mock-user-1",
  email: "student@catspeak.local",
  fullName: "Mock Student",
  userName: "mock_student",
  role: "Student",
  accountType: "Student",
  timeZone: "Asia/Ho_Chi_Minh",
}

const GALAXY_WORDS = generateMockGalaxyWords(7000).map((w) => ({
  id: w.id,
  word: w.word,
  pinyin: w.pinyin,
  meaning: w.meaning,
  cluster_id: w.clusterId,
  galaxy_state: w.aState,
}))

// Kho Word Atlas giả cho GET /api/v1/system-vocabulary (cùng shape SystemVocabularyItemDto của Core API).
const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
const SYSTEM_VOCAB = GALAXY_WORDS.map((item, i) => ({
  id: i + 1,
  word: item.word,
  normalizedKey: String(item.word).toLowerCase(),
  reading: item.pinyin,
  partOfSpeech: "n.",
  level: CEFR_LEVELS[i % CEFR_LEVELS.length],
  topic: item.cluster_id,
  meaningVi: item.meaning,
  exampleSentence: "",
  exampleSentenceVi: "",
  imageUrl: "",
  audioUrl: "",
  accent: "us",
  datasetId: "word-atlas-open",
}))
const encodeVocabCursor = (id) => Buffer.from(JSON.stringify({ id })).toString("base64")
const decodeVocabCursor = (cursor) => {
  try {
    return JSON.parse(Buffer.from(cursor, "base64").toString("utf8")).id || 0
  } catch {
    return 0
  }
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type,Authorization,X-Community-Lang,X-Time-Zone,X-Timezone-Offset",
  })
  res.end(JSON.stringify(data))
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = ""
    req.on("data", (chunk) => {
      raw += chunk
    })
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        resolve({})
      }
    })
  })
}

export async function handleMockRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type,Authorization,X-Community-Lang,X-Time-Zone,X-Timezone-Offset",
    })
    return res.end()
  }

  const pathname = (req.url || "/").split("?")[0]
  const method = req.method || "GET"

  // Health check (clears ServerDownScreen)
  if (method === "GET" && pathname === "/api/health") {
    console.log(`[MOCK] ${method} ${pathname} -> 200`)
    return sendJson(res, 200, { status: "Healthy" })
  }

  // User profile & Presence stubs (called on app startup)
  if (
    method === "GET" &&
    (pathname === "/api/user-profile" || pathname === "/api/Account/profile")
  ) {
    console.log(`[MOCK] ${method} ${pathname} -> 200`)
    return sendJson(res, 200, MOCK_USER)
  }

  if (method === "GET" && pathname === "/api/v1/Presence/config") {
    console.log(`[MOCK] ${method} ${pathname} -> 200`)
    return sendJson(res, 200, { heartbeatIntervalSeconds: 60 })
  }

  if (method === "GET" && pathname === "/api/v1/Presence/stream") {
    console.log(`[MOCK] ${method} ${pathname} -> 200 (SSE)`)
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    })
    res.write(": connected\n\n")
    const keepAlive = setInterval(() => {
      res.write(": ping\n\n")
    }, 25000)
    req.on("close", () => clearInterval(keepAlive))
    return
  }

  // Empty-array list endpoints called on startup / layout
  const arrayEndpoints = new Set([
    "/api/conversations",
    "/api/rooms",
    "/api/explore/teachers",
    "/api/explore/courses",
    "/api/Post",
    "/api/student/reviews/pending",
    "/api/TaskProgress/active",
  ])
  if (method === "GET" && arrayEndpoints.has(pathname)) {
    console.log(`[MOCK] ${method} ${pathname} -> 200 []`)
    return sendJson(res, 200, [])
  }

  if (
    method === "GET" &&
    pathname === "/api/conversations/calls/active-incoming"
  ) {
    return sendJson(res, 200, null)
  }

  // SignalR negotiate stub so hubs don't throw 500s
  if (
    method === "POST" &&
    pathname.startsWith("/hubs/") &&
    pathname.endsWith("/negotiate")
  ) {
    console.log(`[MOCK] ${method} ${pathname} -> 200 (SignalR stub)`)
    return sendJson(res, 200, {
      negotiateVersion: 1,
      connectionId: "mock-signalr-conn",
      connectionToken: "mock-signalr-token",
      availableTransports: [],
    })
  }

  // Auth endpoints
  if (method === "POST" && pathname === "/api/Auth/login") {
    const body = await readBody(req)
    const user = { ...MOCK_USER, email: body.email || MOCK_USER.email }
    console.log(`[MOCK] ${method} ${pathname} -> 200 (${user.email})`)
    return sendJson(res, 200, {
      token: createMockJwt({ email: user.email }),
      refreshToken: "mock-refresh-token",
      user,
    })
  }

  if (method === "POST" && pathname === "/api/Auth/refresh-token") {
    console.log(`[MOCK] ${method} ${pathname} -> 200`)
    return sendJson(res, 200, {
      token: createMockJwt(),
      refreshToken: "mock-refresh-token",
    })
  }

  // Vocabulary Galaxy endpoints (both compact BE-05 and deck-based fallback)
  if (method === "GET" && pathname === "/api/v1/flashcards/galaxy") {
    console.log(`[MOCK] ${method} ${pathname} -> 200`)
    return sendJson(res, 200, {
      clusters: GALAXY_CLUSTERS,
      words: GALAXY_WORDS,
    })
  }

  if (
    method === "GET" &&
    (pathname === "/api/v1/flashcards/decks" ||
      pathname === "/api/ai/v1/flashcards/decks")
  ) {
    const decks = GALAXY_CLUSTERS.map((c) => ({
      id: c.id,
      name: c.label,
      category: "topic",
      total_cards: GALAXY_WORDS.filter((w) => w.cluster_id === c.id).length,
    }))
    console.log(`[MOCK] ${method} ${pathname} -> 200 (${decks.length} decks)`)
    return sendJson(res, 200, decks)
  }

  const deckCardsMatch = pathname.match(
    /^\/api(?:\/ai)?\/v1\/flashcards\/decks\/([^/]+)\/cards$/,
  )
  if (method === "GET" && deckCardsMatch) {
    const deckId = decodeURIComponent(deckCardsMatch[1])
    const urlObj = new URL(req.url || "/", "http://127.0.0.1")
    const limit = Number(urlObj.searchParams.get("limit") || 100)
    const offset = Number(urlObj.searchParams.get("cursor") || 0)
    const status = urlObj.searchParams.get("status")

    const allCards =
      deckId === "all"
        ? status === "due"
          ? GALAXY_WORDS.filter((w) => w.galaxy_state === 1)
          : GALAXY_WORDS
        : deckId === "recent-wrong"
          ? GALAXY_WORDS.slice(0, 30)
          : GALAXY_WORDS.filter((w) => w.cluster_id === deckId)
    const slice = allCards.slice(offset, offset + limit)
    const nextOffset = offset + slice.length
    const nextCursor = nextOffset < allCards.length ? String(nextOffset) : null

    const items = slice.map((w) => ({
      card_id: w.id,
      word: w.word,
      pinyin: w.pinyin,
      meaning_vi: w.meaning,
      example_sentence: `我每天学习${w.word}。`,
      example_pinyin: `Wǒ měitiān xuéxí ${w.pinyin}.`,
      example_meaning_vi: `Tôi học "${w.meaning}" mỗi ngày.`,
      galaxy_state: w.galaxy_state,
      is_known: w.galaxy_state >= 2,
      is_due: w.galaxy_state === 1,
      is_long_term: w.galaxy_state === 3,
    }))
    console.log(
      `[MOCK] ${method} ${pathname} -> 200 (${items.length}/${allCards.length} cards)`,
    )
    return sendJson(res, 200, { items, next_cursor: nextCursor })
  }

  // Word Atlas system vocabulary (keyset pagination theo id)
  if (method === "GET" && pathname === "/api/v1/system-vocabulary") {
    const params = new URL(req.url || "/", "http://127.0.0.1").searchParams
    const limit = Number(params.get("limit") || 50)
    
    if (!(limit > 0 && limit <= 200)) {
      return sendJson(res, 400, { message: "Limit must be between 1 and 200." })
    }
    
    const level = params.get("level")?.toUpperCase()
    const topic = params.get("topic")?.toLowerCase()
    const search = params.get("search")?.toLowerCase()
    const filtered = SYSTEM_VOCAB.filter((w) =>
      (!level || w.level === level) &&
      (!topic || w.topic === topic) &&
      (!search || w.normalizedKey.includes(search)),
    )
    const afterId = params.get("cursor") ? decodeVocabCursor(params.get("cursor")) : 0
    const rest = filtered.filter((w) => w.id > afterId)
    const items = rest.slice(0, limit)
    const hasMore = rest.length > limit
    
    console.log(`[MOCK] ${method} ${pathname} -> 200 (${items.length}/${filtered.length} words)`)
    
    return sendJson(res, 200, {
      items,
      totalCount: filtered.length,
      limit,
      nextCursor: hasMore ? encodeVocabCursor(items[items.length - 1].id) : null,
      hasMore,
    })
  }

  const systemVocabWordMatch = pathname.match(/^\/api\/v1\/system-vocabulary\/([^/]+)$/)
  if (method === "GET" && systemVocabWordMatch) {
    const word = decodeURIComponent(systemVocabWordMatch[1])
    const found =
      SYSTEM_VOCAB.find((w) => w.word === word) ||
      SYSTEM_VOCAB.find((w) => w.normalizedKey === word.toLowerCase())
    console.log(`[MOCK] ${method} ${pathname} -> ${found ? 200 : 404}`)
    return found
      ? sendJson(res, 200, found)
      : sendJson(res, 404, { message: `Word '${word}' was not found in the system vocabulary.` })
  }

  // Interactive Script + Sổ tay từ vựng
  const handledInteractive = await handleInteractiveScriptMock(req, res, {
    method,
    pathname,
    searchParams: new URL(req.url || "/", "http://127.0.0.1").searchParams,
    sendJson,
    readBody,
  })
  if (handledInteractive) return

  // Fallback for unhandled endpoints so background calls don't trigger 500s
  console.log(`[MOCK] Unhandled ${method} ${pathname} -> 200 {}`)
  return sendJson(res, 200, {})
}

export function createMockServer() {
  return http.createServer(handleMockRequest)
}

export function startMockServer(port = DEFAULT_PORT) {
  const server = createMockServer()
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.log(`Mock API server already running on http://127.0.0.1:${port}`)
      return
    }
    throw err
  })
  server.listen(port, "127.0.0.1", () => {
    console.log(`Mock API server listening on http://127.0.0.1:${port}`)
  })
  return server
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  startMockServer()
}
