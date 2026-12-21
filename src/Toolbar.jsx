import { useEffect, useRef } from 'react'
import { ERAS, ERA_USES, GROUPS, TOOL_BY_ID, VARIANTS } from './city/constants'

const chip = 'flex-1 rounded-lg bg-white/15 px-2 py-1 text-xs hover:bg-white/25 disabled:opacity-30'

function Slider({ label, value, min, max, onChange, unit = 'm' }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between text-white/70">
        {label}
        <span className="tabular-nums text-white">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-sky-400"
      />
    </label>
  )
}

// Menú vertical: grupos que se despliegan con sus herramientas y opciones
export default function Toolbar({ tool, setTool, options, setOptions, canUndo, canRedo, onUndo, onRedo, extra }) {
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
    <div className="flex min-h-0 flex-1 flex-col border-t border-white/15">
      <div className="flex shrink-0 gap-2 px-4 py-2">
        <button className={chip} onClick={onUndo} disabled={!canUndo} title="Deshacer (⌘Z)">
          ↶ Deshacer
        </button>
        <button className={chip} onClick={onRedo} disabled={!canRedo} title="Rehacer (⇧⌘Z)">
          ↷ Rehacer
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {GROUPS.map((g) => {
          const open = group?.id === g.id
          return (
            <div key={g.id} className={`mb-1 rounded-xl ${open ? 'bg-white/10' : ''}`}>
              <button
                onClick={() => setTool(open && g.tools.length > 1 ? 'mirar' : last.current[g.id] || g.tools[0])}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${
                  open ? 'font-semibold' : 'hover:bg-white/10'
                } ${open && g.tools.length === 1 ? 'bg-sky-500/80' : ''}`}
              >
                <span className="w-6 text-center text-lg leading-none">{g.icon}</span>
                <span className="flex-1">{g.label}</span>
                {g.tools.length > 1 && <span className="text-xs text-white/50">{open ? '▴' : '▾'}</span>}
              </button>

              {open && (
                <div className="px-2 pb-2">
                  {g.tools.length > 1 && (
                    <div className="grid grid-cols-3 gap-1">
                      {g.tools.map((id) => {
                        const t = TOOL_BY_ID[id]
                        return (
                          <button
                            key={id}
                            title={t.label}
                            onClick={() => setTool(id)}
                            className={`flex flex-col items-center rounded-lg px-1 py-1.5 text-[11px] leading-tight transition ${
                              tool === id ? 'bg-sky-500/80' : 'hover:bg-white/15'
                            }`}
                          >
                            <span className="text-lg leading-none">{t.icon}</span>
                            <span className="mt-1 text-center">{t.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <p className="mt-2 px-1 text-xs text-white/75">{current?.hint}</p>
                  {tool === 'cambiar' && extra}
                  {variants && (
                    <div className="mt-2 flex flex-wrap gap-1 px-1">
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
                  {ERA_USES.includes(current?.use) && (
                    <div className="mt-2 px-1">
                      <div className="text-[11px] uppercase tracking-wide text-white/50">Época</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {ERAS.map((e) => (
                          <button
                            key={e.id}
                            onClick={() => setOptions((o) => ({ ...o, era: e.id }))}
                            className={`rounded-full px-2.5 py-0.5 text-xs ${options.era === e.id ? 'bg-amber-500 text-white' : 'bg-white/15 hover:bg-white/25'}`}
                          >
                            {e.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mt-2 space-y-2 px-1">
                    {tool === 'manzanas' && <Slider label="Tamaño de manzana" value={options.blockSize} min={20} max={90} onChange={set('blockSize')} />}
                    {(tool === 'agua' || tool === 'montana') && <Slider label="Pincel" value={options.brushSize} min={10} max={300} onChange={set('brushSize')} />}
                    {tool === 'altura' && <Slider label="Cuánto" value={options.step} min={1} max={10} onChange={set('step')} />}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
