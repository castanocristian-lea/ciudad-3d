import { useEffect, useRef } from 'react'
import { GROUPS, TOOL_BY_ID, VARIANTS } from './city/constants'

const chip = 'rounded-md bg-white/15 px-2 py-0.5 text-xs hover:bg-white/25 disabled:opacity-30'

function Slider({ label, value, min, max, step = 1, onChange, unit = 'm' }) {
  return (
    <label className="flex items-center gap-2 text-xs">
      <span className="text-white/70">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-28 accent-sky-400"
      />
      <span className="w-10 tabular-nums">
        {value}
        {unit}
      </span>
    </label>
  )
}

function ToolButton({ t, active, onClick, wide }) {
  return (
    <button
      title={t.label}
      onClick={onClick}
      className={`flex ${wide ? 'w-[74px]' : 'w-[66px]'} flex-col items-center rounded-xl px-1 py-1.5 text-[11px] leading-tight transition ${
        active ? 'bg-sky-500/80' : 'hover:bg-white/15'
      }`}
    >
      <span className="text-lg leading-none">{t.icon}</span>
      <span className="mt-1">{t.label}</span>
    </button>
  )
}

// Menú de abajo: grupos, y arriba las herramientas del grupo elegido
export default function Toolbar({ tool, setTool, options, setOptions, canUndo, canRedo, onUndo, onRedo }) {
  const current = TOOL_BY_ID[tool]
  const group = GROUPS.find((g) => g.tools.includes(tool))
  const last = useRef({})
  useEffect(() => {
    if (group) last.current[group.id] = tool
  }, [tool, group])
  const set = (k) => (v) => setOptions((o) => ({ ...o, [k]: v }))
  const variants = current?.variantKey ? VARIANTS[current.variantKey] : null
  const chosen = variants ? options.variants[current.variantKey] : null

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      <div className="flex max-w-4xl flex-wrap items-center justify-center gap-3 rounded-xl bg-black/50 px-3 py-2 text-white backdrop-blur">
        <span className="text-xs text-white/85">{current?.hint}</span>
        {variants && (
          <div className="flex flex-wrap gap-1">
            {variants.map((v) => (
              <button
                key={v.id}
                onClick={() => setOptions((o) => ({ ...o, variants: { ...o.variants, [current.variantKey]: v.id } }))}
                className={`rounded-full px-2.5 py-0.5 text-xs ${chosen === v.id ? 'bg-sky-500 text-white' : 'bg-white/15 hover:bg-white/25'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
        {tool === 'manzanas' && <Slider label="Tamaño de manzana" value={options.blockSize} min={20} max={90} onChange={set('blockSize')} />}
        {(tool === 'agua' || tool === 'montana') && <Slider label="Pincel" value={options.brushSize} min={10} max={300} onChange={set('brushSize')} />}
        {tool === 'altura' && <Slider label="Cuánto" value={options.step} min={1} max={10} onChange={set('step')} />}
      </div>

      {group && group.tools.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-black/45 p-1.5 text-white shadow-lg backdrop-blur">
          {group.tools.map((id) => (
            <ToolButton key={id} t={TOOL_BY_ID[id]} active={tool === id} onClick={() => setTool(id)} />
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 rounded-2xl bg-black/55 p-1.5 text-white shadow-xl backdrop-blur">
        {GROUPS.map((g) => (
          <ToolButton key={g.id} t={g} wide active={group?.id === g.id} onClick={() => setTool(last.current[g.id] || g.tools[0])} />
        ))}
        <div className="mx-1 h-9 w-px bg-white/20" />
        <div className="flex flex-col gap-1">
          <button className={chip} onClick={onUndo} disabled={!canUndo} title="Deshacer (⌘Z)">
            ↶ Deshacer
          </button>
          <button className={chip} onClick={onRedo} disabled={!canRedo} title="Rehacer (⇧⌘Z)">
            ↷ Rehacer
          </button>
        </div>
      </div>
    </div>
  )
}
