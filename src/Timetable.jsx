import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { fleetNeeded, hhmm, lineTimetable } from './city/timetable'
import { lineColor } from './city/transit'

const TYPE_LABEL = { tranvia: 'Tranvía', rapido: 'Tren rápido', regional: 'Tren regional', local: 'Tren local' }
const COLS = 8

// Grilla de horarios de una línea (se arma sola: ver city/timetable.js). Ida / vuelta, desde la hora elegida.
export default function Timetable({ doc, id, onClose }) {
  const tt = useMemo(() => lineTimetable(doc, id), [doc, id])
  const now = new Date()
  const [dir, setDir] = useState(0)
  const [from, setFrom] = useState(now.getHours() * 60 + now.getMinutes())
  if (!tt) return null
  const D = tt.dirs[dir]
  let deps = D.deps.filter((m) => m >= from).slice(0, COLS)
  if (!deps.length) deps = D.deps.slice(0, COLS)
  const color = tt.color || lineColor(tt.num)
  const freq = tt.headways.map(([a, b, m]) => `${hhmm(a * 60)}–${hhmm(b * 60)} c/${m} min`).join(' · ')
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-[min(56rem,100%)] overflow-auto rounded-xl bg-neutral-900/95 p-4 text-[13px] text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-3">
          <span className="rounded-md px-2 py-1 text-[15px] font-bold" style={{ background: color }}>
            Línea {tt.num}
          </span>
          <div className="min-w-0">
            <div className="truncate font-semibold">{tt.name || `${tt.dirs[0].from} – ${tt.dirs[0].to}`}</div>
            <div className="text-white/55">
              {TYPE_LABEL[tt.type]} · {(tt.total / 1000).toFixed(1).replace('.', ',')} km · {Math.round(D.runMin)} min de punta a punta · {fleetNeeded(tt)} {tt.kind === 'tren' ? 'trenes' : 'tranvías'} en hora pico
            </div>
          </div>
          <button onClick={onClose} className="ml-auto rounded-md bg-white/10 px-2 py-1 hover:bg-white/20">
            ✕
          </button>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {tt.dirs.map((d, i) => (
            <button key={i} onClick={() => setDir(i)} className={`rounded-md px-2 py-1 ${dir === i ? 'bg-sky-500' : 'bg-white/10 hover:bg-white/20'}`}>
              {i ? '⬅ Vuelta' : '➡ Ida'}: hacia {d.to}
            </button>
          ))}
          <span className="ml-auto text-white/60">Desde las</span>
          <select value={Math.floor(from / 60)} onChange={(e) => setFrom(+e.target.value * 60)} className="rounded-md bg-white/10 px-2 py-1">
            {Array.from({ length: 20 }, (_, i) => i + 5).map((h) => (
              <option key={h} value={h} className="bg-neutral-800">
                {String(h % 24).padStart(2, '0')}:00
              </option>
            ))}
          </select>
        </div>
        <table className="w-full border-collapse text-right tabular-nums">
          <thead>
            <tr className="text-white/55">
              <th className="py-1 pr-3 text-left font-normal">Estación</th>
              <th className="px-2 font-normal">min</th>
              {deps.map((m, i) => (
                <th key={i} className="px-2 font-normal">
                  {i + 1}.º
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {D.stops.map((s, r) => (
              <tr key={r} className={r % 2 ? 'bg-white/[0.03]' : ''}>
                <td className="max-w-[16rem] truncate py-1 pr-3 text-left">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: color }} />
                  {s.name}
                </td>
                <td className="px-2 text-white/50">{Math.round(s.t)}</td>
                {deps.map((m, i) => (
                  <td key={i} className={`px-2 ${r === 0 ? 'font-semibold' : ''}`}>
                    {hhmm(m + s.t)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 text-[11px] leading-relaxed text-white/50">
          Frecuencia: {freq}. Primer servicio {hhmm(D.deps[0])}, último {hhmm(D.deps[D.deps.length - 1])}. Se arma solo con el largo de la línea, la velocidad del
          servicio, el tiempo parado en cada estación y la hora del día.
        </div>
      </div>
    </div>,
    document.body,
  )
}
