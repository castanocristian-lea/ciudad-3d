import { useState } from 'react'

// Entrada con PIN para el link público (provisorio: no es seguridad real, solo frena a quien entra de casualidad).
// En la compu (npm run dev) no se pide.
const PIN = '4231'
const KEY = 'ciudad3d.pin'

export default function PinGate({ children }) {
  const [ok, setOk] = useState(() => import.meta.env.DEV || localStorage.getItem(KEY) === PIN)
  const [val, setVal] = useState('')
  const [bad, setBad] = useState(false)
  if (ok) return children
  const submit = (e) => {
    e.preventDefault()
    if (val === PIN) {
      localStorage.setItem(KEY, PIN)
      setOk(true)
    } else {
      setBad(true)
      setVal('')
    }
  }
  return (
    <div className="flex h-screen items-center justify-center bg-slate-900 text-white">
      <form onSubmit={submit} className="w-72 rounded-2xl bg-white/10 p-6 text-center shadow-xl">
        <div className="mb-1 text-3xl">🏙️</div>
        <div className="mb-4 text-lg font-semibold">Ciudad 3D</div>
        <input
          autoFocus
          inputMode="numeric"
          type="password"
          maxLength={8}
          value={val}
          onChange={(e) => (setVal(e.target.value.replace(/\D/g, '')), setBad(false))}
          placeholder="PIN"
          className="w-full rounded-lg bg-white/90 px-3 py-2 text-center text-lg tracking-[0.5em] text-slate-900 outline-none focus:ring-2 focus:ring-sky-400"
        />
        {bad && <div className="mt-2 text-sm text-rose-300">PIN incorrecto</div>}
        <button className="mt-4 w-full rounded-lg bg-sky-500 py-2 font-medium hover:bg-sky-400" type="submit">
          Entrar
        </button>
      </form>
    </div>
  )
}
