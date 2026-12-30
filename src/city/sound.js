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

// Aviso de estación por altoparlante: "ding-dong" suave (dos notas)
export function stationChime() {
  const a = audio()
  if (!a) return
  const out = a.createGain()
  out.gain.value = 0.22
  out.connect(a.destination)
  ;[
    [784, 0],
    [622, 0.42],
  ].forEach(([f, t]) => {
    const t0 = a.currentTime + t
    for (const [m, v] of [
      [1, 1],
      [2, 0.25],
    ]) {
      const o = a.createOscillator()
      const g = a.createGain()
      o.type = 'sine'
      o.frequency.value = f * m
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(v, t0 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1)
      o.connect(g).connect(out)
      o.start(t0)
      o.stop(t0 + 1.2)
    }
  })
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

// Tranvía: zumbido del compresor siempre, silbido del motor eléctrico que sube con la velocidad,
// rodar de las ruedas (ruido grave) y el "taca-taca" de las juntas de los rieles cada 15 m. set(v m/s, acelerando) cada cuadro.
export function makeTramSound() {
  let n = null
  let nextClack = 0
  let side = 0
  const clack = (a, t, v) => {
    // Golpe seco grave en la junta (las dos ruedas del bogie, una atrás de la otra)
    for (const dt of [0, 2.2 / Math.max(v, 1)]) {
      const o = a.createOscillator()
      const g = a.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(150, t + dt)
      o.frequency.exponentialRampToValueAtTime(60, t + dt + 0.08)
      g.gain.setValueAtTime(0.0001, t + dt)
      g.gain.exponentialRampToValueAtTime(Math.min(0.35, 0.08 + v * 0.02), t + dt + 0.005)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.12)
      o.connect(g).connect(n.out)
      o.start(t + dt)
      o.stop(t + dt + 0.15)
    }
  }
  return {
    set(v, gas, vol = 1) {
      const a = ctx
      if (!a || a.state !== 'running') return
      if (!n) {
        const out = a.createGain()
        out.gain.value = 1
        out.connect(a.destination)
        // Compresor / ventilación: zumbido grave constante
        const hum = a.createOscillator()
        hum.type = 'sawtooth'
        hum.frequency.value = 98
        const humF = a.createBiquadFilter()
        humF.type = 'lowpass'
        humF.frequency.value = 260
        const humG = a.createGain()
        humG.gain.value = 0.025
        hum.connect(humF).connect(humG).connect(out)
        // Motor eléctrico: silbido que sube con la velocidad
        const whine = a.createOscillator()
        whine.type = 'sine'
        const whine2 = a.createOscillator()
        whine2.type = 'triangle'
        const wG = a.createGain()
        wG.gain.value = 0
        whine.connect(wG)
        whine2.connect(wG)
        wG.connect(out)
        // Rodar: ruido filtrado grave
        const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
        const d = buf.getChannelData(0)
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        const noise = a.createBufferSource()
        noise.buffer = buf
        noise.loop = true
        const nF = a.createBiquadFilter()
        nF.type = 'lowpass'
        nF.frequency.value = 400
        const nG = a.createGain()
        nG.gain.value = 0
        noise.connect(nF).connect(nG).connect(out)
        hum.start()
        whine.start()
        whine2.start()
        noise.start()
        n = { out, hum, whine, whine2, wG, noise, nF, nG }
      }
      const t = a.currentTime
      n.out.gain.setTargetAtTime(vol, t, 0.1)
      n.whine.frequency.setTargetAtTime(180 + v * 55, t, 0.1)
      n.whine2.frequency.setTargetAtTime(90 + v * 27, t, 0.1)
      n.wG.gain.setTargetAtTime(v > 0.2 ? (gas ? 0.05 : 0.02) * Math.min(1, v / 4) : 0, t, 0.15)
      n.nG.gain.setTargetAtTime(Math.min(0.12, v * 0.009), t, 0.15)
      n.nF.frequency.setTargetAtTime(250 + v * 25, t, 0.15)
      if (v > 1 && vol > 0) {
        if (!nextClack || nextClack < t - 1) nextClack = t + 15 / v
        if (t >= nextClack) {
          clack(a, t, v)
          side ^= 1
          // Juntas cada 15 m: pasa el bogie de adelante y, 9,4 m después, el del módulo siguiente
          nextClack = t + (side ? 9.4 : 5.6) / v
        }
      } else nextClack = 0
    },
    stop() {
      if (!n) return
      const m = n
      n = null
      m.out.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
      setTimeout(() => [m.hum, m.whine, m.whine2, m.noise].forEach((o) => o.stop()), 300)
    },
  }
}

// Bocina de tren: acorde de 3 notas graves (tipo Nathan) con ataque suave, ~1,4 s
export function trainHorn() {
  const a = audio()
  if (!a) return
  const t0 = a.currentTime
  const out = a.createGain()
  out.gain.setValueAtTime(0, t0)
  out.gain.linearRampToValueAtTime(0.22, t0 + 0.08)
  out.gain.setValueAtTime(0.22, t0 + 1.2)
  out.gain.linearRampToValueAtTime(0, t0 + 1.5)
  const lp = a.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1800
  lp.connect(out)
  out.connect(a.destination)
  for (const f of [277, 349, 415]) {
    const o = a.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = f
    o.connect(lp)
    o.start(t0)
    o.stop(t0 + 1.55)
  }
}

// Pitido de cierre de puertas (30/12): 3 tonos cortos agudos; vol = 0…1 según la distancia
export function doorBeep(vol = 1) {
  const a = audio()
  if (!a || vol <= 0.01) return
  const out = a.createGain()
  out.gain.value = 0.22 * vol
  out.connect(a.destination)
  for (let k = 0; k < 3; k++) {
    const t0 = a.currentTime + k * 0.32
    const o = a.createOscillator()
    const g = a.createGain()
    o.type = 'sine'
    o.frequency.value = k % 2 ? 1760 : 2093
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(1, t0 + 0.015)
    g.gain.setValueAtTime(1, t0 + 0.17)
    g.gain.linearRampToValueAtTime(0.0001, t0 + 0.2)
    o.connect(g).connect(out)
    o.start(t0)
    o.stop(t0 + 0.22)
  }
}
