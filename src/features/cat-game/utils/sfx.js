/**
 * Âm thanh hiệu ứng của game, phát bằng Web Audio theo đúng giai điệu của prototype (`SFX` trong index.html), cùng
 * bộ âm mobile dựng sẵn thành mp3 (catspeak-mobile/scripts/render-game-audio.js). Không cần file âm thanh.
 */
const tone = (freq, dur, { type = "sine", vol = 0.16, at = 0, to = null, attack = 0.012 } = {}) => ({
  freq,
  dur,
  type,
  vol,
  at,
  to,
  attack,
})
const arp = (notes, dur, gap, vol) => notes.map((f, i) => tone(f, dur, { type: "triangle", at: i * gap, vol }))

const SFX = Object.freeze({
  tap: [tone(500, 0.05, { type: "triangle", vol: 0.07 }), tone(760, 0.07, { type: "triangle", vol: 0.06, at: 0.04 })],
  correct: [
    tone(880, 0.1, { type: "triangle", vol: 0.14 }),
    tone(1318.5, 0.12, { type: "triangle", vol: 0.13, at: 0.07 }),
    tone(1760, 0.25, { vol: 0.09, at: 0.14 }),
    tone(2637, 0.18, { vol: 0.04, at: 0.2 }),
  ],
  wrong: [
    tone(196, 0.22, { vol: 0.28, to: 98 }),
    tone(147, 0.18, { type: "square", vol: 0.035, at: 0.02, to: 110 }),
    tone(110, 0.3, { type: "triangle", vol: 0.12, at: 0.12, to: 80 }),
  ],
  complete: arp([523, 659, 784, 1047], 0.28, 0.11, 0.13),
  stamp: [
    tone(392, 0.14, { type: "triangle" }),
    tone(587, 0.14, { type: "triangle", at: 0.1 }),
    tone(784, 0.32, { type: "triangle", at: 0.2 }),
  ],
  win: [...arp([523, 659, 784, 1047, 1319, 1568], 0.26, 0.08, 0.12), tone(2093, 0.7, { at: 0.5, vol: 0.08 })],
  fail: arp([392, 349, 311], 0.25, 0.14, 0.1),
})

let ctx = null

/** Phát một hiệu ứng (`kind`: tap, correct, wrong, complete, stamp, win, fail). Trình duyệt không có Web Audio thì bỏ qua. */
export const playSfx = (kind) => {
  const AudioContext = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null
  const tones = SFX[kind]
  if (!AudioContext || !tones) return
  ctx = ctx || new AudioContext()
  if (ctx.state === "suspended") ctx.resume()
  const now = ctx.currentTime
  for (const { freq, dur, type, vol, at, to, attack } of tones) {
    const start = now + at
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur)
    gain.gain.setValueAtTime(1e-4, start)
    gain.gain.exponentialRampToValueAtTime(vol, start + attack)
    gain.gain.exponentialRampToValueAtTime(1e-4, start + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + dur + 0.02)
  }
}
