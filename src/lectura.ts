// Interpreta las capturas de «Replicar equipo» de Pokémon Champions, sin depender del navegador
import { D, NAT, completar, metaDe, nombre, stat, type Mon } from './motor.ts'

export interface Caja { x: number; y: number; w: number; h: number }
/** Lo leído en una tarjeta: textos tal cual, con sus posibles erratas */
export interface Leido { nombre: string; hab: string; obj: string; movs: string[]; st?: string[]; sp?: string[] }

/* ---------- dónde está cada dato, en proporción a la tarjeta ---------- */
export const ZONAS = { nombre: [.105, .02, .315, .23], hab: [.118, .28, .44, .2], obj: [.118, .53, .44, .21], movs: [.154, .394, .625, .865].map(y => [.662, y - .11, .31, .22]) }
const FILAS = [.365, .606, .846]
export const ZONAS_ST = [.29, .762].flatMap(x => FILAS.map(y => [x, y - .1, .071, .2])), ZONAS_SP = [.425, .894].flatMap(x => FILAS.map(y => [x, y - .1, .055, .2]))

/** Las seis tarjetas moradas (de izquierda a derecha y de arriba abajo) y qué pestaña está abierta */
export function tarjetas(px: Uint8ClampedArray, ancho: number, alto: number): { cajas: Caja[]; pestana: 'movs' | 'stats' } | null {
  const s = Math.max(1, Math.round(ancho / 640)), W = Math.floor(ancho / s), H = Math.floor(alto / s), m = new Uint8Array(W * H)
  const verdes: [number, number][] = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * s * ancho + x * s) * 4, r = px[i], g = px[i + 1], b = px[i + 2]
    if (b > 130 && b - g > 40 && b - r > 25 && r < 165) m[y * W + x] = 1
    if (g > 180 && b < 90 && r > 130 && g - r > 15) verdes.push([x, y])
  }
  const cajas: Caja[] = []
  for (let i = 0; i < m.length; i++) if (m[i]) {
    let x0 = W, x1 = 0, y0 = H, y1 = 0
    const cola = [i]
    m[i] = 0
    while (cola.length) { const j = cola.pop()!, x = j % W, y = (j - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (m[k]) { m[k] = 0; cola.push(k) } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1
    if (w > W * .2 && w / h > 3.2 && w / h < 4.8) cajas.push({ x: x0 * s, y: y0 * s, w: w * s, h: h * s })
  }
  if (!cajas.length || cajas.length > 6) return null
  cajas.sort((a, b) => Math.abs(a.y - b.y) > a.h / 2 ? a.y - b.y : a.x - b.x)
  const centro = (Math.min(...cajas.map(c => c.x)) + Math.max(...cajas.map(c => c.x + c.w))) / 2 / s, encima = verdes.filter(([, y]) => y * s < cajas[0].y)
  if (!encima.length) return null
  return { cajas, pestana: encima.reduce((a, [x]) => a + x, 0) / encima.length < centro ? 'movs' : 'stats' }
}

/* ---------- comparar lo leído con los nombres reales ---------- */
const letras = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
export function parecido(a: string, b: string) {
  a = letras(a); b = letras(b)
  if (!a || !b) return 0
  let f = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(f[j] + 1, n[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); f = n }
  return 1 - f[b.length] / Math.max(a.length, b.length)
}
function mejor(txt: string, ids: string[], o: Record<string, { n: string; e: string }>) {
  let r = { id: '', s: 0 }
  for (const id of ids) { const s = Math.max(parecido(txt, o[id].n), parecido(txt, o[id].e)); if (s > r.s) r = { id, s } }
  return r.s >= .6 ? r : { id: '', s: 0 }
}

/** La naturaleza y los puntos que explican los números de la captura; coste = cuántos números no cuadran */
export function deducir(id: string, st: string[], sp: string[]) {
  let mejor = { na: 'Serious', sp: [0, 0, 0, 0, 0, 0], coste: 99 }
  const nSt = st.map(x => x === '' ? NaN : +x), nSp = sp.map(x => x === '' ? NaN : +x)
  for (const na of Object.keys(NAT)) {
    let coste = 0
    const r = nSt.map((v, i) => {
      let c = { k: 0, c: 9 }
      for (let k = 0; k <= 32; k++) { const x = +(stat({ id, na, sp: Array(6).fill(k) } as unknown as Mon, i) !== v) + +(k !== nSp[i]); if (x < c.c) c = { k, c: x } }
      coste += c.c
      return c.k
    })
    const t = r.reduce((a, b) => a + b, 0)
    if (t > 66) coste += 3
    else if (t < 66) coste += .1 // lo normal es repartir los 66
    if (coste < mejor.coste) mejor = { na, sp: r, coste }
  }
  return mejor
}

export function interpretar(l: Leido): { m: Mon | null; dudas: string[] } {
  const dudas: string[] = [], hab = mejor(l.hab, Object.keys(D.habs), D.habs).id, obj = mejor(l.obj, Object.keys(D.objs), D.objs).id, movs = l.movs.map(t => mejor(t, Object.keys(D.movs), D.movs).id)
  // puede llevar mote: la especie sale de juntar nombre, habilidad, movimientos, objeto y estadísticas
  let base = '', punt = 0, sim = 0
  for (const [id, p] of Object.entries(D.pokes)) {
    if (p.base) continue
    const s = Math.max(parecido(l.nombre, p.n), parecido(l.nombre, p.n.split('-')[0])), mega = D.objs[obj]?.mega && Object.values(D.pokes).some(x => x.base === id && x.obj === obj)
    let v = 3 * s + +p.ab.includes(hab) + .5 * movs.filter(x => p.mv.includes(x)).length + (mega ? 2 : 0)
    if (l.st && l.sp && v > 2) v += Math.max(0, 2 - .5 * deducir(id, l.st, l.sp).coste)
    if (v > punt + 1e-9) { base = id; punt = v; sim = s }
  }
  if (punt < 3) return { m: null, dudas: [`No reconozco al Pokémon que he leído como «${l.nombre || '?'}».`] }
  const p = D.pokes[base], id = Object.keys(D.pokes).find(k => D.pokes[k].base === base && D.pokes[k].obj === obj) ?? base, n = nombre(id)
  if (sim < .6) dudas.push(`«${l.nombre}» parece un mote: creo que es ${n}. Compruébalo.`)
  if (!obj) dudas.push(l.obj.trim() ? `${n}: no reconozco el objeto «${l.obj.trim()}».` : `${n}: no he visto ningún objeto.`)
  const ab = mejor(l.hab, p.ab, D.habs).id, mv = l.movs.map(t => mejor(t, p.mv, D.movs).id)
  if (!ab) dudas.push(`${n}: no reconozco la habilidad «${l.hab.trim()}».`)
  mv.forEach((x, i) => { if (!x) dudas.push(`${n}: no reconozco el movimiento ${i + 1}${l.movs[i].trim() && ` («${l.movs[i].trim()}»)`}.`) })
  const m = { id, it: obj, ab: id !== base ? D.pokes[id].ab[0] : ab || p.ab[0], na: metaDe(id)?.v[0]?.[0] ?? 'Serious', mv: [...new Set(mv.filter(Boolean))] }
  if (!l.st || !l.sp) return { m: completar(m), dudas }
  const d = deducir(base, l.st, l.sp)
  if (d.coste >= 1) dudas.push(`${n}: ${d.coste >= 4 ? 'los números no cuadran. Repasa puntos y naturaleza' : `un número no se leía bien y lo he deducido de los demás. Repasa sus puntos`}.`)
  return { m: { ...m, na: d.na, sp: d.sp }, dudas }
}
