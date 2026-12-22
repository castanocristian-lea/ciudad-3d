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
