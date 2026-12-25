import { memo } from "react"

/**
 * Mèo Miu vẽ bằng SVG, port từ `cat()` trong prototype (036-ve-meo.js).
 * Giữ nguyên toạ độ và class. Màu nằm trong styles/game.css (`.cs-game .cat ...`).
 * Gradient dùng chung khai báo một lần bằng <CatDefs /> trong CatGameLayout.
 */
const SHOULDERS = [
  [66, 150],
  [134, 150],
]
const POSES = {
  down: [22, -22],
  wave: [150, -22],
  hold: [-38, 38],
  cheer: [152, -152],
  point: [22, -105],
  mic: [22, -140],
}

const handEnd = (i, angle) => [
  SHOULDERS[i][0] - 48 * Math.sin((angle * Math.PI) / 180),
  SHOULDERS[i][1] + 48 * Math.cos((angle * Math.PI) / 180),
]

const Arm = ({ i, angle }) => (
  <g transform={`translate(${SHOULDERS[i][0]} ${SHOULDERS[i][1]}) rotate(${angle})`}>
    <rect className="w" x="-10" y="-6" width="20" height="52" rx="10" />
    <rect className="r" x="-10" y="26" width="20" height="5" />
    <rect className="r" x="-10" y="34" width="20" height="3" />
    <circle className="w" cx="0" cy="48" r="12" />
    <ellipse className="p" cx="0" cy="51" rx="5" ry="4" />
    <circle className="p" cx="-6" cy="43" r="2.3" />
    <circle className="p" cx="0" cy="41" r="2.3" />
    <circle className="p" cx="6" cy="43" r="2.3" />
  </g>
)

const Star = ({ x, y, s }) => (
  <path
    className="g"
    d={`M${x} ${y - s}Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y}Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s}Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y}Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z`}
  />
)

const SmallHeart = ({ x, y, s }) => (
  <path className="ht" transform={`translate(${x} ${y}) scale(${s})`} d="M0 6C-8-2-14 2-10 8L0 16L10 8C14 2 8-2 0 6Z" />
)

const OpenEye = ({ x }) => (
  <>
    <ellipse className="k" cx={x} cy="96" rx="13" ry="15" />
    <circle className="hl" cx={x + 4} cy="90" r="5" />
    <circle className="hl" cx={x - 4} cy="102" r="2.2" />
  </>
)
const HappyEye = ({ x }) => <path className="ks" d={`M${x - 12} 99Q${x} 84 ${x + 12} 99`} />
const ShutEye = ({ x }) => <path className="ks" d={`M${x - 12} 94Q${x} 104 ${x + 12} 94`} />

const Eyes = ({ type }) => {
  if (type === "happy")
    return (
      <>
        <HappyEye x={76} />
        <HappyEye x={124} />
      </>
    )
  if (type === "sleep")
    return (
      <>
        <ShutEye x={76} />
        <ShutEye x={124} />
      </>
    )
  if (type === "wink")
    return (
      <>
        <OpenEye x={76} />
        <HappyEye x={124} />
      </>
    )
  return (
    <>
      <OpenEye x={76} />
      <OpenEye x={124} />
    </>
  )
}

const Mouth = ({ type }) => {
  if (type === "open")
    return (
      <>
        <path className="d" d="M87 114Q100 138 113 114Q100 119 87 114Z" />
        <path className="p" d="M93 125Q100 133 107 125Q100 121 93 125Z" />
      </>
    )
  if (type === "smile") return <path className="s" d="M89 113Q94.5 120 100 113Q105.5 120 111 113" />
  if (type === "o") return <ellipse className="d" cx="100" cy="121" rx="7" ry="9" />
  return null
}

/** Bong bóng lời nói: bề rộng ước theo độ dài câu như prototype, chữ do React escape. */
const SpeechBubble = ({ text }) => {
  const w = Math.min(240, Math.max(64, text.length * 8.6 + 26))
  const x = Math.max(-20, Math.min(226 - w, 150))
  return (
    <g>
      <rect className="bb" x={x} y="-18" width={w} height="36" rx="16" />
      <text className="bt" x={x + w / 2} y="6" textAnchor="middle">
        {text}
      </text>
    </g>
  )
}

const Cat = ({
  pose = "down",
  eyes = "open",
  mouth = "open",
  props = [],
  tilt = 0,
  skin = "classic",
  say = "",
  animated = true,
  className = "",
}) => {
  const has = new Set(props)
  const [a0, a1] = POSES[pose] || POSES.down
  const [hx, hy] = handEnd(1, a1)
  const leftArm = <Arm i={0} angle={a0} />

  return (
    <svg
      className={`cat ${skin} ${animated ? "is-animated" : ""} ${className}`}
      viewBox="-22 -24 248 262"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="gs" cx="100" cy="230" rx="66" ry="7" />
      {has.has("pillow") && <rect className="p" x="22" y="204" width="156" height="30" rx="15" />}
      {has.has("cape") && (
        <>
          <path className="d" d="M60 146Q36 206 26 228H174Q164 206 140 146Z" />
          <path className="gl" d="M28 226H172" />
        </>
      )}
      <g className="tail">
        <path className="r" d="M134 202C190 214 204 164 182 134C178 128 167 130 169 139C185 166 174 194 134 190Z" />
        <circle className="w" cx="176" cy="134" r="9" />
      </g>
      <rect className="w" x="70" y="194" width="26" height="36" rx="12" />
      <rect className="w" x="104" y="194" width="26" height="36" rx="12" />
      <path className="r" d="M64 146Q54 196 64 206H136Q146 196 136 146Z" />
      <path className="w" d="M59 190Q100 199 141 190L141.5 196Q100 205 58.5 196Z" />
      <g className="w">
        <ellipse cx="100" cy="182" rx="7.5" ry="6.5" />
        <circle cx="91" cy="172" r="3.2" />
        <circle cx="100" cy="168" r="3.2" />
        <circle cx="109" cy="172" r="3.2" />
      </g>
      <ellipse className="sh" cx="100" cy="152" rx="44" ry="8" />

      {has.has("book") && (
        <>
          <path className="bk" d="M72 170Q86 163 100 170V198Q86 191 72 198Z" />
          <path className="bk" d="M128 170Q114 163 100 170V198Q114 191 128 198Z" />
          <path className="s" d="M79 177H93M79 184H93M107 177H121M107 184H121" />
        </>
      )}
      {has.has("bowl") && (
        <>
          <path className="p" d="M80 182Q98 166 116 180L126 172V190L116 184Q98 198 80 182Z" />
          <circle className="k" cx="88" cy="180" r="2" />
          <path className="g" d="M68 186H132Q130 210 100 210Q70 210 68 186Z" />
        </>
      )}
      {has.has("trophy") && (
        <>
          <path className="g" d="M82 160H118V172Q118 192 100 194Q82 192 82 172Z" />
          <path className="gl" d="M82 166Q70 166 74 178M118 166Q130 166 126 178" />
          <rect className="g" x="94" y="193" width="12" height="9" />
          <rect className="g" x="84" y="201" width="32" height="7" rx="2" />
        </>
      )}
      {has.has("suitcase") && (
        <>
          <rect className="g" x="150" y="186" width="44" height="38" rx="6" />
          <path className="s" d="M164 186V178H180V186M150 200H194" />
        </>
      )}
      {has.has("scarf") && (
        <>
          <path className="g" d="M60 140Q100 164 140 140L142 154Q100 178 58 154Z" />
          <path className="g" d="M118 158L130 192H114L108 162Z" />
        </>
      )}

      <g transform={`rotate(${tilt} 100 140)`}>
        <path className="r" d="M40 76Q34 22 56 8Q72 12 96 40Z" />
        <path className="r" d="M160 76Q166 22 144 8Q128 12 104 40Z" />
        <path className="ie" d="M52 56Q50 30 60 22Q70 28 82 42Z" />
        <path className="ie" d="M148 56Q150 30 140 22Q130 28 118 42Z" />
        <ellipse className="f" cx="100" cy="96" rx="66" ry="56" />
        <path
          className="r"
          d="M34 98Q30 36 100 34Q170 36 166 98Q158 68 130 62Q112 58 100 68Q88 58 70 62Q42 68 34 98Z"
        />
        <path className="s" d="M91 40L93 52M100 38V54M109 40L107 52M67 76Q75 71 84 75M116 75Q125 71 133 76" />
        <g className="eyes">
          <Eyes type={eyes} />
        </g>
        <ellipse className="p ch" cx="56" cy="114" rx="11" ry="6.5" opacity=".75" />
        <ellipse className="p ch" cx="144" cy="114" rx="11" ry="6.5" opacity=".75" />
        <path className="d" d="M95 107Q100 103 105 107Q100 114 95 107Z" />
        <Mouth type={mouth} />
        <path className="s" d="M42 104L14 98M42 111L12 114M158 104L186 98M158 111L188 114" />
        {has.has("crown") ? (
          <>
            <path className="g" d="M70 42L76 12L89 30L100 4L111 30L124 12L130 42Z" />
            <circle className="r" cx="100" cy="30" r="4" />
            <circle className="r" cx="80" cy="34" r="3" />
            <circle className="r" cx="120" cy="34" r="3" />
          </>
        ) : (
          has.has("cap") && (
            <>
              <path className="k" d="M54 36L100 18L146 36L100 54Z" />
              <rect className="k" x="78" y="40" width="44" height="12" rx="3" />
              <path className="gl" d="M140 36V60" />
              <circle className="g" cx="140" cy="62" r="4" />
            </>
          )
        )}
        {has.has("glasses") && (
          <g className="ln">
            <circle cx="76" cy="96" r="19" />
            <circle cx="124" cy="96" r="19" />
            <path d="M95 95H105M57 92L42 88M143 92L158 88" />
          </g>
        )}
        {has.has("phones") && (
          <>
            <path className="ln" style={{ strokeWidth: 7 }} d="M34 96Q32 16 100 16Q168 16 166 96" />
            <rect className="k" x="22" y="80" width="18" height="34" rx="8" />
            <rect className="k" x="160" y="80" width="18" height="34" rx="8" />
          </>
        )}
      </g>

      {!has.has("scarf") && (
        <>
          <path className="gl" d="M72 150Q100 164 128 150" />
          <circle className="g" cx="100" cy="160" r="8" />
          <path className="s" d="M93 160H107" />
        </>
      )}
      {pose === "wave" ? <g className="waver">{leftArm}</g> : leftArm}
      <Arm i={1} angle={a1} />

      {has.has("mic") && (
        <>
          <rect className="k" x={hx - 4} y={hy - 8} width="8" height="22" rx="4" />
          <circle className="k" cx={hx} cy={hy - 16} r="10" />
          <circle className="hl" cx={hx - 3} cy={hy - 19} r="3" />
        </>
      )}
      {has.has("cup") && (
        <>
          <path className="w" d={`M${hx - 12} ${hy - 22}H${hx + 12}L${hx + 9} ${hy + 4}H${hx - 9}Z`} />
          <rect className="r" x={hx - 11} y={hy - 14} width="22" height="7" />
          <path className="s" d={`M${hx - 4} ${hy - 30}q4 -4 0 -8M${hx + 4} ${hy - 30}q4 -4 0 -8`} />
        </>
      )}
      {has.has("stars") && (
        <>
          <Star x={20} y={40} s={10} />
          <Star x={186} y={62} s={8} />
          <Star x={176} y={16} s={6} />
        </>
      )}
      {has.has("hearts") && (
        <>
          <SmallHeart x={170} y={40} s={1.1} />
          <SmallHeart x={26} y={60} s={0.8} />
          <SmallHeart x={182} y={84} s={0.6} />
        </>
      )}
      {has.has("zzz") && (
        <>
          <text className="z" x="150" y="40">
            z
          </text>
          <text className="z" x="166" y="22" style={{ fontSize: 26 }}>
            Z
          </text>
          <text className="z" x="184" y="2" style={{ fontSize: 32 }}>
            Z
          </text>
        </>
      )}
      {say ? <SpeechBubble text={say} /> : null}
    </svg>
  )
}

export default memo(Cat)
