import { useEffect, useRef, useState } from 'react'
import { backupState, canAutoBackup, chooseBackupFile, downloadJson, getBackupHandle, pickJson, regrant, writeBackup } from './storage/backup'

const btn = 'rounded-lg bg-white/15 px-3 py-1.5 text-sm hover:bg-white/25 disabled:opacity-40'
const EVERY = 30 * 60 * 1000

// Exportar / importar JSON y respaldo automático cada 30 min en un archivo de la compu (se pisa el anterior)
export default function BackupBar({ doc, name, onImport }) {
  const [handle, setHandle] = useState(null)
  const [perm, setPerm] = useState('none')
  const [last, setLast] = useState(null)
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState(null)
  const docRef = useRef(doc)
  docRef.current = doc
  const nameRef = useRef(name)
  nameRef.current = name

  useEffect(() => {
    getBackupHandle().then(async (h) => {
      if (!h) return
      setHandle(h)
      setPerm(await backupState(h))
    })
  }, [])

  const save = async (h = handle) => {
    if (!h || !docRef.current) return
    try {
      await writeBackup(h, docRef.current, nameRef.current)
      setLast(new Date())
      setMsg('')
    } catch (e) {
      setPerm(await backupState(h))
      setMsg('No se pudo escribir el respaldo: tocá Reactivar.')
    }
  }

  useEffect(() => {
    if (perm !== 'granted' || !handle) return
    const t = setInterval(() => save(handle), EVERY)
    return () => clearInterval(t)
  }, [perm, handle])

  const hhmm = (d) => d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="mt-2 border-t border-white/10 pt-2">
      <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={!doc} onClick={() => downloadJson(doc, name)} title="Bajar la ciudad entera a un archivo .json">
          ⬇️ Exportar JSON
        </button>
        <button
          className={btn}
          onClick={async () => {
            try {
              const r = await pickJson()
              if (r) setPending(r)
            } catch (e) {
              setMsg('Ese archivo no es una ciudad.')
            }
          }}
          title="Cargar una ciudad desde un archivo .json"
        >
          ⬆️ Importar JSON
        </button>
      </div>
      {pending && (
        <div className="mt-2 rounded-lg bg-black/30 p-2 text-xs">
          <div className="mb-1.5">¿Reemplazar {name || 'esta ciudad'} por la del archivo{pending.name ? ` (${pending.name})` : ''}? Se deshace con ⌘Z.</div>
          <div className="flex gap-2">
            <button
              className="rounded-lg bg-amber-500 px-3 py-1 text-black"
              onClick={() => {
                onImport(pending.doc)
                setPending(null)
                setMsg('Ciudad importada.')
              }}
            >
              Reemplazar
            </button>
            <button className={btn} onClick={() => setPending(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {canAutoBackup() && (
        <div className="mt-2 text-xs text-white/70">
          {!handle && (
            <button
              className={btn}
              onClick={async () => {
                try {
                  const h = await chooseBackupFile(name)
                  setHandle(h)
                  setPerm('granted')
                  await save(h)
                } catch {
                  /* canceló */
                }
              }}
              title="Elegís una vez dónde guardarlo; cada 30 minutos se pisa ese mismo archivo"
            >
              💾 Respaldo automático cada 30 min
            </button>
          )}
          {handle && perm !== 'granted' && (
            <button
              className={btn}
              onClick={async () => {
                if (await regrant(handle)) {
                  setPerm('granted')
                  await save(handle)
                }
              }}
            >
              💾 Reactivar respaldo ({handle.name})
            </button>
          )}
          {handle && perm === 'granted' && (
            <div className="flex items-center gap-2">
              <span>💾 {handle.name} · cada 30 min{last ? ` · último ${hhmm(last)}` : ''}</span>
              <button className="underline hover:text-white" onClick={() => save()}>
                guardar ahora
              </button>
            </div>
          )}
        </div>
      )}
      {msg && <div className="mt-1 text-xs text-amber-300">{msg}</div>}
    </div>
  )
}
