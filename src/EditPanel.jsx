import { useState } from 'react'
import { LEVEL_Y, DEFAULT_VARIANTS, ERAS, ERA_PLACES, ERA_USES, FLOOR_CHOICES, floorChips, PLACE_ERAS, PLACES, SIDEWALK_W, USES, VARIANTS, placeSize } from './city/constants'
import { setBridgeStyle, setEdgeLevel, setUse, updatePlace } from './city/model'

const SHOPS = ['mala', 'restaurante', 'bar', 'disco', 'supermercado', 'kiosco', 'farmacia', 'banco', 'cajero']
const GREEN = ['parque', 'bosque', 'selva']
const TRANSPORT = ['tren', 'subte', 'colectivo', 'tranvia']
const SERVICES = ['comisaria', 'bomberos']
const MONUMENTS = ['obelisco', 'torre', 'puerta', 'estatua', 'fuente']
const AIR = ['aeropuerto']
const ROADWORKS = ['senal', 'semaforo', 'luminaria', 'barrera', 'pasoNivel', 'pasoBajo']

const pill = (on) => `rounded-full px-2.5 py-0.5 text-xs ${on ? 'bg-sky-500 text-white' : 'bg-white/15 hover:bg-white/25'}`

function Chips({ items, value, onPick }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {items.map((it) => (
        <button key={it.id} className={pill(it.id === value)} onClick={() => onPick(it.id)}>
          {it.icon ? `${it.icon} ` : ''}
          {it.label}
        </button>
      ))}
    </div>
  )
}

// Nuevo tipo o tamaño de un local: sigue mirando a la misma calle
function resizePlace(q, type, variant, road) {
  const size = placeSize(type, variant)
  const w = Math.min(size.w, q.maxW ?? size.w)
  const d = size.walk ? size.d : Math.min(size.d, q.maxD ?? size.d)
  const fx = Math.sin(q.ry)
  const fz = Math.cos(q.ry)
  if (q.sx != null) {
    const off = size.walk ? road / 2 + SIDEWALK_W / 2 : road / 2 + SIDEWALK_W + 0.4 + d / 2
    return { type, variant, w, d, h: size.h, x: q.sx - fx * off, z: q.sz - fz * off }
  }
  const k = ((q.d ?? PLACES[q.type].d) - d) / 2
  return { type, variant, w, d, h: size.h, x: q.x + fx * k, z: q.z + fz * k }
}

// Panel de "Cambiar": muestra los estilos posibles de lo que se eligió
function ExtendButton({ onClick }) {
  return (
    <div className="mb-1">
      <button onClick={onClick} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-medium hover:bg-emerald-400">
        ↔️ Seguir estirando
      </button>
      <p className="mt-1 text-[11px] text-white/50">Después hacé clic hasta donde la quieras llevar: se estira desde la punta más cercana, clic tras clic. Esc termina.</p>
    </div>
  )
}

export default function EditPanel({ doc, sel, apply, onExtend, onRepick }) {
  const [levelNote, setLevelNote] = useState('')
  if (!sel) return <p className="mt-2 px-1 text-xs text-white/50">Todavía no elegiste nada.</p>
  const label = 'mt-3 px-1 text-[11px] uppercase tracking-wide text-white/50'

  if (sel.kind === 'block') {
    const b = doc.blocks[sel.id]
    if (!b) return null
    const uses = Object.entries(USES).map(([id, u]) => ({ id, ...u }))
    return (
      <div className="px-1">
        <div className={label}>Manzana</div>
        <Chips items={uses} value={b.use || 'vacio'} onPick={(u) => apply((d) => setUse(d, sel.id, u, DEFAULT_VARIANTS[u] ?? null))} />
        {VARIANTS[b.use] && (
          <>
            <div className={label}>Estilo</div>
            <Chips items={VARIANTS[b.use]} value={b.variant || DEFAULT_VARIANTS[b.use]} onPick={(v) => apply((d) => setUse(d, sel.id, b.use, v))} />
          </>
        )}
        {ERA_USES.includes(b.use) && (
          <>
            <div className={label}>Época</div>
            <Chips items={ERAS} value={b.era || 'original'} onPick={(e) => apply((d) => setUse(d, sel.id, b.use, b.variant ?? null, e))} />
            {FLOOR_CHOICES[b.use] && (
              <>
                <div className="mt-2 text-[11px] uppercase tracking-wide text-white/50">Pisos</div>
                <Chips items={floorChips(b.use)} value={b.floors || 0} onPick={(n) => apply((d) => setUse(d, sel.id, b.use, b.variant ?? null, undefined, n))} />
              </>
            )}
          </>
        )}
      </div>
    )
  }

  if (sel.kind === 'place') {
    const q = doc.places[sel.id]
    if (!q) return null
    const family = [SHOPS, TRANSPORT, SERVICES, MONUMENTS, ROADWORKS, GREEN, AIR].find((f) => f.includes(q.type)) || [q.type]
    const types = family.map((id) => ({ id, ...PLACES[id] }))
    const shop = !GREEN.includes(q.type) && !MONUMENTS.includes(q.type) && !ROADWORKS.includes(q.type)
    const pickType = (t) =>
      apply((d) => updatePlace(d, sel.id, shop ? resizePlace(q, t, DEFAULT_VARIANTS[t] ?? null, doc.road) : { type: t }))
    return (
      <div className="px-1">
        <div className={label}>Tipo</div>
        <Chips items={types} value={q.type} onPick={pickType} />
        {VARIANTS[q.type] && (
          <>
            <div className={label}>{q.type === 'restaurante' ? 'Cocina' : TRANSPORT.includes(q.type) ? 'Tipo de estación' : 'Tamaño'}</div>
            <Chips
              items={VARIANTS[q.type]}
              value={q.variant || DEFAULT_VARIANTS[q.type]}
              onPick={(v) => apply((d) => updatePlace(d, sel.id, MONUMENTS.includes(q.type) ? { variant: v } : resizePlace(q, q.type, v, doc.road)))}
            />
          </>
        )}
        {PLACES[q.type]?.line && (
          <>
            <div className={label}>Estirar</div>
            <ExtendButton onClick={() => onExtend?.({ tool: q.type, variantKey: VARIANTS[q.type] ? q.type : null, variant: q.variant, placeId: sel.id })} />
          </>
        )}
        {!PLACES[q.type]?.line && !PLACES[q.type]?.free && (
          <>
            <div className={label}>Girar</div>
            <div className="mb-1 flex gap-1.5">
              {[[-45, '⟲ 45°'], [45, '⟳ 45°'], [90, '⟳ 90°'], [180, '↻ 180°']].map(([g, t]) => (
                <button key={g} onClick={() => apply((d) => updatePlace(d, sel.id, { ry: (q.ry || 0) + (g * Math.PI) / 180 }))} className="rounded-lg bg-white/10 px-2.5 py-1 text-sm hover:bg-white/20">
                  {t}
                </button>
              ))}
            </div>
          </>
        )}
        {ERA_PLACES.includes(q.type) && (
          <>
            <div className={label}>Época</div>
            <Chips items={PLACE_ERAS} value={q.era || 'original'} onPick={(e) => apply((d) => updatePlace(d, sel.id, { era: e }))} />
          </>
        )}
      </div>
    )
  }

  const st = doc.streets?.[sel.id]
  const [na, nb] = String(sel.id).split('|')
  if (!st && !(doc.nodes[na] && doc.nodes[nb])) return null
  // Para seguir la calle con el mismo tipo
  const streetTool = st?.rail ? { tool: 'via', variantKey: 'via', variant: st.rail } : { tool: 'calle', variantKey: 'calle', variant: st?.kind && ['autopista', 'autovia', 'avenida', 'bulevar'].includes(st.kind) ? st.kind : doc.pave?.[sel.id] ? 'empedrado' : 'calle' }
  return (
    <div className="px-1">
      <div className={label}>Estirar</div>
      <ExtendButton onClick={() => onExtend?.({ ...streetTool, key: sel.id })} />
      <div className={label}>Nivel de esta cuadra</div>
      <Chips
        items={[
          { id: 'nivel', label: 'A nivel' },
          { id: 'alto', label: 'Elevada (pasa por arriba)' },
          { id: 'bajo', label: 'Bajo nivel (pasa por abajo)' },
        ]}
        value={(() => {
          const v = (doc.nodes[na]?.lv || 0) + (doc.nodes[nb]?.lv || 0) + (st?.lv || 0)
          return v > 0 ? 'alto' : v < 0 ? 'bajo' : 'nivel'
        })()}
        onPick={(v) => {
          let skipped = 0
          let key = sel.id
          apply((d) => {
            const r = setEdgeLevel(d, sel.id, LEVEL_Y[v])
            skipped = r.skipped
            key = r.key
            return r.doc
          })
          if (key !== sel.id) onRepick?.(key)
          setLevelNote(skipped ? 'Una punta es borde de una manzana y no se pudo separar del cruce: ahí la cuadra queda a nivel.' : '')
        }}
      />
      {levelNote && <p className="mt-1 text-xs text-amber-300">{levelNote}</p>}
      <p className="mt-1 text-xs text-white/50">En las puntas sube/baja con lo que sigue la misma línea; las calles que se cruzan quedan a nivel (no se cruzan). Las rampas salen solas en las cuadras de al lado.</p>
      {st?.bridge && (
        <>
          <div className={label}>Puente</div>
          <Chips items={VARIANTS.puente} value={st.bridge === true ? 'arco' : st.bridge} onPick={(v) => apply((d) => setBridgeStyle(d, sel.id, v))} />
        </>
      )}
    </div>
  )
}
