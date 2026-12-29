import { useEffect, useRef, useState } from 'react'
import { live } from './city/Traffic'

// Auto Malá (29/12): manejando, al pasar por el menú de un Malá Argenta grande (layout.driveThrus) se abre el pedido;
// en la ventanilla se retira. Compra simbólica: queda en doc.purchases (base del sistema de compra-venta).
// Precios inventados en coronas (Kč) a partir de las ofertas del local.
const MENU = [
  { id: 'carne', label: 'Empanada de carne', price: 75 },
  { id: 'pollo', label: 'Empanada de pollo', price: 75 },
  { id: 'jyq', label: 'Empanada jamón y queso', price: 75 },
  { id: 'humita', label: 'Empanada de humita', price: 75 },
  { id: 'seis', label: '6 empanadas surtidas', price: 399 },
  { id: 'menu', label: 'Menú del mediodía', price: 199 },
  { id: 'alfajor', label: 'Alfajor', price: 45 },
  { id: 'bebida', label: 'Bebida', price: 49 },
]
const NEAR_MENU = 5
const NEAR_WIN = 4.5

export default function DriveThru({ layout, getDoc, setDoc }) {
  const [at, setAt] = useState(null) // { dt, where: 'menu' | 'win' }
  const [cart, setCart] = useState({})
  const [order, setOrder] = useState(null) // { id, items, total }
  const [toast, setToast] = useState(null)
  const orderRef = useRef(null)
  orderRef.current = order
  useEffect(() => {
    const list = layout?.driveThrus || []
    if (!list.length) return
    const iv = setInterval(() => {
      const pl = live.player
      if (!pl) return
      let hit = null
      for (const dt of list) {
        if (Math.hypot(pl.x - dt.win.x, pl.z - dt.win.z) < NEAR_WIN && orderRef.current?.id === dt.id) hit = { dt, where: 'win' }
        else if (Math.hypot(pl.x - dt.menu.x, pl.z - dt.menu.z) < NEAR_MENU && !orderRef.current) hit = { dt, where: 'menu' }
      }
      setAt((o) => (o?.dt === hit?.dt && o?.where === hit?.where ? o : hit))
    }, 250)
    return () => clearInterval(iv)
  }, [layout])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(t)
  }, [toast])
  const total = MENU.reduce((s, m) => s + (cart[m.id] || 0) * m.price, 0)
  const add = (id, n) => setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + n) }))
  const box = 'pointer-events-auto absolute right-4 top-20 z-30 w-80 rounded-2xl bg-white/95 p-4 text-sm text-slate-800 shadow-2xl'
  return (
    <>
      {at?.where === 'menu' && (
        <div className={box}>
          <div className="mb-1 text-base font-bold text-sky-600">🚗 Auto Malá · {at.dt.name}</div>
          <div className="mb-2 text-xs text-slate-500">🎤 “¡Hola! ¿Qué vas a llevar?”</div>
          {MENU.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-0.5">
              <span>{m.label} <span className="text-slate-400">{m.price} Kč</span></span>
              <span className="flex items-center gap-1">
                <button onClick={() => add(m.id, -1)} className="h-6 w-6 rounded-full bg-slate-200">−</button>
                <span className="w-5 text-center tabular-nums">{cart[m.id] || 0}</span>
                <button onClick={() => add(m.id, 1)} className="h-6 w-6 rounded-full bg-sky-500 text-white">+</button>
              </span>
            </div>
          ))}
          <button
            disabled={!total}
            onClick={() => {
              const items = MENU.filter((m) => cart[m.id]).map((m) => ({ label: m.label, n: cart[m.id], price: m.price }))
              setOrder({ id: at.dt.id, name: at.dt.name, items, total })
              setCart({})
              setToast('Pedido hecho: seguí hasta la ventanilla “RETIRÁ AQUÍ”')
            }}
            className="mt-3 w-full rounded-full bg-sky-500 py-1.5 font-semibold text-white disabled:opacity-40"
          >
            Pedir · {total} Kč
          </button>
        </div>
      )}
      {at?.where === 'win' && order && (
        <div className={box}>
          <div className="mb-2 text-base font-bold text-sky-600">🪟 Ventanilla · {order.name}</div>
          {order.items.map((i) => (
            <div key={i.label}>{i.n} × {i.label}</div>
          ))}
          <button
            onClick={() => {
              const d = getDoc()
              if (d) setDoc({ ...d, purchases: [...(d.purchases || []), { t: Date.now(), kind: 'comida', place: order.id, what: order.items.map((i) => `${i.n} × ${i.label}`).join(', '), price: order.total }] })
              setToast('¡Gracias por elegir Malá Argenta! Que lo disfrutes 🥟')
              setOrder(null)
            }}
            className="mt-3 w-full rounded-full bg-emerald-500 py-1.5 font-semibold text-white"
          >
            Pagar y retirar · {order.total} Kč
          </button>
        </div>
      )}
      {toast && <div className="pointer-events-none absolute left-1/2 top-28 z-30 -translate-x-1/2 rounded-full bg-black/75 px-4 py-1.5 text-sm text-white shadow-xl">{toast}</div>}
    </>
  )
}
