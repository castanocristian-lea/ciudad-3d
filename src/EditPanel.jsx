import { useState } from 'react'
import { Chips as ToolChips } from './Toolbar'
import { STYLE_ERAS, ROOF_ERAS, LEVEL_Y, DEFAULT_VARIANTS, ERAS, ERA_PLACES, ERA_USES, FLOOR_CHOICES, floorChips, LOT_SCALES, LOT_SIZES, PLACE_ERAS, PLACES, SIDEWALK_W, USES, VARIANTS, placeSize } from './city/constants'
import { removeRoundabout, updateRoundabout, setLane, setStreetProp, deleteBlock, deletePlace, deleteStreet, duplicateLot, duplicatePlace, lotInfo, resizeLot, rotateLot, setBridgeStyle, setEdgeLevel, setName, setUse, updatePlace } from './city/model'

const SHOPS = ['mala', 'restaurante', 'bar', 'disco', 'supermercado', 'kiosco', 'farmacia', 'banco', 'cajero']
const GREEN = ['parque', 'bosque', 'selva']
const TRANSPORT = ['tren', 'subte', 'colectivo', 'tranvia']
const SERVICES = ['comisaria', 'bomberos']
const MONUMENTS = ['obelisco', 'torre', 'puerta', 'estatua', 'fuente']
const AIR = ['aeropuerto']
const ROADWORKS = ['senal', 'semaforo', 'luminaria', 'barrera', 'pasoNivel', 'pasoBajo']


function Chips({ items, value, onPick }) {
  return <ToolChips items={items.map((it) => ({ ...it, label: `${it.icon ? `${it.icon} ` : ''}${it.label}` }))} value={value} onPick={onPick} />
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

const btn = 'rounded-lg bg-white/10 px-2.5 py-1 text-sm hover:bg-white/20'

// Lo mismo para todo: nombre + acciones (mover, girar, duplicar, borrar)
function Header({ icon, title, name, onName, move, turns, onTurn, onDup, onDelete, onNudge }) {
  return (
    <div className="mb-1">
      <div className="flex items-center gap-2 px-1 text-sm font-semibold">
        <span className="text-lg">{icon}</span>
        <span>{title}</span>
      </div>
      {onName && (
        <input
          key={title + (name || '')}
          defaultValue={name || ''}
          placeholder="Nombre (opcional)"
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onBlur={(e) => e.currentTarget.value !== (name || '') && onName(e.currentTarget.value.trim())}
          className="mt-1.5 w-full rounded-lg bg-white/10 px-2 py-1 text-sm placeholder:text-white/35 focus:bg-white/15 focus:outline-none"
        />
      )}
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {onTurn && turns.map(([g, t]) => (
          <button key={g} onClick={() => onTurn(g)} className={btn} title={`Girar ${g}°`}>
            {t}
          </button>
        ))}
        {onDup && (
          <button onClick={onDup} className={btn} title="Hacer una copia al lado">
            ⧉ Duplicar
          </button>
        )}
        {onDelete && (
          <button onClick={onDelete} className="rounded-lg bg-rose-500/80 px-2.5 py-1 text-sm hover:bg-rose-500" title="Borrar (⌘Z lo deshace)">
            🗑 Borrar
          </button>
        )}
      </div>
      {onNudge && (
        // Correr de a 2 m (Shift = 10 m) en sus propios ejes (2/1/2027: una parada encima de un cruce no se podía
        // agarrar con el mouse: el clic tomaba la esquina de la calle)
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-white/55">Correr</span>
          {[[-1, 0, '◀ Izq.'], [1, 0, 'Der. ▶'], [0, 1, '▲ Adelante'], [0, -1, '▼ Atrás']].map(([x, z, t]) => (
            <button key={t} onClick={(e) => onNudge(x * (e.shiftKey ? 10 : 2), z * (e.shiftKey ? 10 : 2))} className={btn} title="2 m (con Shift, 10 m)">
              {t}
            </button>
          ))}
        </div>
      )}
      {move && <p className="mt-1 px-1 text-[11px] text-white/50">✋ {move}</p>}
    </div>
  )
}
const TURNS = [[-45, '⟲ 45°'], [45, '⟳ 45°'], [90, '⟳ 90°'], [180, '↻ 180°']]

export default function EditPanel({ doc, sel, multi, apply, onExtend, onRepick, onSelect, onSelectMany }) {
  const [levelNote, setLevelNote] = useState('')
  if (!sel) return <p className="mt-2 px-1 text-xs text-white/50">Tocá cualquier cosa (casa, manzana, local, monumento, calle, puente…) para ver todo lo que se le puede cambiar. Arrastrándola la movés.</p>
  const label = 'mt-3 px-1 text-[11px] uppercase tracking-wide text-white/50'
  const del = (fn) => {
    apply(fn)
    onSelect?.(null)
  }
  const dup = (fn, kind) => {
    let id = null
    apply((d) => {
      const r = fn(d)
      id = r.id
      return r.doc
    })
    if (id) onSelect?.({ kind, id })
  }

  if (sel.kind === 'block') {
    const b = doc.blocks[sel.id]
    if (!b) return null
    const uses = Object.entries(USES).map(([id, u]) => ({ id, ...u }))
    const lot = b.loose ? lotInfo(doc, sel.id) : null
    const base = lot && LOT_SIZES[b.use]
    const scaleNow = base ? LOT_SCALES.reduce((best, s) => (Math.abs(base[0] * s.k - lot.w) < Math.abs(base[0] * best.k - lot.w) ? s : best), LOT_SCALES[0]).id : null
    return (
      <div className="px-1">
        <Header
          icon={USES[b.use]?.icon || '🏘️'}
          title={`${USES[b.use]?.label || 'Manzana'}${b.loose ? ' (lote suelto)' : ''}`}
          name={b.name}
          onName={(n) => apply((d) => setName(d, 'block', sel.id, n))}
          move={b.loose ? 'Arrastralo con el mouse para moverlo.' : 'Para moverla, arrastrá sus esquinas.'}
          turns={TURNS}
          onTurn={lot ? (g) => apply((d) => rotateLot(d, sel.id, g)) : null}
          onDup={lot ? () => dup((d) => duplicateLot(d, sel.id), 'block') : null}
          onDelete={() => del((d) => deleteBlock(d, sel.id))}
        />
        {base && (
          <>
            <div className={label}>Tamaño del lote</div>
            <Chips items={LOT_SCALES.map((s) => ({ id: s.id, label: `${s.label} ${Math.round(base[0] * s.k)}×${Math.round(base[1] * s.k)}` }))} value={scaleNow} onPick={(id) => {
              const k = LOT_SCALES.find((s) => s.id === id).k
              apply((d) => resizeLot(d, sel.id, base[0] * k, base[1] * k))
            }} />
          </>
        )}
        <div className={label}>Uso</div>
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

  if (sel.kind === 'roundabout') {
    const ro = doc.roundabouts?.[sel.id]
    if (!ro) return null
    const v = ro.variant || 'calle'
    const [mn, mx] = { calle: [10, 30], avenida: [18, 55], tranvia: [14, 50], tren: [45, 150] }[v] || [10, 30]
    const radii = [...new Set([mn, Math.round((mn * 2 + mx) / 3), Math.round((mn + mx * 2) / 3), mx, Math.round(ro.R)])].sort((a, b) => a - b)
    const upd = (patch) => {
      let nid = sel.id
      apply((d) => {
        const r = updateRoundabout(d, sel.id, patch)
        if (r.why) setLevelNote(r.why)
        nid = r.id
        return r.doc
      })
      if (nid !== sel.id) onSelect?.(nid ? { kind: 'roundabout', id: nid } : null)
    }
    return (
      <div>
        <Header icon="⭕" title={`Rotonda (${{ calle: 'calle', avenida: 'avenida', tranvia: 'tranvía', tren: 'tren' }[v] || v})`} onDelete={() => del((d) => removeRoundabout(d, sel.id))} />
        <p className={label}>Radio</p>
        <ToolChips items={radii.map((r) => ({ id: String(r), label: r + ' m' }))} value={String(Math.round(ro.R))} onPick={(r) => upd({ R: Number(r) })} color="bg-sky-500" />
        {v !== 'tranvia' && v !== 'tren' && (
          <>
            <p className={label}>Época de la isla</p>
            <ToolChips items={STYLE_ERAS} value={ro.era || 'actual'} onPick={(era) => upd({ era })} color="bg-amber-500" />
          </>
        )}
        {levelNote && <p className="mt-2 px-1 text-xs text-amber-300">{levelNote}</p>}
        <p className="mt-2 px-1 text-xs text-white/50">Borrar la saca y las calles vuelven a cruzarse en una esquina (⌘Z lo deshace).</p>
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
    const line = PLACES[q.type]?.line
    const turnable = !line && !PLACES[q.type]?.free
    // Varios elegidos (⌘/Shift + clic o Shift + arrastrar): girar, variante, época y borrar valen para todos
    const group = multi?.length > 1 && multi.includes(sel.id) ? multi.filter((id) => doc.places[id]?.type === q.type) : [sel.id]
    const each = (fn) => apply((d) => group.reduce((acc, id) => (acc.places?.[id] ? fn(acc, id, acc.places[id]) : acc), d))
    return (
      <div className="px-1">
        {onSelectMany && !line && !PLACES[q.type]?.zone && (
          <div className="mb-1 flex flex-wrap items-center gap-1">
            <span className="px-1 text-xs text-white/60">Elegir todos los iguales:</span>
            {[
              ['a 100 m', 100],
              ['a 300 m', 300],
              ['en la ciudad', Infinity],
            ].map(([t, r]) => (
              <button
                key={t}
                className="rounded bg-white/10 px-2 py-0.5 text-xs hover:bg-white/20"
                title="Mismo tipo y modelo que este; después girar, cambiar o borrar vale para todos"
                onClick={() => {
                  const ids = Object.entries(doc.places)
                    .filter(([, o]) => o.type === q.type && (o.variant || '') === (q.variant || '') && Math.hypot(o.x - q.x, o.z - q.z) <= r)
                    .map(([id]) => id)
                  onSelectMany([sel.id, ...ids.filter((id) => id !== sel.id)])
                }}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {group.length > 1 && (
          <p className="mb-1 rounded bg-sky-500/20 px-2 py-1 text-xs text-sky-200">
            {group.length} elegidos: girar, cambiar y borrar se aplican a todos (cada uno gira en su lugar). Arrastrar uno mueve todos. ⌘/Shift + clic suma o saca; Esc suelta.
          </p>
        )}
        <Header
          icon={PLACES[q.type]?.icon || '📍'}
          title={(VARIANTS[q.type]?.find((v) => v.id === (q.variant || DEFAULT_VARIANTS[q.type]))?.label || PLACES[q.type]?.label || q.type).replace(/\s*\(.*\)\s*$/, '')}
          name={q.name}
          onName={(n) => apply((d) => setName(d, 'place', sel.id, n))}
          move={line ? 'Shift + arrastrar mueve la línea entera; arrastrar a lo largo elige un tramo.' : 'Arrastralo con el mouse para moverlo. G gira 45°, Supr borra.'}
          turns={TURNS}
          onTurn={turnable ? (g) => each((d, id, o) => updatePlace(d, id, { ry: (o.ry || 0) + (g * Math.PI) / 180 })) : null}
          onDup={() => dup((d) => duplicatePlace(d, sel.id), 'place')}
          onDelete={() => del((d) => group.reduce((acc, id) => deletePlace(acc, id), d))}
          onNudge={(lx, lz) => {
            const r = q.ry || 0
            const dx = lx * Math.cos(r) + lz * Math.sin(r)
            const dz = -lx * Math.sin(r) + lz * Math.cos(r)
            each((d, id, o) => updatePlace(d, id, { x: o.x + dx, z: o.z + dz, ...(o.pts ? { pts: o.pts.map((c) => ({ ...c, x: c.x + dx, z: c.z + dz })) } : {}) }))
          }}
        />
        {q.w && q.d && !line && PLACES[q.type]?.free !== undefined && (
          <>
            <div className={label}>Tamaño</div>
            <div className="mb-1 flex gap-1.5">
              {[[0.8, '− Más chico'], [1.25, '+ Más grande']].map(([k, t]) => (
                <button key={k} className={btn} onClick={() => apply((d) => updatePlace(d, sel.id, { w: +(q.w * k).toFixed(1), d: +(q.d * k).toFixed(1) }))}>{t}</button>
              ))}
              <span className="self-center text-xs text-white/50">{Math.round(q.w)}×{Math.round(q.d)} m</span>
            </div>
          </>
        )}
        <div className={label}>Tipo</div>
        <Chips items={types} value={q.type} onPick={pickType} />
        {VARIANTS[q.type] && (
          <>
            <div className={label}>{q.type === 'restaurante' ? 'Cocina' : TRANSPORT.includes(q.type) ? 'Tipo de estación' : 'Tamaño'}</div>
            <Chips
              items={VARIANTS[q.type]}
              value={q.variant || DEFAULT_VARIANTS[q.type]}
              onPick={(v) => each((d, id, o) => updatePlace(d, id, MONUMENTS.includes(q.type) ? { variant: v } : resizePlace(o, q.type, v, d.road)))}
            />
            {(() => {
              // Cambiar de una vez todos los iguales (mismo tipo, otra variante) a la variante de este (28/12)
              const cur = q.variant || DEFAULT_VARIANTS[q.type]
              const others = Object.entries(doc.places || {}).filter(([id, o]) => id !== sel.id && o.type === q.type && (o.variant || DEFAULT_VARIANTS[q.type]) !== cur)
              if (!others.length || PLACES[q.type]?.line || PLACES[q.type]?.zone) return null
              const curLabel = (VARIANTS[q.type].find((v) => v.id === cur)?.label || cur).replace(/\s*\(.*\)\s*$/, '')
              return (
                <button
                  className={btn + ' mt-1 w-full'}
                  title="Cambia todos los de este tipo que hay en la ciudad a esta variante"
                  onClick={() =>
                    apply((d) => {
                      let out = d
                      for (const [id, o] of others) out = updatePlace(out, id, MONUMENTS.includes(q.type) ? { variant: cur } : resizePlace(o, q.type, cur, d.road))
                      return out
                    })
                  }
                >
                  🔁 Cambiar los otros {others.length} a «{curLabel}»
                </button>
              )
            })()}
          </>
        )}
        {q.type === 'sendero' && (
          <>
            <div className={label}>Techo</div>
            <Chips items={ROOF_ERAS} value={q.roof === true ? q.variant || 'austro' : q.roof || 'sin'} onPick={(v) => apply((d) => updatePlace(d, sel.id, { roof: v === 'sin' ? undefined : v }))} />
            <div className={label}>Nivel</div>
            <Chips items={[{ id: 'nivel', label: 'A nivel' }, { id: 'bajo', label: 'Bajo nivel' }]} value={(q.lv || 0) < 0 ? 'bajo' : 'nivel'} onPick={(v) => apply((d) => updatePlace(d, sel.id, { lv: v === 'bajo' ? -4.2 : undefined }))} />
          </>
        )}
        {PLACES[q.type]?.line && (
          <>
            <div className={label}>Estirar</div>
            <ExtendButton onClick={() => onExtend?.({ tool: q.type, variantKey: VARIANTS[q.type] ? q.type : null, variant: q.variant, placeId: sel.id })} />
          </>
        )}
        {ERA_PLACES.includes(q.type) && (
          <>
            <div className={label}>Época</div>
            <Chips items={PLACE_ERAS} value={q.era || 'original'} onPick={(e) => each((d, id) => updatePlace(d, id, { era: e }))} />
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
      <Header
        icon={st?.rail ? (st.rail === 'tren' ? '🚆' : '🚋') : st?.bridge ? '🌉' : '🛣️'}
        title={st?.rail ? `Vía de ${st.rail === 'tren' ? 'tren' : 'tranvía'}` : st?.bridge ? 'Puente' : st?.kind ? st.kind[0].toUpperCase() + st.kind.slice(1) : 'Calle'}
        name={doc.streetNames?.[sel.id]}
        onName={(n) => apply((d) => setName(d, 'street', sel.id, n))}
        move="Para moverla, arrastrá sus esquinas (los círculos)."
        onDelete={st ? () => del((d) => deleteStreet(d, sel.id)) : null}
      />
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
      {!st?.bridge && !st?.rail && st?.kind !== 'peatonal' && (
        <>
          <div className={label}>Vías sobre esta calle</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {['tranvia', 'tren'].map((ln) => (
              <button key={ln} className={`rounded-lg px-2.5 py-1 text-xs ${doc.lanes?.[sel.id] === ln ? 'bg-emerald-500' : 'bg-white/15 hover:bg-white/25'}`} onClick={() => apply((d) => setLane(d, sel.id, doc.lanes?.[sel.id] === ln ? 'quitar' : ln))}>
                {doc.lanes?.[sel.id] === ln ? '☑' : '☐'} {ln === 'tranvia' ? '🚋 Tranvía' : '🚆 Tren'}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-white/50">Destildar saca los rieles de esta cuadra (la calle queda).</p>
          <div className={label}>Carril exclusivo</div>
          <Chips
            items={VARIANTS.carril.filter((v) => v.id !== 'tranvia')}
            value={doc.lanes?.[sel.id] && doc.lanes[sel.id] !== 'tranvia' && doc.lanes[sel.id] !== 'tren' ? doc.lanes[sel.id] : 'quitar'}
            onPick={(v) => apply((d) => setLane(d, sel.id, v))}
          />
        </>
      )}
      {st?.bridge && (
        <>
          <div className={label}>Puente</div>
          <Chips items={VARIANTS.puente} value={st.bridge === true ? 'arco' : st.bridge} onPick={(v) => apply((d) => setBridgeStyle(d, sel.id, v))} />
          <div className={label}>Qué pasa por arriba</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <button className={`rounded-lg px-2.5 py-1 text-xs ${st.foot ? 'bg-emerald-500' : 'bg-white/15 hover:bg-white/25'}`} onClick={() => apply((d) => setStreetProp(d, sel.id, 'foot', !st.foot))}>
              {st.foot ? '☑' : '☐'} 🚶 Veredas para peatones
            </button>
          </div>
          {(st.foot || st.kind === 'peatonal') && (
            <>
              <div className={label}>Techo para peatones</div>
              <Chips items={ROOF_ERAS} value={st.roof || 'sin'} onPick={(v) => apply((d) => setStreetProp(d, sel.id, 'roof', v === 'sin' ? undefined : v))} />
            </>
          )}
          <div className="mt-1 flex flex-wrap gap-1.5">
            {!st.rail && st.kind !== 'peatonal' && (
              <button className={`rounded-lg px-2.5 py-1 text-xs ${doc.lanes?.[sel.id] === 'tranvia' ? 'bg-emerald-500' : 'bg-white/15 hover:bg-white/25'}`} onClick={() => apply((d) => setLane(d, sel.id, doc.lanes?.[sel.id] === 'tranvia' ? 'quitar' : 'tranvia'))}>
                {doc.lanes?.[sel.id] === 'tranvia' ? '☑' : '☐'} 🚋 Tranvía
              </button>
            )}
            {!st.rail && st.kind !== 'peatonal' && (
              <button className={`rounded-lg px-2.5 py-1 text-xs ${doc.lanes?.[sel.id] === 'tren' ? 'bg-emerald-500' : 'bg-white/15 hover:bg-white/25'}`} onClick={() => apply((d) => setLane(d, sel.id, doc.lanes?.[sel.id] === 'tren' ? 'quitar' : 'tren'))}>
                {doc.lanes?.[sel.id] === 'tren' ? '☑' : '☐'} 🚆 Tren
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
