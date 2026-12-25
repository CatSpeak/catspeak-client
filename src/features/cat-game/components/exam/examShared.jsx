import React, { Fragment } from "react"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import museum from "../../assets/exam/museum.svg"
import office from "../../assets/exam/office.svg"
import bikes from "../../assets/exam/bikes.svg"

/** Hình minh hoạ tự vẽ của bộ đề (XSVG trong prototype), đóng gói cùng app. */
const EXAM_IMAGES = { museum, office, bikes }

/** Văn bản của đề: giữ xuống dòng, ⟪…⟫ là chữ gạch chân (JLPT). Không dùng HTML thô. */
export const ExamText = ({ text, lang, className = "", as = "div" }) => {
  const Tag = as
  const parts = String(text ?? "").split(/⟪(.+?)⟫/g)
  return (
    <Tag className={`whitespace-pre-line ${className}`} lang={lang}>
      {parts.map((part, i) => (i % 2 ? <u key={i}>{part}</u> : <Fragment key={i}>{part}</Fragment>))}
    </Tag>
  )
}

export const ExamImage = ({ name, alt }) =>
  EXAM_IMAGES[name] ? (
    <img
      src={EXAM_IMAGES[name]}
      alt={alt}
      className="mx-auto w-full max-w-md rounded-xl border border-[var(--g-line)] bg-[var(--g-card)]"
    />
  ) : null

const SERIES_COLORS = ["#1e63d6", "#f2a900", "#e3222f"]

/** Biểu đồ cột của đề viết (xChart): { t, y: [nhãn trục x], s: [[tên, [giá trị…]]] }. */
export const ExamChart = ({ chart }) => {
  const rows = chart.y.map((label, i) =>
    Object.fromEntries([["label", label], ...chart.s.map(([name, values]) => [name, values[i]])]),
  )
  return (
    <figure className="rounded-xl border border-[var(--g-line)] bg-[var(--g-card)] p-4 text-[var(--g-ink)]">
      <figcaption className="mb-2 text-center text-sm font-bold">{chart.t}</figcaption>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "currentColor", fontSize: 12 }}
              stroke="currentColor"
              strokeOpacity={0.4}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: "currentColor", fontSize: 12 }}
              stroke="currentColor"
              strokeOpacity={0.4}
            />
            <Tooltip cursor={{ fillOpacity: 0.08 }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {chart.s.map(([name], i) => (
              <Bar key={name} dataKey={name} fill={SERIES_COLORS[i % SERIES_COLORS.length]} radius={[3, 3, 0, 0]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
