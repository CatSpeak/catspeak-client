/**
 * Gradient cho skin "classic" của mèo (prototype: khối <defs> trong 011-khung-trang-giua.html).
 * Render một lần trong CatGameLayout. Id có tiền tố `csg-` để không đụng id khác của client.
 */
const CatDefs = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="csg-gR" cx="35%" cy="30%" r="80%">
        <stop offset="0" stopColor="#ff5a66" />
        <stop offset=".55" stopColor="#e3222f" />
        <stop offset="1" stopColor="#a50f1a" />
      </radialGradient>
      <radialGradient id="csg-gF" cx="40%" cy="35%" r="75%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset=".7" stopColor="#fff6f4" />
        <stop offset="1" stopColor="#f3dcd8" />
      </radialGradient>
      <radialGradient id="csg-gW" cx="35%" cy="30%" r="90%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#f0d9d6" />
      </radialGradient>
      <radialGradient id="csg-gG" cx="35%" cy="30%" r="80%">
        <stop offset="0" stopColor="#ffe38a" />
        <stop offset="1" stopColor="#d9900f" />
      </radialGradient>
    </defs>
  </svg>
)

export default CatDefs
