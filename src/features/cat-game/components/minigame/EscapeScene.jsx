import React from "react"
import { ESCAPE_GAME } from "../../utils/escapeGame"

/**
 * Cảnh nhìn ngang của Minigame 7 (prototype: ES_SCN, esWall, esBulb, esCatNpc, esDoorSvg trong 099-canh-minh-hoa.js,
 * nét vẽ riêng của Cat Speak). Đồ vật và cửa là nút đặt chồng lên tranh. Các nút này bị ẩn khỏi trình đọc màn hình và
 * phím Tab, vì hàng đồ vật bên dưới tranh (trong trang) đã có cùng các nút đó.
 */
const INK = "#2a1a14"
const LINE = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: "round" }

const SharedDefs = () => (
  <defs>
    <radialGradient id="es-glow">
      <stop offset="0" stopColor="#fff6d0" stopOpacity=".95" />
      <stop offset=".45" stopColor="#ffe9a8" stopOpacity=".35" />
      <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
    </radialGradient>
    <linearGradient id="es-shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#000" stopOpacity=".45" />
      <stop offset="1" stopColor="#000" stopOpacity="0" />
    </linearGradient>
    <linearGradient id="es-night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#0f1b3d" />
      <stop offset="1" stopColor="#2b3a6b" />
    </linearGradient>
  </defs>
)

/** Giấy dán tường hoa văn, ốp gỗ chân tường và sàn caro. */
const Wall = ({ id, paper, motif, skirting }) => (
  <>
    <defs>
      <pattern id={`es-wp-${id}`} width="44" height="52" patternUnits="userSpaceOnUse">
        <rect width="44" height="52" fill={paper} />
        <g fill={motif}>
          <path d="M22 4 C28 12 28 18 22 24 C16 18 16 12 22 4Z" />
          <path d="M22 24 C30 26 34 32 30 38 C26 34 24 30 22 24Z" />
          <path d="M22 24 C14 26 10 32 14 38 C18 34 20 30 22 24Z" />
          <circle cx="22" cy="42" r="3" />
          <circle cx="0" cy="26" r="4" />
          <circle cx="44" cy="26" r="4" />
          <path d="M0 0 q6 6 0 12 q-6 -6 0 -12Z M44 0 q6 6 0 12 q-6 -6 0 -12Z M0 52 q6 -6 0 -12Z M44 52 q-6 -6 0 -12Z" />
        </g>
        <path d="M8 26 q6 -8 14 -2 q8 -6 14 2" fill="none" stroke={motif} strokeWidth="1.4" />
      </pattern>
      <pattern id={`es-fl-${id}`} width="40" height="20" patternUnits="userSpaceOnUse">
        <rect width="40" height="20" fill="#f3efe6" />
        <path d="M0 10 L10 0 L20 10 L10 20Z M20 10 L30 0 L40 10 L30 20Z" fill="#2f2b2a" />
      </pattern>
    </defs>
    <rect width="400" height="250" fill={`url(#es-wp-${id})`} />
    <rect width="400" height="250" fill="#00000010" />
    <rect y="222" width="400" height="30" fill={skirting} {...LINE} />
    <path d="M0 230 H400" stroke="#00000033" />
    <rect y="252" width="400" height="68" fill={`url(#es-fl-${id})`} />
    <path d="M0 252 H400" {...LINE} />
    <rect y="252" width="400" height="68" fill="url(#es-shade)" opacity=".35" />
  </>
)

const Bulb = ({ x, len, delay }) => (
  <g style={{ "--d": `${delay}s` }}>
    <path d={`M${x} 0 V${len}`} stroke={INK} strokeWidth="2" />
    <rect x={x - 3} y={len - 2} width="6" height="7" fill={INK} />
    <circle cx={x} cy={len + 22} r="56" fill="url(#es-glow)" className="es-flicker" />
    <circle cx={x} cy={len + 20} r="17" fill="#fffaf0" fillOpacity=".55" {...LINE} />
    <path d={`M${x - 4} ${len + 22} q4 -9 8 0`} stroke="#e0a83a" strokeWidth="1.6" fill="none" />
    <circle cx={x} cy={len + 21} r="5" fill="#fff3c4" />
  </g>
)

/** Mèo nhìn ¾, nét viền đậm. */
const CatNpc = ({ x, y, s, fur, cloth, glasses, vest, bow, hat }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-26 70 Q-30 20 0 16 Q30 20 26 70Z" fill={cloth} {...LINE} />
    {bow && <path d="M-8 22 L0 28 L8 22 L8 32 L0 28 L-8 32Z" fill={INK} />}
    {vest && <path d="M-10 24 L0 60 L10 24" fill="#e9e4d8" {...LINE} />}
    <g className="es-head">
      <path d="M-20 -6 L-22 -34 L-6 -20Z" fill={fur} {...LINE} />
      <path d="M20 -6 L22 -34 L6 -20Z" fill={fur} {...LINE} />
      <ellipse cx="0" cy="-2" rx="24" ry="21" fill={fur} {...LINE} />
      {glasses && (
        <>
          <circle cx="-9" cy="-3" r="6.5" fill="#ffffff55" {...LINE} />
          <circle cx="9" cy="-3" r="6.5" fill="#ffffff55" {...LINE} />
          <path d="M-2.5 -3 H2.5" stroke={INK} strokeWidth="2" />
        </>
      )}
      <g className="es-blink">
        <ellipse cx="-9" cy="-3" rx="2.3" ry="3" fill={INK} />
        <ellipse cx="9" cy="-3" rx="2.3" ry="3" fill={INK} />
      </g>
      <path d="M-2 6 h4 l-2 2z" fill="#c9566b" />
      <path d="M-6 10 q3 3 6 0 q3 3 6 0" stroke={INK} strokeWidth="1.6" fill="none" />
      <path d="M-14 6 h-12 M-14 9 l-11 3 M14 6 h12 M14 9 l11 3" stroke={INK} strokeWidth="1.2" />
      {hat}
    </g>
  </g>
)

/** Cửa ra, với 4 đèn màu sáng lên khi ổ khóa cùng màu đã mở. */
const Door = ({ box: [x, y, w, h], lit }) => (
  <g>
    <rect x={x - 6} y={y - 6} width={w + 12} height={h + 6} fill="#5a3a22" {...LINE} />
    <rect x={x} y={y} width={w} height={h} fill="#7a5233" {...LINE} />
    <rect x={x + 7} y={y + 28} width={w - 14} height={h * 0.34} fill="#6a4529" {...LINE} />
    <rect x={x + 7} y={y + h * 0.52} width={w - 14} height={h * 0.4} fill="#6a4529" {...LINE} />
    <circle cx={x + w - 10} cy={y + h * 0.5} r="4" fill="#e0b54a" {...LINE} />
    {ESCAPE_GAME.colors.map((c, i) => (
      <circle
        key={i}
        cx={x + w / 2 - 15 + i * 10}
        cy={y + 13}
        r="4"
        fill={lit[i] ? c.bg : "#3b2a20"}
        stroke={INK}
        strokeWidth="1.5"
        className={lit[i] ? "es-lit" : undefined}
      />
    ))}
  </g>
)

const BOOKS = ["#6c8f5e", "#c8a15a", "#56718f", "#8a5c7a", "#b5774b", "#4e7d6d"]

const Library = () => (
  <>
    <Wall id="lib" paper="#3e5446" motif="#4f6a57" skirting="#5a3a22" />
    <Bulb x={110} len={40} delay={0} />
    <Bulb x={300} len={26} delay={1.3} />
    <g>
      <rect x="16" y="52" width="118" height="200" fill="#6b4326" {...LINE} />
      {[0, 1, 2, 3].map((r) => (
        <g key={r}>
          <rect x="24" y={62 + r * 46} width="102" height="40" fill="#3a2414" />
          {Array.from({ length: 9 }, (_, i) => {
            const hh = 26 + ((r * 5 + i * 7) % 12)
            const red = r === 0 && i === 3
            const base = 102 + r * 46
            return (
              <rect
                key={i}
                x={27 + i * 11}
                y={base - hh}
                width="9"
                height={hh}
                fill={red ? "#c0392b" : BOOKS[(r + i) % 6]}
                stroke={INK}
                strokeWidth="1.2"
                transform={red ? `rotate(-10 ${31 + i * 11} ${base})` : undefined}
              />
            )
          })}
          <rect x="20" y={102 + r * 46} width="110" height="6" fill="#8a5a33" {...LINE} />
        </g>
      ))}
    </g>
    <g>
      <circle cx="264" cy="64" r="26" fill="#f3e6c8" {...LINE} />
      <circle cx="264" cy="64" r="20" fill="none" stroke="#b08a50" strokeWidth="1.5" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x="263" y="42" width="2" height="5" fill={INK} transform={`rotate(${i * 30} 264 64)`} />
      ))}
      <path d="M264 64 L264 50 M264 64 L274 68" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="256" y="90" width="16" height="36" fill="#6b4326" {...LINE} />
      <g className="es-pendulum">
        <path d="M264 92 V118" stroke="#c8a15a" strokeWidth="2" />
        <circle cx="264" cy="120" r="5" fill="#e0b54a" {...LINE} />
      </g>
    </g>
    <rect x="330" y="70" width="44" height="54" fill="#efe3c4" {...LINE} />
    <rect x="336" y="76" width="32" height="42" fill="#fbf4e2" stroke="#b08a50" />
    <path d="M342 88 h20 M342 96 h14 M342 104 h18" stroke="#8a6a3a" strokeWidth="2" />
    <CatNpc x={326} y={160} s={0.95} fur="#d8c3a5" cloth="#5b6b7a" glasses vest />
    <g>
      <rect x="222" y="200" width="160" height="12" fill="#8a5a33" {...LINE} />
      <rect x="232" y="212" width="12" height="40" fill="#6b4326" {...LINE} />
      <rect x="360" y="212" width="12" height="40" fill="#6b4326" {...LINE} />
      <path d="M246 196 L286 190 L290 204 L250 209Z" fill="#f2e6c9" {...LINE} />
      <path d="M254 198 h24 M256 202 h18" stroke="#9c7b4a" strokeWidth="1.5" />
      <rect x="300" y="186" width="8" height="14" fill="#6b4326" />
      <path d="M292 186 h24 l-6 -16 h-12z" fill="#2f6b4f" {...LINE} />
    </g>
    <g>
      <rect x="320" y="226" width="46" height="28" fill="#a8763f" {...LINE} />
      <path d="M320 236 h46 M343 226 v28" stroke={INK} strokeWidth="1.5" />
      <rect x="330" y="230" width="9" height="5" fill="#e0b54a" />
      <rect x="348" y="244" width="9" height="5" fill="#c0392b" />
    </g>
  </>
)

const TUBES = ["#58cc02", "#1cb0f6", "#ff4b4b", "#ffc800"]

const Lab = () => (
  <>
    <Wall id="lab" paper="#4d6670" motif="#5d7882" skirting="#3f5560" />
    <Bulb x={120} len={34} delay={0.4} />
    <Bulb x={300} len={44} delay={1.1} />
    <g>
      <rect x="34" y="52" width="40" height="54" rx="3" fill="#c9a66b" {...LINE} />
      <rect x="40" y="62" width="28" height="40" fill="#fbf7ea" {...LINE} />
      <rect x="46" y="48" width="16" height="9" rx="2" fill="#9aa3a8" {...LINE} />
      <path d="M45 72 h18 M45 80 h14 M45 88 h18 M45 96 h10" stroke="#5d7882" strokeWidth="2" />
    </g>
    <g>
      <rect x="110" y="44" width="52" height="62" fill="#c8a15a" {...LINE} />
      <rect x="116" y="50" width="40" height="50" fill="#e9dfc8" />
      <CatNpc x={136} y={86} s={0.55} fur="#f2f2f2" cloth="#ffffff" glasses />
      <rect x="122" y="92" width="28" height="7" fill="#c8a15a" stroke={INK} strokeWidth="1" />
    </g>
    <g>
      <rect x="14" y="200" width="160" height="12" fill="#e9ecef" {...LINE} />
      <rect x="22" y="212" width="146" height="40" fill="#9aa8b0" {...LINE} />
      <path d="M95 212 v40" stroke={INK} strokeWidth="1.5" />
      <circle cx="88" cy="232" r="2.5" fill={INK} />
      <circle cx="102" cy="232" r="2.5" fill={INK} />
      <rect x="38" y="190" width="58" height="10" fill="#8a5a33" {...LINE} />
      {TUBES.map((c, i) => (
        <g key={c}>
          <rect x={44 + i * 13} y="166" width="8" height="28" rx="4" fill="#fbfbfb" fillOpacity=".7" {...LINE} />
          <rect x={45 + i * 13} y={178 + (i % 2) * 4} width="6" height={14 - (i % 2) * 4} rx="3" fill={c} />
        </g>
      ))}
      <path d="M120 200 L128 166 L142 166 L150 200Z" fill="#dff7e8" fillOpacity=".75" {...LINE} />
      <path d="M124 186 L146 186 L150 200 L120 200Z" fill="#58cc02" opacity=".7" />
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          className="es-bubble"
          style={{ "--d": `${i * 0.7}s` }}
          cx={132 + i * 4}
          cy="184"
          r="2.4"
          fill="#dff7e8"
          stroke={INK}
          strokeWidth=".8"
        />
      ))}
    </g>
    <g>
      <rect x="280" y="132" width="80" height="8" fill="#8a5a33" {...LINE} />
      <rect x="294" y="98" width="50" height="34" rx="6" fill="#b5774b" {...LINE} />
      <circle cx="308" cy="115" r="9" fill="#e9dfc8" {...LINE} />
      <path d="M302 115 h12 M302 111 h12 M302 119 h12" stroke="#8a6a3a" />
      <rect x="322" y="106" width="16" height="6" rx="2" fill="#e0b54a" {...LINE} />
      <circle cx="326" cy="124" r="3" fill={INK} />
      <circle cx="336" cy="124" r="3" fill={INK} />
      <path d="M334 98 L346 80" stroke={INK} strokeWidth="2" />
      <path className="es-wave" d="M350 92 q6 6 0 12 M356 88 q9 10 0 20" stroke="#f3e6c8" strokeWidth="2" fill="none" />
    </g>
    <g>
      <rect x="304" y="214" width="48" height="40" rx="3" fill="#59646b" {...LINE} />
      <rect x="310" y="220" width="36" height="28" rx="2" fill="#6d7880" {...LINE} />
      <circle cx="328" cy="234" r="8" fill="#b8c0c6" {...LINE} />
      <path d="M328 228 v6" stroke={INK} strokeWidth="2" />
    </g>
  </>
)

const CAP = (
  <>
    <path d="M-20 -18 L20 -18 L16 -30 L-16 -30Z" fill="#26324a" {...LINE} />
    <rect x="-22" y="-20" width="44" height="5" fill="#1a2336" />
  </>
)

const Train = () => (
  <>
    <defs>
      <pattern id="es-trw" width="30" height="30" patternUnits="userSpaceOnUse">
        <rect width="30" height="30" fill="#6b3a3f" />
        <path d="M15 3 q6 6 0 12 q-6 -6 0 -12Z M15 15 q6 6 0 12 q-6 -6 0 -12Z" fill="#7d4a4f" />
      </pattern>
      <pattern id="es-fltrain" width="40" height="20" patternUnits="userSpaceOnUse">
        <rect width="40" height="20" fill="#5a4636" />
        <path d="M0 10 H40" stroke="#4a3828" strokeWidth="2" />
      </pattern>
    </defs>
    <rect width="400" height="250" fill="url(#es-trw)" />
    <rect y="0" width="400" height="16" fill="#4a2a2e" {...LINE} />
    <Bulb x={200} len={14} delay={0.8} />
    <rect x="28" y="66" width="236" height="104" rx="12" fill="url(#es-night)" {...LINE} />
    <g>
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          className="es-light"
          style={{ "--d": `${i * 1.1}s` }}
          cx={40 + i * 60}
          cy="150"
          r="3"
          fill="#ffe066"
        />
      ))}
      <path d="M28 150 Q90 128 150 146 T264 138 V170 H28Z" fill="#dfe9f5" opacity=".9" />
    </g>
    {Array.from({ length: 14 }, (_, i) => (
      <circle
        key={i}
        className="es-snow"
        style={{ "--d": `${(i * 0.37).toFixed(2)}s`, "--x": `${(i * 17) % 230}px` }}
        cx="34"
        cy="70"
        r={1.2 + (i % 3) * 0.5}
        fill="#fff"
      />
    ))}
    <rect x="28" y="66" width="236" height="104" rx="12" fill="none" stroke="#5a3a22" strokeWidth="5" />
    <path d="M146 66 V170" stroke="#5a3a22" strokeWidth="5" />
    <rect x="20" y="48" width="252" height="6" fill="#c8a15a" {...LINE} />
    <path d="M30 54 V46 M262 54 V46" stroke={INK} strokeWidth="2" />
    <g>
      <rect x="76" y="26" width="60" height="26" rx="5" fill="#a0522d" {...LINE} />
      <path d="M96 26 v-6 h20 v6" fill="none" {...LINE} />
      <path d="M76 39 h60" stroke="#7a3a1d" strokeWidth="2" />
      <rect x="100" y="34" width="12" height="9" fill="#e0b54a" {...LINE} />
    </g>
    <g>
      <rect x="354" y="14" width="28" height="22" rx="4" fill="#9aa3a8" {...LINE} />
      <circle cx="368" cy="25" r="7" fill="#59646b" {...LINE} />
      {[0, 1].map((i) => (
        <path
          key={i}
          className="es-wave"
          style={{ animationDelay: `-${i * 0.5}s` }}
          d={`M${352 - i * 6} 22 q-5 5 0 10`}
          stroke="#f3e6c8"
          strokeWidth="2"
          fill="none"
        />
      ))}
    </g>
    <g>
      <rect x="18" y="178" width="140" height="30" rx="8" fill="#8b2e3b" {...LINE} />
      <rect x="18" y="206" width="140" height="22" rx="6" fill="#a63a49" {...LINE} />
      <rect x="26" y="228" width="10" height="24" fill="#3b2a20" />
      <rect x="140" y="228" width="10" height="24" fill="#3b2a20" />
      <g transform="rotate(-8 99 207)">
        <rect x="84" y="200" width="30" height="14" rx="2" fill="#f3e6c8" {...LINE} />
        <path d="M90 206 h18" stroke="#c0392b" strokeWidth="2" />
      </g>
    </g>
    <CatNpc x={70} y={170} s={0.7} fur="#3b3b46" cloth="#26324a" bow hat={CAP} />
    <g>
      <rect x="190" y="192" width="72" height="8" fill="#8a5a33" {...LINE} />
      <rect x="222" y="200" width="8" height="52" fill="#6b4326" {...LINE} />
      <path d="M206 178 L246 178 L246 194 L206 194Z" fill="#fbf4e2" {...LINE} />
      <path d="M206 178 L226 188 L246 178" fill="none" {...LINE} />
      <circle cx="226" cy="188" r="3.5" fill="#c0392b" />
    </g>
    <rect y="252" width="400" height="68" fill="url(#es-fltrain)" />
    <path d="M0 252 H400" {...LINE} />
  </>
)

/** Tranh của từng phòng, vị trí cửa và vùng bấm của 4 đồ vật (toạ độ trong khung 400×320). */
const SCENES = {
  lib: {
    art: Library,
    door: [148, 122, 54, 130],
    hot: [
      [52, 86, 26, 46],
      [236, 36, 56, 92],
      [244, 186, 46, 26],
      [318, 222, 52, 34],
    ],
  },
  lab: {
    art: Lab,
    door: [186, 118, 56, 134],
    hot: [
      [34, 164, 66, 40],
      [290, 94, 56, 40],
      [30, 50, 46, 58],
      [300, 210, 56, 44],
    ],
  },
  train: {
    art: Train,
    door: [318, 98, 54, 154],
    hot: [
      [80, 196, 40, 22],
      [340, 8, 46, 36],
      [70, 24, 72, 34],
      [200, 178, 52, 28],
    ],
  },
}

const place = ([x, y, w, h]) => ({ left: `${x / 4}%`, top: `${y / 3.2}%`, width: `${w / 4}%`, height: `${h / 3.2}%` })

const EscapeScene = ({ game, onObject, onDoor }) => {
  const scene = SCENES[game.room.id]
  const Art = scene.art
  const lit = ESCAPE_GAME.colors.map((_, c) => game.locks.find((l) => l.col === c).open)
  const ready = game.locks.every((l) => l.open)
  return (
    <div className="es-scene">
      <svg viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <SharedDefs />
        <Art />
        <Door box={scene.door} lit={lit} />
        {game.room.id === "train" && (
          <rect x="330" y="140" width="30" height="34" rx="4" fill="url(#es-night)" {...LINE} />
        )}
      </svg>
      {game.locks.map((l, i) => {
        const c = ESCAPE_GAME.colors[l.col]
        return (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className={`es-hot${l.open ? " is-open" : ""}`}
            style={place(scene.hot[i])}
            onClick={() => onObject(i)}
          >
            {l.open ? <em style={{ background: c.bg, color: c.ink }}>{l.d}</em> : <i />}
          </button>
        )
      })}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={`es-hot${ready ? " is-ready" : ""}`}
        style={place(scene.door)}
        onClick={onDoor}
      />
      <div className="es-vignette" />
    </div>
  )
}

export default EscapeScene
