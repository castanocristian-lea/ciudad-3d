import { useEffect, useState } from 'react'
import { crowd } from './city/People'

// Boletos (29/12): caminando con una persona junto a una máquina (layout.ticketMachines) aparece "T: comprar boleto";
// adentro del tranvía/tren, riderStep manda el evento 'ciudad-boleto'. Compra simbólica → doc.purchases.
// Precios inventados en Kč.
const TICKETS = [
  { id: 'simple', label: 'Boleto simple (30 min)', price: 40 },
  { id: 'hora', label: 'Boleto 90 min', price: 50 },
  { id: 'dia', label: 'Pase de 24 horas', price: 120 },
  { id: 'semana', label: 'Pase de 7 días', price: 330 },
]

export default function TicketMachines({ layout, walking, getDoc, setDoc }) {
  const [near, setNear] = useState(false)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  useEffect(() => {
    const list = layout?.ticketMachines || []
    if (!walking || !list.length) return setNear(false)
    const iv = setInterval(() => {
      const m = crowd.me
      setNear(!!m && list.some((q) => Math.hypot(q.x - m.x, q.z - m.z) < 1.8 && Math.abs((m.y ?? q.y) - q.y) < 2.5))
    }, 250)
    return () => clearInterval(iv)
  }, [layout, walking])
  useEffect(() => {
    const k = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
      if (e.code === 'KeyT' && near) setOpen((o) => !o)
      if (e.key === 'Escape') setOpen(false)
    }
    const ev = () => setOpen(true)
    window.addEventListener('keydown', k)
    window.addEventListener('ciudad-boleto', ev)
    return () => {
      window.removeEventListener('keydown', k)
      window.removeEventListener('ciudad-boleto', ev)
    }
  }, [near])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])
  const buy = (t) => {
    const d = getDoc()
    if (d) setDoc({ ...d, purchases: [...(d.purchases || []), { t: Date.now(), kind: 'boleto', what: t.label, price: t.price }] })
    setOpen(false)
    setToast(`🎫 ${t.label} · ${t.price} Kč — ¡buen viaje!`)
  }
  return (
    <>
      {near && !open && <div className="pointer-events-none absolute left-1/2 top-40 z-30 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-sm text-white">🎫 T: comprar boleto</div>}
      {open && (
        <div className="pointer-events-auto absolute right-4 top-20 z-30 w-72 rounded-2xl bg-[#f2c318] p-4 text-sm text-slate-900 shadow-2xl">
          <div className="mb-2 text-base font-bold">🎫 Boletos · Transportes Nacionales Govinda</div>
          {TICKETS.map((t) => (
            <button key={t.id} onClick={() => buy(t)} className="mb-1 flex w-full justify-between rounded-lg bg-white/80 px-3 py-1.5 hover:bg-white">
              <span>{t.label}</span>
              <b>{t.price} Kč</b>
            </button>
          ))}
          <button onClick={() => setOpen(false)} className="mt-1 w-full rounded-full bg-black/15 py-1">Cancelar</button>
        </div>
      )}
      {toast && <div className="pointer-events-none absolute left-1/2 top-28 z-30 -translate-x-1/2 rounded-full bg-black/75 px-4 py-1.5 text-sm text-white shadow-xl">{toast}</div>}
    </>
  )
}
