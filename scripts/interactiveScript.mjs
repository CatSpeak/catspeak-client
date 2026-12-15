/**
 * Endpoint mock cho Interactive Script npm run dev:mock.
 * Dữ liệu và logic nằm ở src/features/interactive-script/mock/mockApi.js.
 */
import * as mockApi from "../src/features/interactive-script/mock/mockApi.js"

/** Trả về true nếu request đã được xử lý. */
export async function handleInteractiveScriptMock(req, res, ctx) {
  
  const { method, pathname, searchParams, sendJson, readBody } = ctx
  const reply = (status, data, note = "") => {
    console.log(`[MOCK] ${method} ${pathname} -> ${status}${note ? ` (${note})` : ""}`)
    sendJson(res, status, data)
    return true
  }

  if (method === "GET" && pathname === "/api/interactive-script/random") {
    const script = mockApi.getRandomScript({
      languageCommunity: searchParams.get("languageCommunity"),
      currentScriptId: searchParams.get("currentScriptId"),
    })
    return reply(200, script, script.id)
  }

  const translationMatch = pathname.match(/^\/api\/interactive-script\/([^/]+)\/translation$/)
  if (method === "GET" && translationMatch) {
    return reply(
      200,
      mockApi.getScriptTranslation({
        id: decodeURIComponent(translationMatch[1]),
        targetLanguage: searchParams.get("targetLanguage"),
      }),
    )
  }

  if (method === "GET" && pathname === "/api/interactive-dictionary/lookup") {
    const word = searchParams.get("word") || ""
    return reply(200, mockApi.lookupWord({ 
      word, 
      scriptId: searchParams.get("scriptId") 
    }), word)
  }

  if (pathname === "/api/interactive-vocabulary") {
    if (method === "GET") {
      return reply(200, mockApi.getVocabularies())
    }

    if (method === "POST") {
      return reply(201, mockApi.saveVocabulary(await readBody(req)))
    }
  }

  const vocabIdMatch = pathname.match(/^\/api\/interactive-vocabulary\/([^/]+)$/)
  if (method === "DELETE" && vocabIdMatch) {
    return reply(200, mockApi.deleteVocabulary(decodeURIComponent(vocabIdMatch[1])))
  }

  if (method === "POST" && pathname === "/api/interactive-dictionary/contribute") {
    return reply(200, mockApi.acknowledge())
  }
  if (method === "POST" && /^\/api\/interactive-script\/[^/]+\/report$/.test(pathname)) {
    return reply(200, mockApi.acknowledge())
  }

  return false
}
