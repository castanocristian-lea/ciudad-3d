// Sonidos de la ciudad (WebAudio): contexto compartido, se habilita con el primer toque o tecla
let ctx = null
export function audio() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    return null
  }
  return ctx
}
if (typeof window !== 'undefined') {
  const wake = () => audio()
  window.addEventListener('pointerdown', wake, { once: true })
  window.addEventListener('keydown', wake, { once: true })
}

// Sirena europea de dos tonos; set(volumen) cada cuadro (0 = callada)
export function makeSiren(lo = 440, hi = 587, period = 1.2) {
  let nodes = null
  return {
    set(vol) {
      const a = ctx
      if (!a || a.state !== 'running') return
      if (!nodes && vol <= 0.001) return
      if (!nodes) {
        const gain = a.createGain()
        gain.gain.value = 0
        const filt = a.createBiquadFilter()
        filt.type = 'lowpass'
        filt.frequency.value = 2400
        const osc = a.createOscillator()
        osc.type = 'square'
        const osc2 = a.createOscillator()
        osc2.type = 'triangle'
        osc.connect(filt)
        osc2.connect(filt)
        filt.connect(gain).connect(a.destination)
        osc.start()
        osc2.start()
        nodes = { gain, osc, osc2 }
      }
      const f = (a.currentTime % period) < period / 2 ? lo : hi
      nodes.osc.frequency.setTargetAtTime(f, a.currentTime, 0.01)
      nodes.osc2.frequency.setTargetAtTime(f * 2, a.currentTime, 0.01)
      nodes.gain.gain.setTargetAtTime(vol * 0.5, a.currentTime, 0.05)
      if (vol <= 0.001) {
        const n = nodes
        nodes = null
        setTimeout(() => {
          n.osc.stop()
          n.osc2.stop()
        }, 300)
      }
    },
  }
}

// Motor: tono según las vueltas (rpm) y más brillo cuando se acelera; set cada cuadro, stop al bajarse
export function makeEngine(big = false) {
  let n = null
  return {
    set(rpm, load, vol = 1) {
      const a = ctx
      if (!a || a.state !== 'running') return
      if (!n) {
        const gain = a.createGain()
        gain.gain.value = 0
        const filt = a.createBiquadFilter()
        filt.type = 'lowpass'
        filt.Q.value = 2
        const o1 = a.createOscillator()
        o1.type = 'sawtooth'
        const o2 = a.createOscillator()
        o2.type = 'square'
        // Vibración irregular del motor
        const lfo = a.createOscillator()
        lfo.frequency.value = 9
        const lfoG = a.createGain()
        lfoG.gain.value = 3
        lfo.connect(lfoG).connect(o1.frequency)
        o1.connect(filt)
        o2.connect(filt)
        filt.connect(gain).connect(a.destination)
        o1.start()
        o2.start()
        lfo.start()
        n = { gain, filt, o1, o2, lfo }
      }
      const t = a.currentTime
      // 4 cilindros: explosiones = rpm/60 * 2 por segundo (camión: más grave)
      const f = (rpm / 60) * (big ? 1.5 : 2)
      n.o1.frequency.setTargetAtTime(f, t, 0.05)
      n.o2.frequency.setTargetAtTime(f / 2, t, 0.05)
      n.filt.frequency.setTargetAtTime(180 + f * (2 + load * 4), t, 0.08)
      n.gain.gain.setTargetAtTime((0.05 + load * 0.07) * vol, t, 0.08)
    },
    stop() {
      if (!n) return
      const m = n
      n = null
      m.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
      setTimeout(() => [m.o1, m.o2, m.lfo].forEach((o) => o.stop()), 300)
    },
  }
}
