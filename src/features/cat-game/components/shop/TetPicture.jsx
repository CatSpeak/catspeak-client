import React from "react"

/** Hoa mai, hoa đào 5 cánh (prototype: TET_MAI). */
export const Blossom = ({ x, y, r = 1, petal, core }) => (
  <g transform={`translate(${x} ${y}) scale(${r})`}>
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cx="0" cy="-5.4" rx="3.4" ry="4.4" fill={petal} transform={`rotate(${a})`} />
    ))}
    <circle r="2.4" fill={core} />
  </g>
)

/** Chú dê nhỏ của năm Mùi (prototype: tetGoat, vẽ riêng cho Cat Speak). */
export const Goat = ({ className = "", ...rest }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true" {...rest}>
    <circle cx="32" cy="32" r="30" fill="#ffc800" />
    <circle cx="32" cy="32" r="26" fill="#fff4cc" />
    <path d="M18 22Q12 12 20 10Q19 17 24 21Z" fill="#b07a3a" />
    <path d="M46 22Q52 12 44 10Q45 17 40 21Z" fill="#b07a3a" />
    <ellipse cx="17" cy="28" rx="7" ry="3.5" fill="#fff" stroke="#e8d7b0" transform="rotate(-20 17 28)" />
    <ellipse cx="47" cy="28" rx="7" ry="3.5" fill="#fff" stroke="#e8d7b0" transform="rotate(20 47 28)" />
    <ellipse cx="32" cy="33" rx="13" ry="14" fill="#fff" stroke="#e8d7b0" />
    <circle cx="27" cy="30" r="2" fill="#3a2a1a" />
    <circle cx="37" cy="30" r="2" fill="#3a2a1a" />
    <ellipse cx="32" cy="38" rx="4" ry="2.6" fill="#ffb3c7" />
    <path d="M29 44Q32 52 35 44Z" fill="#f2ead8" />
    <circle cx="23" cy="36" r="2.2" fill="#ffb3c7" opacity=".7" />
    <circle cx="41" cy="36" r="2.2" fill="#ffb3c7" opacity=".7" />
  </svg>
)

/** Đèn lồng (prototype: TET_LAN). */
export const Lantern = ({ x, y, color, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M12 0v6" stroke="#8a5a00" strokeWidth="1.2" />
    <rect x="7" y="5" width="10" height="3" rx="1" fill="#ffc800" />
    <ellipse cx="12" cy="17" rx="10" ry="10" fill={color} />
    <path d="M12 7Q5 17 12 27M12 7Q19 17 12 27" stroke="#ffc80099" fill="none" strokeWidth="1" />
    <rect x="7" y="26" width="10" height="3" rx="1" fill="#ffc800" />
    <path d="M10 29v8M12 29v10M14 29v8" stroke="#ffc800" strokeWidth="1" />
  </g>
)

/**
 * Tranh Tết 9 mảnh của sự kiện (prototype: shPuzzle). Mảnh chưa mở bị che; tranh là cảnh riêng của Cat Speak
 * (đèn lồng, hoa mai, hoa đào và chú dê năm Mùi).
 */
const TetPicture = ({ pieces, total, label }) => (
  <svg viewBox="0 0 90 90" className="size-32 shrink-0 rounded-xl" role="img" aria-label={label}>
    <rect width="90" height="90" fill="#c8102e" />
    <circle cx="45" cy="54" r="30" fill="#e3222f" />
    <Lantern x={4} y={0} color="#ffb020" s={0.8} />
    <Lantern x={67} y={0} color="#ffb020" s={0.8} />
    <path d="M8 86 Q20 60 34 70 Q30 52 46 50" stroke="#6b3a1a" strokeWidth="2.5" fill="none" />
    <Blossom x={34} y={70} petal="#ffcf33" core="#e08a00" />
    <Blossom x={46} y={50} petal="#ffcf33" core="#e08a00" r={0.8} />
    <Blossom x={20} y={64} petal="#ffb3c7" core="#e0577f" r={0.9} />
    <Blossom x={76} y={74} petal="#ffb3c7" core="#e0577f" />
    <Goat x="45" y="40" width="40" height="40" />
    {Array.from({ length: total }, (_, i) =>
      i < pieces ? null : (
        <g key={i}>
          <rect x={(i % 3) * 30 + 0.5} y={Math.floor(i / 3) * 30 + 0.5} width="29" height="29" rx="3" fill="#3b1f12" />
          <text
            x={(i % 3) * 30 + 15}
            y={Math.floor(i / 3) * 30 + 20}
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill="#ffcf33"
            opacity=".6"
          >
            ?
          </text>
        </g>
      ),
    )}
  </svg>
)

export default TetPicture
