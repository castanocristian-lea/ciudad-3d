// Reloj de la ciudad: arranca en la hora del momento del día elegido (día 12:00, atardecer 19:00, noche 22:30) y
// corre en tiempo real. Lo usan los horarios (frecuencia en las cabeceras) y los carteles de próximas salidas.
const BASE = { dia: 12 * 60, atardecer: 19 * 60, noche: 22 * 60 + 30 }
export const cityClock = { base: BASE.dia, t0: typeof performance !== 'undefined' ? performance.now() : 0 }
export function setClockPreset(time) {
  cityClock.base = BASE[time] ?? BASE.dia
  cityClock.t0 = performance.now()
}
// Minutos del día (con decimales)
export const clockMin = () => (cityClock.base + (performance.now() - cityClock.t0) / 60000) % (24 * 60)
// Segundos corridos (para comparar salidas)
export const clockSec = () => performance.now() / 1000
