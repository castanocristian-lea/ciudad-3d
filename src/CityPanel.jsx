import { useState } from 'react'
import { createPortal } from 'react-dom'
import BackupBar from './BackupBar'

const btn = 'rounded-lg bg-white/15 px-3 py-1.5 text-sm hover:bg-white/25 disabled:opacity-40'
const input =
  'w-full rounded-lg bg-white/90 px-3 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-400'

export default function CityPanel({ cities, current, night, time, onCreate, onOpen, onRename, onDelete, onToggleNight, onCollapse, showNames, onToggleNames, onReset, doc, onImport, onSmart }) {
  const [confirmReset, setConfirmReset] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [mode, setMode] = useState('vacia')
  const [renaming, setRenaming] = useState(false)
  const [renameText, setRenameText] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [showList, setShowList] = useState(false)

  const submitCreate = (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    onCreate(newName, mode)
    setNewName('')
    setCreating(false)
  }

  const submitRename = (e) => {
    e.preventDefault()
    onRename(current.id, renameText)
    setRenaming(false)
  }

  return (
    <div className="shrink-0 p-4">
      {/* Ciudad actual */}
      {renaming ? (
        <form onSubmit={submitRename} className="flex gap-2">
          <input
            autoFocus
            className={input}
            value={renameText}
            onChange={(e) => setRenameText(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setRenaming(false)}
            maxLength={40}
          />
          <button className={btn} type="submit">OK</button>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-lg font-semibold leading-tight">{current?.name}</h1>
          <button
            title="Cambiar nombre"
            className="rounded px-1 text-white/60 hover:text-white"
            onClick={() => {
              setRenameText(current.name)
              setRenaming(true)
            }}
          >
            ✏️
          </button>
          <button title="Esconder el menú" className="rounded px-1 text-white/60 hover:text-white" onClick={onCollapse}>
            ⟨⟨
          </button>
        </div>
      )}

      {/* Crear */}
      {creating ? (
        <form onSubmit={submitCreate} className="mt-3 space-y-2">
          <input
            autoFocus
            className={input}
            placeholder="Nombre de la nueva ciudad"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setCreating(false)}
            maxLength={40}
          />
          <div className="flex gap-3 text-xs">
            {[
              ['vacia', 'Vacía'],
              ['armada', 'Ya armada'],
            ].map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-1">
                <input type="radio" name="modo" checked={mode === v} onChange={() => setMode(v)} className="accent-sky-400" />
                {l}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button className={`${btn} bg-sky-500/80 hover:bg-sky-500`} type="submit" disabled={!newName.trim()}>
              Crear y guardar
            </button>
            <button className={btn} type="button" onClick={() => setCreating(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={btn} onClick={() => setCreating(true)}>+ Nueva ciudad</button>
          <button className={btn} onClick={onToggleNight}>{time === 'dia' ? '☀️ Día' : time === 'atardecer' ? '🌅 Atardecer' : '🌙 Noche'}</button>
          <button className={btn} onClick={onToggleNames} title={showNames ? 'Ocultar los nombres' : 'Mostrar los nombres'}>
            {showNames ? '🏷️ Nombres' : '🚫 Nombres'}
          </button>
          {onSmart && (
            <button
              className={`${btn} ${doc?.smart ? '!bg-emerald-600 !text-white' : ''}`}
              onClick={onSmart}
              title="La ciudad decide sola mano única o doble mano, Pare / Ceda el paso en los cruces en T, velocidad máxima en avenidas y Escuela junto a los colegios (los semáforos y sendas de los cruces ya salen solos). Se rehace al abrir y al trazar calles."
            >
              🚦 Señalización inteligente {doc?.smart ? '✓' : ''}
            </button>
          )}
          {onReset && (
            <button className={btn} onClick={() => setConfirmReset(true)} title="Borrar todo y dejar la ciudad vacía">
              🧹 Vaciar
            </button>
          )}
        </div>
      )}
      {!creating && !renaming && onImport && <BackupBar doc={doc} name={current?.name} onImport={onImport} />}
      {/* En un portal: el panel tiene blur y dentro de él "fixed" quedaría encerrado */}
      {confirmReset &&
        createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55" onClick={() => setConfirmReset(false)}>
          <div className="w-[22rem] rounded-2xl bg-slate-900/95 p-5 text-white shadow-2xl ring-1 ring-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="text-base font-semibold">¿Vaciar {current?.name || 'la ciudad'}?</div>
            <p className="mt-2 text-sm text-white/75">
              Se borra todo: calles, manzanas, locales, monumentos, agua y montañas. Queda el terreno plano y vacío, con el mismo nombre.
            </p>
            <p className="mt-2 text-xs text-white/55">Si te arrepentís, ⌘Z lo deshace (mientras no recargues la página).</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className={btn} autoFocus onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
              <button
                className={`${btn} bg-red-500/85 hover:bg-red-500`}
                onClick={() => {
                  setConfirmReset(false)
                  onReset()
                }}
              >
                Sí, vaciar
              </button>
            </div>
          </div>
        </div>,
          document.body,
        )}

      {/* Lista de ciudades guardadas */}
      <button
        className="mt-4 flex w-full items-center justify-between text-left text-sm text-white/80 hover:text-white"
        onClick={() => setShowList((s) => !s)}
      >
        <span>Mis ciudades ({cities.length})</span>
        <span>{showList ? '▴' : '▾'}</span>
      </button>
      {showList && (
        <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
          {cities.map((c) => (
            <li
              key={c.id}
              className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm ${
                c.id === current?.id ? 'bg-sky-500/30' : 'hover:bg-white/10'
              }`}
            >
              {confirmDelete === c.id ? (
                <>
                  <span className="text-xs">¿Borrar “{c.name}”?</span>
                  <span className="flex gap-1">
                    <button
                      className="rounded bg-red-500/80 px-2 text-xs hover:bg-red-500"
                      onClick={() => {
                        onDelete(c.id)
                        setConfirmDelete(null)
                      }}
                    >
                      Sí
                    </button>
                    <button className="rounded bg-white/20 px-2 text-xs" onClick={() => setConfirmDelete(null)}>
                      No
                    </button>
                  </span>
                </>
              ) : (
                <>
                  <button className="flex-1 truncate text-left" onClick={() => onOpen(c.id)}>
                    {c.name}
                  </button>
                  {cities.length > 1 && (
                    <button
                      title="Borrar"
                      className="text-white/40 hover:text-red-300"
                      onClick={() => setConfirmDelete(c.id)}
                    >
                      🗑
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
