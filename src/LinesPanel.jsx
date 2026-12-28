import { useMemo, useState } from 'react'
import { deleteLine, deriveEdges, saveLine } from './city/model'
import { draftKeys, lineDraft, useLineDraft } from './city/lineDraft'
import { LINE_COLORS, lineColor } from './city/transit'
import Timetable from './Timetable'

// Transporte › Líneas: ver, crear y cambiar los recorridos de tranvías, trenes y colectivos sin tocar código.
const KINDS = [
  { id: 'tren', label: '🚆 Trenes' },
  { id: 'tranvia', label: '🚋 Tranvías' },
  { id: 'colectivo', label: '🚌 Colectivos' },
]
const TYPES = [
  { id: 'rapido', label: '⚡ Rápido', hint: 'para en las estaciones centrales y en las que toques al armarla (con menos de 2 centrales para en todas), 130 km/h' },
  { id: 'regional', label: '🚆 Regional', hint: 'para en todas, 100 km/h' },
  { id: 'local', label: '🚉 Local', hint: 'para en todas, 80 km/h' },
]
const PALETTE = ['#d32f2f', '#1976d2', '#388e3c', '#f9a825', '#7b1fa2', '#00838f', '#ef6c00', '#5d4037', '#c2185b', '#455a64']

function lengthOf(doc, keys) {
  const E = deriveEdges(doc)
  let m = 0
  for (const k of keys) {
    const e = E.get(k)
    if (!e) continue
    const A = doc.nodes[e.a]
    const B = doc.nodes[e.b]
    m += Math.hypot(A.x - B.x, A.z - B.z)
  }
  return m
}
const km = (m) => (m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m) + ' m')

export default function LinesPanel({ doc, apply }) {
  const D = useLineDraft()
  const [form, setForm] = useState(null) // { id?, name, type, color }
  const [tt, setTt] = useState(null) // línea con la grilla de horarios abierta
  const lines = useMemo(
    () =>
      Object.entries(doc.lines || {})
        .filter(([, l]) => (l.kind || 'tranvia') === D.kind)
        .sort((a, b) => a[1].num - b[1].num),
    [doc.lines, D.kind],
  )
  const draft = useMemo(() => draftKeys(doc, D.kind, D.stops), [doc, D.kind, D.stops])
  const start = (id) => {
    const l = id ? doc.lines[id] : null
    setForm({ id, name: l?.name || '', type: l?.type || (D.kind === 'tren' ? 'local' : undefined), color: l?.color || '' })
    lineDraft.set({ stops: [], stations: [], editing: id || 'nueva', show: id || null })
  }
  const cancel = () => {
    setForm(null)
    lineDraft.set({ stops: [], stations: [], editing: null })
  }
  const save = () => {
    const keys = D.stops.length >= 2 ? draft.keys : form.id ? doc.lines[form.id].keys : []
    if (!keys.length) return
    let newId = null
    apply((d) => {
      const prev = (form.id && d.lines?.[form.id]?.stops) || []
      const stops = [...new Set([...prev, ...(D.stations || [])])]
      const r = saveLine(d, { id: form.id, kind: D.kind, keys, name: form.name.trim() || undefined, type: form.type, color: form.color || undefined, ...(stops.length ? { stops } : {}) })
      newId = r.id
      return r.doc
    })
    setForm(null)
    lineDraft.set({ stops: [], stations: [], editing: null, show: newId })
  }
  return (
    <div className="mt-2 w-[22rem] max-w-full space-y-2 text-[12px] text-white/85">
      {tt && doc.lines?.[tt] && <Timetable doc={doc} id={tt} onClose={() => setTt(null)} />}
      <div className="flex gap-1">
        {KINDS.map((k) => (
          <button
            key={k.id}
            onClick={() => {
              cancel()
              lineDraft.set({ kind: k.id, show: null })
            }}
            className={`rounded-md px-2 py-1 ${D.kind === k.id ? 'bg-sky-500 text-white' : 'bg-white/10 hover:bg-white/20'}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      {!form && (
        <>
          <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
            {!lines.length && <div className="text-white/45">Todavía no hay líneas de este tipo. Trazá vías y se arman solas, o creá una con el botón de abajo.</div>}
            {lines.map(([id, l]) => (
              <div
                key={id}
                onClick={() => lineDraft.set({ show: D.show === id ? null : id })}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 ${D.show === id ? 'bg-white/20' : 'bg-white/5 hover:bg-white/10'}`}
              >
                <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: l.color || lineColor(l.num) }} />
                <span className="font-semibold">Línea {l.num}</span>
                <span className="truncate text-white/60">
                  {l.name || ''}
                  {l.type && D.kind === 'tren' ? ` · ${TYPES.find((t) => t.id === l.type)?.label || l.type}` : ''} · {km(lengthOf(doc, l.keys))}
                </span>
                <span className="ml-auto flex gap-1">
                  {D.kind !== 'colectivo' && (
                    <button title="Horarios" onClick={(e) => (e.stopPropagation(), setTt(id))} className="rounded bg-white/10 px-1.5 hover:bg-white/25">
                      🕒
                    </button>
                  )}
                  <button title="Cambiar" onClick={(e) => (e.stopPropagation(), start(id))} className="rounded bg-white/10 px-1.5 hover:bg-white/25">
                    ✏️
                  </button>
                  <button
                    title="Borrar la línea (las vías quedan)"
                    onClick={(e) => {
                      e.stopPropagation()
                      apply((d) => deleteLine(d, id))
                      if (D.show === id) lineDraft.set({ show: null })
                    }}
                    className="rounded bg-white/10 px-1.5 hover:bg-rose-500/70"
                  >
                    🗑
                  </button>
                </span>
              </div>
            ))}
          </div>
          <button onClick={() => start(null)} className="w-full rounded-md bg-emerald-600 px-2 py-1.5 font-semibold text-white hover:bg-emerald-500">
            ＋ Nueva línea de {KINDS.find((k) => k.id === D.kind).label.split(' ')[1].toLowerCase()}
          </button>
          <div className="text-[11px] text-white/45">Clic en una línea = verla en el mapa. Las líneas que se arman solas al trazar vías también se pueden cambiar.</div>
        </>
      )}
      {form && (
        <div className="space-y-2 rounded-md bg-white/5 p-2">
          <div className="font-semibold">{form.id ? `Cambiar línea ${doc.lines[form.id]?.num}` : 'Nueva línea'}</div>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Nombre (ej. Expreso Aeropuerto)"
            className="w-full rounded bg-black/40 px-2 py-1 outline-none"
          />
          {D.kind === 'tren' && (
            <div className="flex flex-wrap gap-1">
              {TYPES.map((t) => (
                <button key={t.id} title={t.hint} onClick={() => setForm({ ...form, type: t.id })} className={`rounded-md px-2 py-1 ${form.type === t.id ? 'bg-sky-500 text-white' : 'bg-white/10 hover:bg-white/20'}`}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-white/55">Color</span>
            {[...PALETTE, ...(LINE_COLORS || []).slice(0, 0)].map((c) => (
              <button key={c} onClick={() => setForm({ ...form, color: c })} className={`h-5 w-5 rounded-full ring-2 ${form.color === c ? 'ring-white' : 'ring-transparent'}`} style={{ background: c }} />
            ))}
          </div>
          <div className="rounded bg-black/30 p-2 text-[11px]">
            <b>Recorrido:</b> hacé clic en el mapa, en orden, sobre la estación o punto de vía donde empieza, por dónde pasa y donde termina. Sigue solo las vías.
            <div className="mt-1 text-white/70">
              {D.stops.length} {D.stops.length === 1 ? 'punto' : 'puntos'}
              {D.stops.length >= 2 && ` · ${km(lengthOf(doc, draft.keys))}`}
              {draft.broken && <span className="text-rose-300"> · un tramo no tiene vía que lo una</span>}
              {form.id && D.stops.length < 2 && ' · sin puntos nuevos queda el recorrido de antes'}
            </div>
          </div>
          <div className="flex gap-1">
            <button disabled={!D.stops.length} onClick={() => lineDraft.set({ stops: D.stops.slice(0, -1) })} className="rounded-md bg-white/10 px-2 py-1 hover:bg-white/20 disabled:opacity-40">
              ↶ Punto
            </button>
            <button
              disabled={(D.stops.length < 2 && !form.id) || draft.broken}
              onClick={save}
              className="ml-auto rounded-md bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              Guardar
            </button>
            <button onClick={cancel} className="rounded-md bg-white/10 px-2 py-1 hover:bg-white/20">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
