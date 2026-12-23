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

// Campana del tranvía: "ding-ding" metálico (parciales inarmónicos que se apagan solos)
export function tramBell(times = 2) {
  const a = audio()
  if (!a) return
  const out = a.createGain()
  out.gain.value = 0.5
  out.connect(a.destination)
  const base = 1180
  const partials = [
    [1, 0.5, 1.4],
    [2.32, 0.28, 0.9],
    [3.95, 0.16, 0.55],
    [5.4, 0.08, 0.35],
  ]
  for (let k = 0; k < times; k++) {
    const t0 = a.currentTime + k * 0.24
    // Golpe del badajo
    const click = a.createOscillator()
    const cg = a.createGain()
    click.type = 'square'
    click.frequency.value = 3200
    cg.gain.setValueAtTime(0.12, t0)
    cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.02)
    click.connect(cg).connect(out)
    click.start(t0)
    click.stop(t0 + 0.03)
    for (const [m, v, dec] of partials) {
      const o = a.createOscillator()
      const g = a.createGain()
      o.type = 'sine'
      o.frequency.value = base * m
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec)
      o.connect(g).connect(out)
      o.start(t0)
      o.stop(t0 + dec + 0.05)
    }
  }
}
