/**
 * Sổ tay unit của server (GET /v1/learn/units/{id}/handbook) theo dạng unit mà UnitNotebook đọc
 * ({ words, grammar, examples }, xem utils/curriculum.js). Ngữ pháp lấy mục đầu tiên; unit không có ngữ pháp
 * (zh, ja trong seed hiện tại) thì dùng tên ngữ pháp của unit.
 */
export const toNotebookUnit = (handbook, grammarTitle = "") => {
  const vocab = Array.isArray(handbook?.vocab) ? handbook.vocab : []
  const grammar = Array.isArray(handbook?.grammar) ? handbook.grammar[0] : null
  const examples = Array.isArray(grammar?.examples) ? grammar.examples : []
  return {
    words: vocab.map((v) => ({ w: v.word, r: v.reading || "", m: v.meaningVi || "" })),
    grammar: { name: grammar?.title || grammarTitle, explain: grammar?.explanationVi || "" },
    examples: examples.filter((e) => e.text).map((e) => ({ full: e.text, disp: e.text, vi: e.meaningVi || "" })),
  }
}
