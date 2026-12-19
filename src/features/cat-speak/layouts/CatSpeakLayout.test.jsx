import React from "react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import CatSpeakLayout from "./CatSpeakLayout"

describe("CatSpeakLayout landmarks", () => {
  it("does not nest a <main> landmark inside the page shell", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/cat-speak/calendar"]}>
        <Routes>
          <Route element={<CatSpeakLayout />}>
            <Route path="/cat-speak/calendar" element={<div>Calendar</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    expect(html).toContain("Calendar")
    expect(html).not.toContain("<main")
  })
})
