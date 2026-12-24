// Exportar / importar la ciudad como JSON (los arreglos del terreno van en base64) y respaldo automático
// cada 30 minutos en un mismo archivo de la compu (File System Access de Chrome: se elige una vez y se pisa siempre).
import { del, get, set } from 'idb-keyval'

const TA = { f32: Float32Array, u8: Uint8Array, i16: Int16Array, f64: Float64Array }
const taName = (v) => (v instanceof Float32Array ? 'f32' : v instanceof Uint8Array ? 'u8' : v instanceof Int16Array ? 'i16' : v instanceof Float64Array ? 'f64' : null)

const toB64 = (u8) => {
  let s = ''
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromB64 = (b) => {
  const s = atob(b)
  const u8 = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i)
  return u8
}

export function docToJson(doc, name) {
  const plain = {}
  for (const [k, v] of Object.entries(doc)) {
    if (k.startsWith('__')) continue // caches
    const t = taName(v)
    plain[k] = t ? { __ta: t, b64: toB64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) } : v
  }
  return JSON.stringify({ app: 'ciudad-3d', v: 1, name, savedAt: new Date().toISOString(), doc: plain })
}

export function jsonToDoc(text) {
  const data = JSON.parse(text)
  const src = data.app === 'ciudad-3d' ? data.doc : data
  if (!src || !src.nodes || !src.terrain) throw new Error('El archivo no es una ciudad')
  const doc = {}
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && v.__ta && TA[v.__ta]) {
      const u8 = fromB64(v.b64)
      doc[k] = new TA[v.__ta](u8.buffer, 0, u8.byteLength / TA[v.__ta].BYTES_PER_ELEMENT)
    } else doc[k] = v
  }
  return { doc, name: data.name }
}

const fileName = (name) => `${(name || 'ciudad').replace(/[^\wáéíóúñÁÉÍÓÚÑ -]/g, '').trim() || 'ciudad'}.json`

export function downloadJson(doc, name) {
  const blob = new Blob([docToJson(doc, name)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName(name)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

export function pickJson() {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input')
    inp.type = 'file'
    inp.accept = 'application/json,.json'
    inp.onchange = async () => {
      const f = inp.files?.[0]
      if (!f) return resolve(null)
      try {
        resolve(jsonToDoc(await f.text()))
      } catch (e) {
        reject(e)
      }
    }
    inp.click()
  })
}

// ---------- Respaldo automático ----------
const HANDLE_KEY = 'respaldo:archivo'
export const canAutoBackup = () => typeof window !== 'undefined' && 'showSaveFilePicker' in window

export async function chooseBackupFile(name) {
  const h = await window.showSaveFilePicker({ suggestedName: fileName(name), types: [{ description: 'Ciudad (JSON)', accept: { 'application/json': ['.json'] } }] })
  await set(HANDLE_KEY, h)
  return h
}
export const getBackupHandle = () => get(HANDLE_KEY).catch(() => null)
export const forgetBackupFile = () => del(HANDLE_KEY)

// 'granted' = puede escribir; 'prompt' = hay que tocar un botón para volver a dar permiso (después de recargar)
export async function backupState(h) {
  if (!h) return 'none'
  try {
    return await h.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'none'
  }
}
export async function regrant(h) {
  return (await h.requestPermission({ mode: 'readwrite' })) === 'granted'
}
export async function writeBackup(h, doc, name) {
  const w = await h.createWritable()
  await w.write(docToJson(doc, name))
  await w.close()
}
