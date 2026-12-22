// Música de discoteca hecha con WebAudio (sin archivos): latina (dembow), techno y rock.
// De lejos se oye apagada (filtro grave, como a través de la pared); en la puerta, clara y fuerte.
import { audio } from './sound'

const STYLES = {
  techno: { bpm: 128 },
  latino: { bpm: 96 },
  rock: { bpm: 124 },
}
const note = (n) => 440 * Math.pow(2, (n - 69) / 12)

export function makeClub() {
  let a = null
  let out = null
  let filt = null
  let noise = null
  let timer = null
  let style = null
  let step = 0
  let next = 0
  let dist = null

  const init = () => {
    a = audio()
    if (!a || a.state !== 'running') return false
    if (out) return true
    out = a.createGain()
    out.gain.value = 0
    filt = a.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.value = 400
    filt.connect(out).connect(a.destination)
    const b = a.createBuffer(1, a.sampleRate, a.sampleRate)
    const ch = b.getChannelData(0)
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
    noise = b
    dist = a.createWaveShaper()
    const c = new Float32Array(1024)
    for (let i = 0; i < 1024; i++) {
      const x = (i / 512) - 1
      c[i] = Math.tanh(x * 6)
    }
    dist.curve = c
    dist.connect(filt)
    return true
  }
  const env = (g, t, v, dec) => {
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec)
  }
  const kick = (t, v = 1) => {
    const o = a.createOscillator()
    const g = a.createGain()
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12)
    env(g, t, v, 0.35)
    o.connect(g).connect(filt)
    o.start(t)
    o.stop(t + 0.4)
  }
  const hit = (t, hp, v, dec) => {
    const s = a.createBufferSource()
    s.buffer = noise
    const f = a.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = hp
    const g = a.createGain()
    env(g, t, v, dec)
    s.connect(f).connect(g).connect(filt)
    s.start(t, Math.random() * 0.5)
    s.stop(t + dec + 0.05)
  }
  const tone = (t, freq, dur, type, v, dest = filt, cut = 1200) => {
    const o = a.createOscillator()
    o.type = type
    o.frequency.value = freq
    const f = a.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = cut
    const g = a.createGain()
    g.gain.setValueAtTime(v, t)
    g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.2)
    o.connect(f).connect(g).connect(dest)
    o.start(t)
    o.stop(t + dur + 0.2)
  }

  // Un paso de semicorchea de cada estilo
  const play = (s, t, i, sp) => {
    const bar = Math.floor(i / 16) % 4
    const k = i % 16
    if (s === 'techno') {
      if (k % 4 === 0) kick(t, 1)
      if (k % 4 === 2) hit(t, 7000, 0.25, 0.12)
      if (k === 4 || k === 12) hit(t, 1500, 0.35, 0.18)
      if (k % 2 === 1) hit(t, 9000, 0.08, 0.03)
      const bass = [45, 45, 48, 43][bar]
      if (k % 4 === 2 || k % 4 === 3) tone(t, note(bass), sp * 0.9, 'sawtooth', 0.28, filt, 500)
      if (k === 0 && bar % 2 === 0) [57, 60, 64].forEach((n) => tone(t, note(n + (bar === 2 ? 3 : 0)), sp * 3, 'square', 0.05, filt, 2500))
    } else if (s === 'latino') {
      // Dembow
      if (k % 4 === 0) kick(t, 0.9)
      if ([3, 6, 11, 14].includes(k)) {
        hit(t, 1800, 0.4, 0.12)
        tone(t, 200, 0.08, 'triangle', 0.12)
      }
      if (k % 2 === 0) hit(t, 8000, 0.06, 0.03)
      const roots = [45, 41, 48, 43]
      if (k === 0 || k === 3 || k === 8 || k === 11) tone(t, note(roots[bar]), sp * 2.5, 'sine', 0.45, filt, 400)
      // Melodía tipo marimba/synth
      const mel = [69, 72, 74, 76, 74, 72, 69, 67]
      if ([0, 3, 6, 8, 10, 13].includes(k)) tone(t, note(mel[(k + bar * 3) % mel.length] + (bar === 1 ? -4 : bar === 3 ? -2 : 0)), sp * 1.5, 'triangle', 0.09, filt, 3000)
    } else {
      // Rock: batería y acordes de quinta distorsionados
      if (k === 0 || k === 8 || k === 10) kick(t, 1)
      if (k === 4 || k === 12) hit(t, 1200, 0.55, 0.2)
      if (k % 2 === 0) hit(t, 6000, 0.12, 0.06)
      if (k === 0 && bar === 0) hit(t, 4000, 0.3, 0.9)
      const roots = [40, 43, 45, 38][bar]
      if (k % 2 === 0) for (const n of [roots, roots + 7, roots + 12]) tone(t, note(n), sp * 1.8, 'sawtooth', 0.07, dist, 3000)
    }
  }

  const loop = () => {
    const S = STYLES[style]
    if (!S) return
    const sp = 60 / S.bpm / 4
    while (next < a.currentTime + 0.15) {
      play(style, next, step++, sp)
      next += sp
    }
  }

  return {
    // vol 0..1, open 0..1 (0 = apagada atrás de la pared, 1 = adentro)
    update(kind, vol, open) {
      if (vol <= 0.001) {
        if (out) out.gain.setTargetAtTime(0, a.currentTime, 0.2)
        if (timer && out && out.gain.value < 0.003) {
          clearInterval(timer)
          timer = null
          style = null
        }
        return
      }
      if (!init()) return
      if (style !== kind) {
        style = kind
        step = 0
        next = a.currentTime + 0.05
      }
      if (!timer) timer = setInterval(loop, 25)
      out.gain.setTargetAtTime(vol * 0.6, a.currentTime, 0.15)
      filt.frequency.setTargetAtTime(250 + open * open * 9000, a.currentTime, 0.15)
    },
    stop() {
      if (timer) clearInterval(timer)
      timer = null
      if (out) out.gain.setTargetAtTime(0, a.currentTime, 0.05)
    },
  }
}
