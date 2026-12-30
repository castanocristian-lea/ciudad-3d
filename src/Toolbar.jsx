import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BRIDGE_USES, ROOF_ERAS, ERAS, ERA_PLACES, ERA_USES, FLOOR_CHOICES, GROUPS, LOT_SCALES, PLACES, LOT_SIZES, lotSize, floorChips, LEVELS, PLACE_ERAS, STYLE_ERAS, TOOL_BY_ID, VARIANTS } from './city/constants'

function Slider({ label, value, min, max, onChange, unit = 'm', log = false }) {
  // log: la barra avanza en escala logarítmica (fino en lo chico, rápido en lo grande)
  const toPos = (v) => (log ? Math.round((1000 * Math.log(v / min)) / Math.log(max / min)) : v)
  const fromPos = (p) => {
    if (!log) return p
    const v = min * Math.pow(max / min, p / 1000)
    return v < 100 ? Math.round(v) : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 50) * 50
  }
  return (
    <label className="block text-xs">
      <span className="flex justify-between text-white/70">
        {label}
        <span className="tabular-nums text-white">
          {value}
          {unit}
        </span>
      </span>
      <input type="range" min={log ? 0 : min} max={log ? 1000 : max} value={toPos(value)} onChange={(e) => onChange(fromPos(Number(e.target.value)))} className="mt-1 w-full accent-sky-400" />
    </label>
  )
}

// Ayuda de la herramienta: 2 líneas y "más" para verla entera
function Hint({ text }) {
  const [all, setAll] = useState(false)
  useEffect(() => setAll(false), [text])
  return (
    <p onClick={() => setAll((v) => !v)} className="cursor-pointer text-xs leading-relaxed text-white/75" style={all ? undefined : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={all ? '' : 'Clic para ver toda la ayuda'}>
      {text}
    </p>
  )
}

// Chip de opción: nombre arriba y, si el texto trae algo entre paréntesis, el detalle chiquito abajo
export function splitLabel(label) {
  const m = String(label).match(/^(.*?)\s*\((.*)\)\s*$/)
  return m ? [m[1], m[2]] : [String(label), '']
}
export function Chips({ items, value, onPick, color = 'bg-sky-500' }) {
  const rich = items.some((v) => splitLabel(v.label)[1])
  return (
    <div className={`mt-1 ${rich ? 'grid grid-cols-2 gap-1' : 'flex flex-wrap gap-1'}`}>
      {items.map((v) => {
        const [main, sub] = splitLabel(v.label)
        const on = value === v.id
        return (
          <button
            key={v.id}
            onClick={() => onPick(v.id)}
            title={v.label}
            className={`${rich ? 'rounded-lg px-2 py-1 text-left' : 'rounded-full px-2.5 py-1'} text-xs transition ${on ? `${color} text-white` : 'bg-white/15 hover:bg-white/25'}`}
          >
            <span className="block leading-tight">{main}</span>
            {sub && <span className={`mt-0.5 block text-[10px] leading-tight ${on ? 'text-white/85' : 'text-white/50'}`}>{sub}</span>}
          </button>
        )
      })}
    </div>
  )
}

// Chips donde se marcan varios a la vez
function MultiChips({ items, values, onToggle }) {
  return (
    <div className="mt-1 grid grid-cols-2 gap-1">
      {items.map((v) => {
        const [main, sub] = splitLabel(v.label)
        const on = values.includes(v.id)
        return (
          <button key={v.id} onClick={() => onToggle(v.id)} title={v.label} className={`rounded-lg px-2 py-1 text-left text-xs transition ${on ? 'bg-emerald-500 text-white' : 'bg-white/15 hover:bg-white/25'}`}>
            <span className="block leading-tight">{on ? '☑ ' : '☐ '}{main}</span>
            {sub && <span className={`mt-0.5 block text-[10px] leading-tight ${on ? 'text-white/85' : 'text-white/50'}`}>{sub}</span>}
          </button>
        )
      })}
    </div>
  )
}

// Buscador de herramientas: por nombre, ayuda o tipo (ej. "fuente imperial", "semáforo", "medieval")
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
function toolIndex() {
  const out = []
  for (const g of GROUPS)
    for (const id of g.tools) {
      const t = TOOL_BY_ID[id]
      if (!t) continue
      out.push({ g, t, text: norm(`${t.label} ${g.label} ${t.hint || ''}`), name: norm(t.label) })
      for (const v of (t.variantKey && VARIANTS[t.variantKey]) || []) out.push({ g, t, v, text: norm(`${v.label} ${t.label}`), name: norm(v.label) })
    }
  return out
}
function ToolSearch({ onGo }) {
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const idx = useRef(null)
  const box = useRef(null)
  const words = norm(q).split(/\s+/).filter(Boolean)
  let res = []
  if (words.length) {
    idx.current ||= toolIndex()
    res = idx.current
      .map((r) => ({ r, s: words.every((w) => r.text.includes(w)) ? (words.every((w) => r.name.includes(w)) ? 2 : 1) + (r.v ? 0 : 0.5) + (r.name.startsWith(words[0]) ? 1 : 0) : 0 }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((x) => x.r)
  }
  const go = (r) => {
    onGo(r)
    setQ('')
  }
  return (
    <div className="pointer-events-auto relative">
      {res.length > 0 && createPortal(
        <div className="fixed z-50 w-72 overflow-hidden rounded-xl bg-black/85 text-white shadow-xl backdrop-blur" style={{ left: box.current?.getBoundingClientRect().left ?? 0, bottom: window.innerHeight - (box.current?.getBoundingClientRect().top ?? 0) + 6 }}>
          {res.map((r, i) => (
            <button key={r.t.id + (r.v?.id || '')} onMouseDown={(e) => { e.preventDefault(); go(r) }} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs ${i === hi ? 'bg-sky-500' : 'hover:bg-white/15'}`}>
              <span className="text-base">{r.t.icon}</span>
              <span className="flex-1">
                <span className="block">{r.v ? splitLabel(r.v.label)[0] : r.t.label}</span>
                <span className="block text-[10px] text-white/55">{r.g.label} › {r.t.label}</span>
              </span>
            </button>
          ))}
        </div>,
        document.body,
      )}
      <input
        ref={box}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setHi(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, res.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)) }
          else if (e.key === 'Enter' && res[hi]) go(res[hi])
          else if (e.key === 'Escape') { setQ(''); e.currentTarget.blur() }
          e.stopPropagation()
        }}
        placeholder="🔎 Buscar herramienta"
        className="h-full w-36 rounded-xl bg-white/10 px-2.5 text-xs text-white placeholder:text-white/45 focus:w-56 focus:bg-white/15 focus:outline-none"
        style={{ transition: 'width .15s' }}
      />
    </div>
  )
}

const Title = ({ children }) => <div className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-white/50">{children}</div>

// Menú abajo, como en los juegos de ciudades:
//   barra de categorías → fila de herramientas de la categoría → panel de opciones a la derecha.
// Atajos: 1…0 abren categorías, Esc vuelve a Mirar, ⌘Z deshace.
export default function Toolbar({ tool, setTool, options, setOptions, canUndo, canRedo, onUndo, onRedo, extra, linesPanel, onTidy }) {
  const current = TOOL_BY_ID[tool]
  const lotTurn = !!(current?.use && LOT_SIZES[current.use])
  const turnable = lotTurn || !!(current?.place && PLACES[current.place] && !PLACES[current.place].line && !PLACES[current.place].free)
  const toolGroup = GROUPS.find((g) => g.tools.includes(tool))
  const [open, setOpen] = useState(null)
  const last = useRef({})
  useEffect(() => {
    if (toolGroup) last.current[toolGroup.id] = tool
    if (tool === 'mirar') setOpen(null)
  }, [tool, toolGroup])

  const toMirar = () => {
    setOpen(null)
    setTool('mirar')
  }
  const openGroup = (g) => {
    if (open === g.id) return toMirar()
    setOpen(g.id)
    setTool(last.current[g.id] || g.tools.find((t) => !t.startsWith('§')))
  }

  useEffect(() => {
    const k = (e) => {
      if ((e.target.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(e.target.type)) || e.target.tagName === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') toMirar()
      // G = girar 45° lo que se está por poner (Shift+G al revés)
      if ((e.key === 'g' || e.key === 'G') && turnable) setOptions((o) => ({ ...o, turn: (((o.turn || 0) + (e.shiftKey ? -45 : 45)) % 360 + 360) % 360 }))
      const n = '1234567890'.indexOf(e.key)
      if (n >= 0 && GROUPS[n]) openGroup(GROUPS[n])
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const set = (k) => (v) => setOptions((o) => ({ ...o, [k]: v }))
  const variants = current?.variantKey ? VARIANTS[current.variantKey] : null
  const chosen = variants ? options.variants[current.variantKey] : null
  const group = GROUPS.find((g) => g.id === open)

  return (
    <>
      {/* Opciones de la herramienta elegida */}
      {tool !== 'mirar' && current && (
        <div className="pointer-events-auto absolute right-3 top-3 z-10 flex max-h-[calc(100%-19.5rem)] min-h-[12rem] w-80 flex-col overflow-hidden rounded-2xl bg-black/60 text-white shadow-xl backdrop-blur">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
            <span className="text-2xl leading-none">{current.icon}</span>
            <span className="flex-1 font-semibold">{current.label}</span>
            <button onClick={toMirar} title="Volver a Mirar (Esc)" className="rounded-lg px-2 py-0.5 text-white/60 hover:bg-white/15 hover:text-white">
              ✕
            </button>
          </div>
          <div className="overflow-y-auto px-4 pb-4 pt-2">
            <Hint text={current.hint} />
            {variants && (
              <>
                <Title>Tipo</Title>
                <Chips items={variants} value={chosen} onPick={(id) => setOptions((o) => ({ ...o, variants: { ...o.variants, [current.variantKey]: id } }))} />
              </>
            )}
            {ERA_USES.includes(current.use) && (
              <>
                <Title>Época</Title>
                <Chips items={ERAS} value={options.era} onPick={set('era')} color="bg-amber-500" />
              </>
            )}
            {FLOOR_CHOICES[current.use] && (
              <>
                <Title>Pisos</Title>
                <Chips items={floorChips(current.use)} value={options.floors?.[current.use] || 0} onPick={(n) => setOptions((o) => ({ ...o, floors: { ...(o.floors || {}), [current.use]: n } }))} color="bg-emerald-500" />
              </>
            )}
            {LOT_SIZES[current.use] && (
              <>
                <Title>Lote suelto</Title>
                <p className="mb-1.5 text-xs text-white/60">Clic en el pasto (fuera de un barrio) = un lote sin calles; arrastrá para una hilera. Después trazá las calles entre los edificios.</p>
                <Chips items={LOT_SCALES.map((s) => ({ ...s, label: `${s.label} ${lotSize(current.use, s.id).w}×${lotSize(current.use, s.id).d}` }))} value={options.lotScale || 'normal'} onPick={set('lotScale')} color="bg-emerald-500" />
              </>
            )}
            {tool === 'rotonda' &&
              (() => {
                const v = options.variants?.rotonda || 'calle'
                const [mn, mx, def] = { calle: [10, 30, 16], avenida: [18, 55, 30], tranvia: [14, 50, 22], tren: [45, 150, 75] }[v] || [10, 30, 16]
                return <Slider label="Radio" value={options.roundR?.[v] ?? def} min={mn} max={mx} onChange={(r) => set('roundR')({ ...(options.roundR || {}), [v]: r })} />
              })()}
            {tool === 'rotonda' && (options.variants?.rotonda || 'calle') !== 'tranvia' && (options.variants?.rotonda || 'calle') !== 'tren' && (
              <>
                <Title>Época de la isla</Title>
                <Chips items={STYLE_ERAS} value={options.roundEra || 'actual'} onPick={set('roundEra')} color="bg-amber-500" />
              </>
            )}
            {tool === 'unir' && onTidy && (
              <>
                <Title>Ordenar</Title>
                <p className="mb-1.5 text-xs text-white/60">Une solas las puntas sueltas que quedaron cerca de una esquina, calle o vía, junta esquinas encimadas y funde calles repetidas. Se deshace con ⌘Z.</p>
                <button className="rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-medium text-black hover:bg-amber-400" onClick={onTidy}>
                  🔗 Ordenar todo
                </button>
                {options.tidyMsg && <p className="mt-1.5 text-xs text-white/70">{options.tidyMsg}</p>}
              </>
            )}
            {(tool === 'calle' || tool === 'via') && (
              <>
                <Title>Nivel</Title>
                <Chips items={LEVELS} value={options.level || 'nivel'} onPick={set('level')} color="bg-amber-500" />
              </>
            )}
            {tool === 'puente' && (
              <>
                <Title>Uso</Title>
                <MultiChips items={BRIDGE_USES} values={options.bridgeUses || [options.bridgeUse || 'autos']} onToggle={(id) => setOptions((o) => {
                  const cur = o.bridgeUses || [o.bridgeUse || 'autos']
                  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
                  return { ...o, bridgeUses: next.length ? next : [id] }
                })} />
                <p className="mt-1 text-[11px] text-white/50">Marcá todo lo que pasa por arriba: por ejemplo autos + peatones + tranvía.</p>
                {(options.bridgeUses || [options.bridgeUse || 'autos']).includes('peatones') && (
                  <>
                    <Title>Techo para peatones</Title>
                    <Chips items={ROOF_ERAS} value={options.bridgeRoof || 'sin'} onPick={set('bridgeRoof')} color="bg-amber-500" />
                  </>
                )}
              </>
            )}
            {tool === 'sendero' && (
              <>
                <Title>Techo</Title>
                <Chips items={[{ id: 'sin', label: 'Sin techo' }, { id: 'con', label: 'Con techo (de su época)' }]} value={options.pathRoof || 'sin'} onPick={set('pathRoof')} color="bg-amber-500" />
                <Title>Nivel</Title>
                <Chips items={[{ id: 'nivel', label: 'A nivel' }, { id: 'bajo', label: 'Bajo nivel (escaleras y túnel bajo calles)' }]} value={options.pathLevel || 'nivel'} onPick={set('pathLevel')} color="bg-amber-500" />
              </>
            )}
            {turnable && (
              <>
                <Title>Orientación</Title>
                <div className="mb-1 flex items-center gap-1.5">
                  <button onClick={() => setOptions((o) => ({ ...o, turn: (((o.turn || 0) - 45) % 360 + 360) % 360 }))} title="Girar 45° a la izquierda (Shift+G)" className="rounded-lg bg-white/10 px-2.5 py-1 text-sm hover:bg-white/20">⟲ 45°</button>
                  <button onClick={() => setOptions((o) => ({ ...o, turn: ((o.turn || 0) + 90) % 360 }))} title="Girar 90°" className="rounded-lg bg-white/10 px-2.5 py-1 text-sm hover:bg-white/20">⟳ 90°</button>
                  <button onClick={() => setOptions((o) => ({ ...o, turn: ((o.turn || 0) + 45) % 360 }))} title="Girar 45° a la derecha (G)" className="rounded-lg bg-white/10 px-2.5 py-1 text-sm hover:bg-white/20">⟳ 45°</button>
                  <button onClick={() => setOptions((o) => ({ ...o, turn: 0 }))} title="Volver a la orientación automática" className={`rounded-lg px-2.5 py-1 text-sm ${options.turn ? 'bg-white/10 hover:bg-white/20' : 'bg-sky-500'}`}>{options.turn ? `${options.turn}° · Auto` : 'Auto'}</button>
                </div>
                <p className="mb-1 text-xs text-white/60">{lotTurn ? 'Elegí el giro antes de poner el primero (en el pasto); arrastrando, la hilera sale toda con ese giro. Tecla G = 45°.' : 'Tecla G gira 45° mientras ponés (Shift+G al revés). Auto = mira a la calle.'}</p>
                {!lotTurn && <>
                <Title>Alinear a cuadrícula</Title>
                <Chips
                  items={[0, 2, 4, 6, 10, 20].map((n) => ({ id: n, label: n ? `${n} m` : 'Libre' }))}
                  value={options.snap?.[tool] ?? (tool === 'luminaria' ? 6 : 0)}
                  onPick={(n) => setOptions((o) => ({ ...o, snap: { ...(o.snap || {}), [tool]: n } }))}
                  color="bg-emerald-500"
                />
                </>}
              </>
            )}
            {ERA_PLACES.includes(current.place) && (
              <>
                <Title>Época</Title>
                <Chips items={PLACE_ERAS} value={options.placeEra} onPick={set('placeEra')} color="bg-amber-500" />
              </>
            )}
            <div className="mt-3 space-y-3">
              {tool === 'manzanas' && <Slider label="Tamaño de manzana" value={options.blockSize} min={20} max={90} onChange={set('blockSize')} />}
              {(tool === 'agua' || tool === 'montana' || tool === 'playa') && (
                <div>
                  <div className="mb-1 text-xs text-white/70">Pincel</div>
                  <Chips
                    items={[
                      { id: 'ampliar', label: '➕ Ampliar' },
                      { id: 'reducir', label: '➖ Reducir' },
                    ]}
                    value={options.brushMode || 'ampliar'}
                    onPick={set('brushMode')}
                    color={options.brushMode === 'reducir' ? 'bg-rose-500' : 'bg-sky-500'}
                  />
                  <div className="mt-1 text-[11px] text-white/45">{tool === 'agua' ? 'Reducir vuelve a tierra' : tool === 'playa' ? 'Reducir vuelve a pasto' : 'Reducir baja la montaña'} · Shift invierte mientras pintás</div>
                </div>
              )}
              {(tool === 'agua' || tool === 'montana' || tool === 'playa') && <Slider label="Tamaño" value={options.brushSize} min={10} max={3000} log onChange={set('brushSize')} />}
              {tool === 'altura' && (
                <div>
                  <Chips
                    items={[
                      { id: 'levantar', label: '⬆️ Levantar' },
                      { id: 'hundir', label: '⬇️ Hundir' },
                    ]}
                    value={options.liftMode || 'levantar'}
                    onPick={set('liftMode')}
                    color={options.liftMode === 'hundir' ? 'bg-rose-500' : 'bg-sky-500'}
                  />
                  <div className="mt-1 text-[11px] text-white/45">Arrastrá un rectángulo: sube o baja el terreno con todo lo que tenga encima (manzanas, calles, jardines, árboles). Clic en una manzana = solo esa. Shift invierte.</div>
                </div>
              )}
              {tool === 'altura' && <Slider label="Cuánto (m)" value={options.step} min={1} max={30} onChange={set('step')} />}
            </div>
            {tool === 'cambiar' && extra}
            {tool === 'linea' && linesPanel}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center gap-2 px-3">
        {/* Herramientas de la categoría abierta */}
        {group && (
          <div className="pointer-events-auto flex max-w-full flex-col items-center rounded-2xl bg-black/60 px-2 pb-2 pt-1.5 text-white shadow-xl backdrop-blur">
            <div className="mb-1 text-[11px] text-white/60">{group.desc}</div>
            <div className="flex max-w-full gap-1 overflow-x-auto">
              {group.tools.map((id) => {
                // "§Título" = separador con nombre de la sección
                if (id.startsWith('§'))
                  return (
                    <div key={id} className="flex shrink-0 items-stretch">
                      <div className="mx-1 w-px bg-white/15" />
                      <div className="w-4 shrink-0 self-center text-[10px] uppercase tracking-wide text-white/45" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{id.slice(1)}</div>
                    </div>
                  )
                const t = TOOL_BY_ID[id]
                return (
                  <button
                    key={id}
                    onClick={() => setTool(id)}
                    className={`flex w-[5.5rem] shrink-0 flex-col items-center rounded-xl px-1 py-2 text-[11px] leading-tight transition ${
                      tool === id ? 'bg-sky-500 shadow-inner' : 'hover:bg-white/15'
                    }`}
                  >
                    <span className="text-2xl leading-none">{t.icon}</span>
                    <span className="mt-1.5 text-center">{t.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Barra de categorías */}
        <div className="pointer-events-auto flex max-w-full items-stretch gap-1 overflow-x-auto rounded-2xl bg-black/65 p-1.5 text-white shadow-xl backdrop-blur">
          <button onClick={onUndo} disabled={!canUndo} title="Deshacer (⌘Z)" className="rounded-xl px-2.5 text-lg hover:bg-white/15 disabled:opacity-30">
            ↶
          </button>
          <button onClick={onRedo} disabled={!canRedo} title="Rehacer (⇧⌘Z)" className="rounded-xl px-2.5 text-lg hover:bg-white/15 disabled:opacity-30">
            ↷
          </button>
          <div className="mx-1 w-px bg-white/15" />
          <ToolSearch
            onGo={(r) => {
              setOpen(r.g.id)
              setTool(r.t.id)
              if (r.v) setOptions((o) => ({ ...o, variants: { ...o.variants, [r.t.variantKey]: r.v.id } }))
            }}
          />
          <div className="mx-1 w-px bg-white/15" />
          <button
            onClick={toMirar}
            title="Mirar (Esc)"
            className={`flex w-16 shrink-0 flex-col items-center rounded-xl py-1.5 text-[11px] transition ${tool === 'mirar' ? 'bg-sky-500' : 'hover:bg-white/15'}`}
          >
            <span className="text-xl leading-none">🖐</span>
            <span className="mt-1">Mirar</span>
          </button>
          <div className="mx-1 w-px bg-white/15" />
          {GROUPS.map((g, i) => {
            const active = open === g.id || (!open && toolGroup?.id === g.id)
            return (
              <button
                key={g.id}
                onClick={() => openGroup(g)}
                title={`${g.desc} (tecla ${(i + 1) % 10})`}
                className={`flex w-[4.6rem] shrink-0 flex-col items-center rounded-xl py-1.5 text-[11px] transition ${active ? 'bg-white/25' : 'hover:bg-white/15'}`}
              >
                <span className="text-xl leading-none">{g.icon}</span>
                <span className="mt-1">{g.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
