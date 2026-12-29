// Cálculos de la app. El daño sale siempre de la calculadora de Smogon.
import { Field, Generations, Move, Pokemon, calculate, toID } from './smogon-calc.js'

const gen = Generations.get(0)

/* ---------- tipos ---------- */
export interface Mon { id: string; it: string; ab: string; na: string; mv: string[]; sp: number[] }
export interface Lado { afin: boolean; refuerzo: boolean; intim: boolean; reflejo: boolean; pantalla: boolean; gastado: boolean }
export interface Env { yo: Lado; el: Lado; raro: boolean; clima: string; campo: string }
export type Pares = [string, number][]
interface Meta { id: string; u: number; it: Pares; ab: Pares; mv: Pares; co: Record<string, number>; v: [string, number[], number][]; est: boolean; lad?: { pos: number; it: Pares; mv: Pares } }
export interface EquipoReal { puesto: number; de: number; torneo: string; fecha: string; p: Omit<Mon, 'sp'>[] }
export interface Datos {
  fecha: string; reg: string; torneos: { n: number; equipos: number; desde: string; hasta: string }; smogon: { mes: string; reg: string }; ladder: { fecha: string } | null
  pokes: Record<string, { n: string; c: string; img: string; t: string[]; b: number[]; ab: string[]; mv: string[]; base?: string; obj?: string }>
  movs: Record<string, { n: string; e: string; t: string; c: 'P' | 'S'; p: number; pr?: number; d: string }>
  objs: Record<string, { n: string; e: string; s?: string; mega?: 1; d: string }>
  habs: Record<string, { n: string; e: string; d: string }>
  meta: Meta[]; equipos: EquipoReal[]
  /** Reparto (percentiles 0 a 100) de las medidas de los equipos de torneo; lo calcula scripts/datos.mjs */
  nota: { duelos: number[]; parejas: number[] }
}
/** Un rival del meta con todas sus variantes habituales y el peso de cada una */
export interface Rival extends Meta { vs: { m: Mon; w: number }[] }
export interface Golpe { mv: string; uso: number; p: number; lo: number; hi: number }

export let D: Datos
export let RIVALES: Rival[] = []
const memo = new Map<string, { r: number[]; multi: boolean } | null>()

const LADO: Lado = { afin: false, refuerzo: false, intim: false, reflejo: false, pantalla: false, gastado: false }
export const ENV: Env = { yo: LADO, el: LADO, raro: false, clima: '', campo: '' }
export const STATS = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad']
export const TIPOS: Record<string, [string, string]> = { normal: ['Normal', '#a9adb5'], fire: ['Fuego', '#f5843c'], water: ['Agua', '#4f9ae8'], electric: ['Eléctrico', '#f4cf3d'], grass: ['Planta', '#5fbb58'], ice: ['Hielo', '#78d3cd'], fighting: ['Lucha', '#d8486b'], poison: ['Veneno', '#ac69cd'], ground: ['Tierra', '#dd7e4c'], flying: ['Volador', '#93abe4'], psychic: ['Psíquico', '#fa7480'], bug: ['Bicho', '#97c332'], rock: ['Roca', '#c9b98a'], ghost: ['Fantasma', '#6a74c0'], dragon: ['Dragón', '#3f7fd0'], dark: ['Siniestro', '#6d6b7c'], steel: ['Acero', '#6a9fae'], fairy: ['Hada', '#ee92e4'] }
/** Naturaleza: nombre, estadística que sube y que baja */
export const NAT: Record<string, [string, number, number]> = { Adamant: ['Firme', 1, 3], Lonely: ['Huraña', 1, 2], Naughty: ['Pícara', 1, 4], Brave: ['Audaz', 1, 5], Bold: ['Osada', 2, 1], Impish: ['Agitada', 2, 3], Lax: ['Floja', 2, 4], Relaxed: ['Plácida', 2, 5], Modest: ['Modesta', 3, 1], Mild: ['Afable', 3, 2], Rash: ['Alocada', 3, 4], Quiet: ['Mansa', 3, 5], Calm: ['Serena', 4, 1], Gentle: ['Amable', 4, 2], Careful: ['Cauta', 4, 3], Sassy: ['Grosera', 4, 5], Timid: ['Miedosa', 5, 1], Hasty: ['Activa', 5, 2], Jolly: ['Alegre', 5, 3], Naive: ['Ingenua', 5, 4], Serious: ['Seria', 0, 0] }

/** ¿Tiene sentido este reparto con esta naturaleza? La clasificatoria publica las dos cosas por separado */
export function casa(na: string, p: number[]) {
  const [, mas, menos] = NAT[na]
  if (mas === menos) return true
  if ((mas === 1 || mas === 3) && p[mas] < Math.max(8, p[4 - mas])) return false
  if ((menos === 1 || menos === 3) && p[menos] > 4) return false
  if (menos === 5 && p[5] > 8 || mas === 5 && p[5] < 8) return false
  return !(mas === 2 || mas === 4) || p[mas] >= 8 || p[0] >= 16
}

export function cargar(d: Datos) {
  D = d
  memo.clear()
  RIVALES = d.meta.map(m => {
    const its = m.it.filter((x, i) => i === 0 || (i < 3 && x[1] >= 8)), t = its.reduce((a, x) => a + x[1], 0)
    const vs = m.v.flatMap(([na, sp, w]) => (its.length ? its : [['', 1] as [string, number]]).map(([it, u]) => ({ m: { id: m.id, it, ab: m.ab[0]?.[0] ?? d.pokes[m.id].ab[0], na: NAT[na] ? na : 'Serious', mv: m.mv.slice(0, 4).map(x => x[0]), sp }, w: w * (t ? u / t : 1) })))
    const s = vs.reduce((a, x) => a + x.w, 0)
    return { ...m, vs: vs.map(x => ({ ...x, w: x.w / s })).sort((a, b) => b.w - a.w) }
  })
}
export const metaDe = (id: string) => RIVALES.find(r => r.id === id)

/* ---------- nombres ---------- */
const REGION: Record<string, string> = { Alola: 'de Alola', Hisui: 'de Hisui', Galar: 'de Galar', Paldea: 'de Paldea', F: '♀' }
export function nombre(id: string) {
  const n = D.pokes[id]?.n ?? id, m = n.match(/^(.+?)-Mega(?:-(\w))?$/)
  return m ? `Mega-${m[1].replace(/-(F|Curly|Eternal)$/, '')}${m[2] ? ' ' + m[2] : ''}` : n.replace(/-(Alola|Hisui|Galar|Paldea|F)\b/, (_, r) => ' ' + REGION[r]).replace('-Eternal', '')
}
export const especie = (id: string) => (D.pokes[id].base ? D.pokes[D.pokes[id].base!]?.n ?? D.pokes[id].n : D.pokes[id].n).split('-')[0]

/* ---------- estadísticas y velocidad ---------- */
export function stat(m: Mon, i: number) {
  const b = D.pokes[m.id].b[i] + m.sp[i]
  if (i === 0) return b + 75
  const [, mas, menos] = NAT[m.na]
  return Math.floor((b + 20) * (mas === menos ? 10 : i === mas ? 11 : i === menos ? 9 : 10) / 10)
}
export const libres = (m: Mon) => 66 - m.sp.reduce((a, b) => a + b, 0)
const CLIMA_VEL: Record<string, string> = { chlorophyll: 'Sun', swiftswim: 'Rain', sandrush: 'Sand', slushrush: 'Snow' }
export function velocidad(m: Mon, env: Env, lado: Lado) {
  let v = stat(m, 5)
  if (m.it === 'choicescarf') v = Math.floor(v * 1.5)
  if (m.it === 'ironball') v = Math.floor(v / 2)
  if (env.clima && CLIMA_VEL[m.ab] === env.clima || lado.gastado && m.ab === 'unburden' || env.campo === 'Electric' && m.ab === 'surgesurfer') v *= 2
  return lado.afin ? v * 2 : v
}

/* ---------- daño ---------- */
const CLIMA_HAB: Record<string, string> = { drought: 'Sun', drizzle: 'Rain', sandstream: 'Sand', snowwarning: 'Snow' }
const CAMPO_HAB: Record<string, string> = { grassysurge: 'Grassy', psychicsurge: 'Psychic', electricsurge: 'Electric', mistysurge: 'Misty' }
// ataques cuyo daño depende de más estadísticas que las normales
const RAROS = new Set('bodypress foulplay gyroball electroball psyshock psystrike secretsword photongeyser superfang ruination naturesmadness hardpress crushgrip wringout finalgambit endeavor'.split(' '))
const INTIM: Record<string, object> = { defiant: { atk: 1 }, contrary: { atk: 1 }, competitive: { atk: -1, spa: 2 } }
const FIRMES = new Set('clearbody whitesmoke hypercutter fullmetalbody innerfocus oblivious owntempo scrappy guarddog mirrorarmor'.split(' '))
const poke = (m: Mon, boosts = {}) => new Pokemon(gen, D.pokes[m.id].c, { level: 50, nature: m.na, ability: D.habs[m.ab]?.e, item: D.objs[m.it]?.e, boosts, evs: { hp: m.sp[0], atk: m.sp[1], def: m.sp[2], spa: m.sp[3], spd: m.sp[4], spe: m.sp[5] } })

/** Las tiradas de daño (de menor a mayor) de a contra d, o null si el movimiento no hace daño */
export function dano(a: Mon, d: Mon, mv: string, env: Env, la: Lado, ld: Lado) {
  const x = D.movs[mv]
  if (!x || (x.c as string) === 'S' && !x.p && !RAROS.has(mv) || x.p === 0 && gen.moves.get(mv)?.category === 'Status') return null
  const fis = x.c === 'P', todo = RAROS.has(mv)
  const clima = env.clima || CLIMA_HAB[a.ab] || CLIMA_HAB[d.ab] || '', campo = env.campo || CAMPO_HAB[a.ab] || CAMPO_HAB[d.ab] || ''
  const intim = ld.intim && !FIRMES.has(a.ab) && a.it !== 'clearamulet'
  const k = [a.id, a.it, a.ab, todo ? a.na + a.sp : stat(a, fis ? 1 : 3), d.id, d.it, d.ab, todo ? d.na + d.sp : stat(d, fis ? 2 : 4), mv, clima, campo, +la.refuerzo, +intim, +(fis ? ld.reflejo : ld.pantalla)].join()
  let r = memo.get(k)
  if (r === undefined) {
    const campoC = new Field({ gameType: 'Doubles', weather: clima || undefined, terrain: campo || undefined, attackerSide: { isHelpingHand: la.refuerzo }, defenderSide: { isReflect: ld.reflejo, isLightScreen: ld.pantalla } })
    const res = calculate(gen, poke(a, intim ? INTIM[a.ab] ?? { atk: -1 } : {}), poke(d), new Move(gen, x.e, { ability: D.habs[a.ab]?.e, item: D.objs[a.it]?.e }), campoC).damage
    const multi = Array.isArray(res) && Array.isArray(res[0])
    const l: number[] = multi ? res[0].map((_: number, i: number) => res.reduce((s: number, g: number[]) => s + g[i], 0)) : [res].flat()
    r = l.at(-1)! > 0 || l.length > 1 ? { r: l, multi } : { r: [0], multi }
    if (memo.size > 400_000) memo.clear() // shortcut: vaciado completo; pasar a LRU si se nota al usarla mucho rato
    memo.set(k, r)
  }
  return r
}
/** Parte de las tiradas que d sobrevive con la vida llena */
function vive(g: { r: number[]; multi: boolean }, d: Mon) {
  const ps = stat(d, 0)
  if (!g.multi && (d.it === 'focussash' || d.ab === 'sturdy')) return 1
  return g.r.filter(x => x < ps).length / g.r.length
}
const pct = (g: { r: number[] }, d: Mon) => { const ps = stat(d, 0); return [g.r[0] / ps * 100, g.r.at(-1)! / ps * 100] }
const suma = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0)

export type Grado = 'si' | 'duda' | 'no'
export const grado = (p: number): Grado => p >= .9 ? 'si' : p >= .3 ? 'duda' : 'no'

/** Sin la morralla de los decimales: 0,9999999999999999 es 1 */
const limpio = (x: number) => Math.round(x * 1e9) / 1e9
/** Probabilidad de que p aguante cualquier ataque de r, contando repartos, objetos y movimientos que se usan de verdad */
export function aguante(p: Mon, r: Rival, env: Env) {
  const mvs = r.mv.filter(([m, u]) => u >= 15 && dano(r.vs[0].m, p, m, env, env.el, env.yo)).slice(0, 6)
  const v = mvs.map(([m]) => r.vs.map(x => vive(dano(x.m, p, m, env, env.el, env.yo)!, p)))
  const golpes: Golpe[] = mvs.map(([mv, uso], i) => { const [lo, hi] = pct(dano(r.vs[0].m, p, mv, env, env.el, env.yo)!, p); return { mv, uso, p: limpio(suma(r.vs, x => x.w * v[i][r.vs.indexOf(x)])), lo, hi } })
  golpes.sort((a, b) => b.uso * (1 - b.p) - a.uso * (1 - a.p) || b.hi - a.hi)
  return { p: limpio(r.vs.reduce((s, x, j) => s + x.w * mvs.reduce((q, [, u], i) => q * (1 - u / 100 * (1 - v[i][j])), 1), 0)), golpes }
}
/** Probabilidad de que p debilite a r de un golpe con su mejor ataque */
export function pegada(p: Mon, r: Rival, env: Env) {
  const golpes: Golpe[] = p.mv.flatMap(mv => {
    const g = dano(p, r.vs[0].m, mv, env, env.yo, env.el)
    if (!g) return []
    const [lo, hi] = pct(g, r.vs[0].m)
    return [{ mv, uso: 100, p: limpio(suma(r.vs, x => x.w * (1 - vive(dano(p, x.m, mv, env, env.yo, env.el)!, x.m)))), lo, hi }]
  })
  golpes.sort((a, b) => b.p - a.p || b.hi - a.hi)
  return { p: golpes[0]?.p ?? 0, golpes }
}
export function antes(p: Mon, r: Rival, env: Env) {
  const v = velocidad(p, env, env.yo)
  return suma(r.vs, x => { const w = velocidad(x.m, env, env.el); return x.w * (v === w ? .5 : (v > w) !== env.raro ? 1 : 0) })
}

/* ---------- ayudas para repartir puntos ---------- */
const con = (m: Mon, i: number, k: number): Mon => ({ ...m, sp: m.sp.map((v, j) => j === i ? k : v) })
const mide = (i: number) => i === 5 ? antes : i === 1 || i === 3 ? (p: Mon, r: Rival, e: Env) => pegada(p, r, e).p : (p: Mon, r: Rival, e: Env) => aguante(p, r, e).p

/** Cuántos puntos más hacen falta en la estadística i para ganar el siguiente enfrentamiento, y cuántos sobran */
export function pista(p: Mon, i: number, env: Env) {
  const f = mide(i), ya: Rival[] = []
  let k = 33, quien: string[] = []
  for (const r of RIVALES) {
    if (f(p, r, env) >= .9) { ya.push(r); continue }
    const tope = Math.min(32, k)
    if (p.sp[i] >= 32 || f(con(p, i, tope), r, env) < .9) continue
    let a = p.sp[i], b = tope
    while (b - a > 1) { const c = (a + b) >> 1; if (f(con(p, i, c), r, env) >= .9) b = c; else a = c }
    if (b < k) { k = b; quien = [r.id] } else quien.push(r.id)
  }
  let a = -1, b = p.sp[i] // el menor valor que conserva todo lo que ya se consigue
  while (b - a > 1) { const c = (a + b) >> 1; if (ya.every(r => f(con(p, i, c), r, env) >= .9)) b = c; else a = c }
  return { mas: k <= 32 ? k - p.sp[i] : 0, quien, sobran: ya.length ? p.sp[i] - b : 0 }
}
/** Puntos que faltan en la estadística i para ganar a r, o 0 si no basta con ella */
export function minimo(p: Mon, i: number, r: Rival, env: Env) {
  for (let k = p.sp[i] + 1; k <= 32; k++) if (mide(i)(con(p, i, k), r, env) >= .9) return k - p.sp[i]
  return 0
}
/** El reparto más barato de PS y defensa para aguantar a r el 90 % de las veces */
export function puntosPara(p: Mon, r: Rival, env: Env) {
  const g = aguante(p, r, env).golpes[0]
  let mejor: { ps: number; d: number; i: number } | null = null
  if (!g) return null
  for (const i of [2, 4]) for (let d = p.sp[i]; d <= 32; d++) {
    const q = con(p, i, d), ok = (h: number) => aguante(con(q, 0, h), r, env).p >= .9
    if (!ok(32)) continue
    let a = p.sp[0] - 1, b = 32
    while (b - a > 1) { const c = (a + b) >> 1; if (ok(c)) b = c; else a = c }
    const x = { ps: b - p.sp[0], d: d - p.sp[i], i }
    if (!mejor || x.ps + x.d < mejor.ps + mejor.d) mejor = x
  }
  return mejor
}

/* ---------- dobles: dos a la vez ---------- */
function mejorGolpe(a: Mon, d: Mon, env: Env, la: Lado, ld: Lado) {
  return a.mv.map(mv => ({ mv, g: dano(a, d, mv, env, la, ld) })).filter(x => x.g).sort((x, y) => y.g!.r.at(-1)! - x.g!.r.at(-1)!)[0]
}
function caen(x: number[], y: number[], ps: number) { let n = 0; for (const a of x) for (const b of y) if (a + b >= ps) n++; return n / (x.length * y.length) }
/** Parejas del meta que no te tumban por separado, pero sí juntas */
export function parejas(p: Mon, env: Env) {
  const out: { a: string; b: string; ma: string; mb: string; p: number; w: number }[] = []
  for (const r of RIVALES.slice(0, 20)) for (const [id, co] of Object.entries(r.co)) {
    const o = metaDe(id)
    if (co < 25 || !o || out.some(x => x.a === id && x.b === r.id) || aguante(p, r, env).p < .9 || aguante(p, o, env).p < .9) continue
    const x = mejorGolpe(r.vs[0].m, p, env, env.el, env.yo), y = mejorGolpe(o.vs[0].m, p, env, env.el, env.yo)
    if (x && y) out.push({ a: r.id, b: id, ma: x.mv, mb: y.mv, p: caen(x.g!.r, y.g!.r, stat(p, 0)), w: r.u * co })
  }
  return out.filter(x => x.p >= .5).sort((a, b) => b.w - a.w).slice(0, 6)
}
/** Compañeros que rematan a d en el mismo turno */
export function remate(p: Mon, equipo: Mon[], d: Mon, env: Env) {
  const x = mejorGolpe(p, d, env, env.yo, env.el)
  if (!x) return []
  return equipo.filter(m => m !== p && m.id !== p.id).flatMap(m => { const y = mejorGolpe(m, d, env, env.yo, env.el), q = y ? caen(x.g!.r, y.g!.r, stat(d, 0)) : 0; return y && q >= .9 ? [{ id: m.id, mv: y.mv }] : [] })
}

/* ---------- enfrentamientos y preparación de partida ---------- */
/** De -1 (pierde claro) a 1 (gana claro) */
export function duelo(a: Mon, b: Mon) {
  const f = (x: Mon, y: Mon) => { const g = mejorGolpe(x, y, ENV, LADO, LADO); return g ? Math.min(1, suma(g.g!.r, v => v) / g.g!.r.length / stat(y, 0)) : 0 }
  const da = f(a, b), re = f(b, a), va = velocidad(a, ENV, LADO), vb = velocidad(b, ENV, LADO)
  if (da >= 1 && va > vb) return 1
  if (re >= 1 && vb > va) return -1
  return Math.max(-1, Math.min(1, da - re + .2 * Math.sign(va - vb)))
}
const APOYOS: [string, string][] = [['fakeout', 'frena un turno con Sorpresa'], ['tailwind', 'pone Viento Afín'], ['trickroom', 'pone Espacio Raro'], ['followme', 'redirige ataques'], ['ragepowder', 'redirige ataques']]
export const apoyos = (m: Mon) => [...APOYOS.filter(([k]) => m.mv.includes(k)).map(x => x[1]), ...(m.ab === 'intimidate' ? ['baja el Ataque con Intimidación'] : [])]
export interface Plan { M: number[][]; cuatro: number[]; salida: number[]; valor: number }
const mejorDe = (M: number[][], g: number[], j: number) => g.map(i => M[i][j]).sort((a, b) => b - a)
export function preparar(eq: Mon[], riv: Mon[]): Plan {
  const M = eq.map(a => riv.map(b => duelo(a, b))), ap = eq.map(m => apoyos(m).length), cols = riv.map((_, j) => j)
  let mejor: Plan = { M, cuatro: eq.map((_, i) => i).slice(0, 4), salida: [0, 1], valor: -99 }
  const n = eq.length, grupos: number[][] = []
  for (let s = 0; s < 1 << n; s++) { const g = eq.map((_, i) => i).filter(i => s >> i & 1); if (g.length === Math.min(4, n)) grupos.push(g) }
  for (const g of grupos) {
    const megas = g.filter(i => D.pokes[eq[i].id].base).length
    const valor = suma(cols, j => { const [x, y = -1] = mejorDe(M, g, j); return x + y / 2 }) + .3 * suma(g, i => ap[i]) - (megas > 1 ? 1.5 : 0)
    if (valor > mejor.valor) mejor = { ...mejor, cuatro: g, valor }
  }
  let top = -99
  for (const a of mejor.cuatro) for (const b of mejor.cuatro) if (a < b) { const v = suma(cols, j => Math.max(M[a][j], M[b][j])) + .6 * Math.min(2, ap[a] + ap[b]); if (v > top) { top = v; mejor.salida = [a, b] } }
  return mejor
}
/** Pone puntos a un Pokémon de torneo, que se publica sin ellos */
export function completar(m: Omit<Mon, 'sp'>): Mon {
  const na = NAT[m.na] ? m.na : 'Serious', v = metaDe(m.id)?.v.find(x => x[0] === na)
  if (v) return { ...m, na, sp: v[1] }
  const at = suma(m.mv, x => D.movs[x].p ? (D.movs[x].c === 'P' ? 1 : -1) : 0) > 0 ? 1 : 3, sp = [2, 0, 0, 0, 0, 0]
  sp[at] = 32
  sp[[2, 4].includes(NAT[na][1]) ? NAT[na][1] : 5] = 32
  return { ...m, na, sp }
}
/** Pokémon listo para usar con lo más habitual; evita repetir objeto con el resto del equipo y lo que se contradice */
export function nuevo(id: string, equipo: Mon[] = []): Mon {
  const p = D.pokes[id], r = metaDe(id), usados = new Set(equipo.map(m => m.it))
  if (r) { // objeto, reparto y ataques más usados por separado pueden no casar entre sí: el más habitual con menos pegas
    const v = r.vs[0].m, its = p.obj ? [p.obj] : r.it.map(x => x[0]).filter(i => !usados.has(i)), malas = (m: Mon) => pegas(m, [...equipo, m]).length
    const ops = r.vs.filter((x, i, l) => l.findIndex(y => y.m.na === x.m.na && y.m.sp === x.m.sp) === i).flatMap(x => (its.length ? its : ['']).map(it => ({ ...v, na: x.m.na, sp: [...x.m.sp], mv: [...v.mv], it })))
    return ops.reduce((a, b) => malas(b) < malas(a) ? b : a)
  }
  const fis = p.b[1] >= p.b[3], buenos = p.mv.filter(m => D.movs[m].p && D.movs[m].p <= 120 && (D.movs[m].c === 'P') === fis).sort((a, b) => D.movs[b].p * (p.t.includes(D.movs[b].t) ? 1.5 : 1) - D.movs[a].p * (p.t.includes(D.movs[a].t) ? 1.5 : 1))
  const mv = buenos.filter((m, i) => buenos.findIndex(x => D.movs[x].t === D.movs[m].t) === i).slice(0, 3)
  if (p.mv.includes('protect')) mv.push('protect')
  return { id, it: p.obj ?? '', ab: p.ab[0], na: fis ? 'Adamant' : 'Modest', mv: mv.length ? mv : p.mv.slice(0, 4), sp: [2, fis ? 32 : 0, 0, fis ? 0 : 32, 0, 32] }
}
/** Lo que más daño hace a tu equipo, según cuánto se usa y cuántos de los tuyos le ganan */
export function amenazas(eq: Mon[]) {
  return RIVALES.slice(0, 40).map(r => {
    const s = eq.map(m => ({ id: m.id, v: duelo(m, r.vs[0].m) })).sort((a, b) => b.v - a.v)
    return { r, ganan: s.filter(x => x.v > .2).map(x => x.id), peligro: r.u * (1 - (s[0].v + (s[1]?.v ?? -1)) / 2) }
  }).filter(x => x.ganan.length < 3).sort((a, b) => b.peligro - a.peligro).slice(0, 6)
}
export const equiposDuros = (eq: Mon[]) => D.equipos.slice(0, 60).map(e => ({ e, plan: preparar(eq, e.p.map(completar)) })).sort((a, b) => a.plan.valor - b.plan.valor)
export function sugerir(eq: Mon[]) {
  const ya = new Set(eq.map(m => especie(m.id))), am = eq.length ? amenazas(eq) : []
  return RIVALES.filter(r => !ya.has(especie(r.id))).map(r => {
    const juntos = eq.map(m => ({ id: m.id, c: metaDe(m.id)?.co[r.id] ?? 0 })).sort((a, b) => b.c - a.c), cubre = am.filter(a => duelo(r.vs[0].m, a.r.vs[0].m) > .2).map(a => a.r.id)
    const porque = [cubre.length && `gana a ${lista(cubre.slice(0, 2).map(nombre))}, que te cuesta${cubre.length > 1 ? 'n' : ''}`, juntos[0]?.c >= 25 && `va en el ${Math.round(juntos[0].c)} % de los equipos con ${nombre(juntos[0].id)}`].filter(Boolean)
    return { id: r.id, v: r.u / 60 + (eq.length ? suma(juntos, x => x.c) / 100 / eq.length : 0) + cubre.length / 6, porque: porque.length ? porque.join(' y ') : `lo lleva el ${num(r.u)} % de los equipos` }
  }).sort((a, b) => b.v - a.v).slice(0, 5)
}
export const lista = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} ${/^h?i/i.test(l.at(-1)!) ? 'e' : 'y'} ${l.at(-1)}` : l[0] ?? ''
export const deEstado = (x: string) => (gen.moves.get(x)?.category ?? 'Status') === 'Status'
/** Qué hace un movimiento: sus datos y la explicación del juego */
export const detalle = (x: string) => { const v = D.movs[x]; return `${TIPOS[v.t][0]}, ${deEstado(x) ? 'de estado' : `${v.c === 'P' ? 'físico' : 'especial'}, potencia ${v.p > 1 ? v.p : 'variable'}`}${v.pr ? `, prioridad ${v.pr > 0 ? '+' : '−'}${Math.abs(v.pr)}` : ''}. ${v.d}` }
export const num = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',')

/* ---------- tipos y explicaciones ---------- */
export const eficacia = (t: string, def: string[]) => def.reduce((x, d) => x * (gen.types.get(t).effectiveness[gen.types.get(d).name] ?? 1), 1)
export function porque(a: Mon, mv: string, d: Mon) {
  const m = D.movs[mv], ef = eficacia(m.t, D.pokes[d.id].t), out = []
  if (ef > 1) out.push(`${TIPOS[m.t][0]} es muy eficaz (×${ef}) contra ${lista(D.pokes[d.id].t.map(t => TIPOS[t][0]))}`)
  if (ef < 1) out.push(ef ? `${TIPOS[m.t][0]} es poco eficaz (×${num(ef * 100) === '25' ? '0,25' : '0,5'})` : `${TIPOS[m.t][0]} no le afecta`)
  if (ef && D.pokes[a.id].t.includes(m.t)) out.push('se potencia por ser de su mismo tipo')
  if (ef && a.it === 'lifeorb') out.push(`${D.objs.lifeorb.n} suma un 30 %`)
  if (m.c === 'S' && d.it === 'assaultvest') out.push(`${D.objs.assaultvest.n} reduce el golpe`)
  return out.length ? lista(out).replace(/^./, c => c.toUpperCase()) + '.' : 'Daño normal, sin ventajas de tipo.'
}

/* ---------- cosas que no cuadran ---------- */
const REFUERZA: Record<string, string> = { blackbelt: 'fighting', blackglasses: 'dark', charcoal: 'fire', dragonfang: 'dragon', fairyfeather: 'fairy', hardstone: 'rock', magnet: 'electric', metalcoat: 'steel', miracleseed: 'grass', mysticwater: 'water', nevermeltice: 'ice', normalgem: 'normal', poisonbarb: 'poison', sharpbeak: 'flying', silkscarf: 'normal', silverpowder: 'bug', softsand: 'ground', spelltag: 'ghost', twistedspoon: 'psychic' }
const FRENA: Record<string, string> = { babiriberry: 'steel', chartiberry: 'rock', chopleberry: 'fighting', cobaberry: 'flying', colburberry: 'dark', habanberry: 'dragon', kasibberry: 'ghost', kebiaberry: 'poison', occaberry: 'fire', passhoberry: 'water', payapaberry: 'psychic', rindoberry: 'grass', roseliberry: 'fairy', shucaberry: 'ground', tangaberry: 'bug', wacanberry: 'electric', yacheberry: 'ice' }
/** Quién pone cada clima o campo, con habilidad o movimiento */
const PONE: Record<string, [string, string[]]> = {
  sol: ['sol', ['drought', 'sunnyday']], lluvia: ['lluvia', ['drizzle', 'raindance']], arena: ['tormenta de arena', ['sandstream', 'sandspit', 'sandstorm']], nieve: ['nieve', ['snowwarning', 'snowscape', 'chillyreception']],
  electrico: ['Campo Eléctrico', ['electricsurge', 'electricterrain']], hierba: ['Campo de Hierba', ['grassysurge', 'seedsower', 'grassyterrain']], niebla: ['Campo de Niebla', ['mistyterrain']], psiquico: ['Campo Psíquico', ['psychicsurge', 'psychicterrain']],
}
/** Lo que no sirve sin un clima o campo concreto */
const PIDE: Record<string, string> = { chlorophyll: 'sol', solarpower: 'sol', leafguard: 'sol', swiftswim: 'lluvia', raindish: 'lluvia', hydration: 'lluvia', sandrush: 'arena', sandforce: 'arena', sandveil: 'arena', slushrush: 'nieve', snowcloak: 'nieve', icebody: 'nieve', surgesurfer: 'electrico', grasspelt: 'hierba', auroraveil: 'nieve', electricseed: 'electrico', grassyseed: 'hierba', mistyseed: 'niebla', psychicseed: 'psiquico' }
const ALARGA: Record<string, string> = { heatrock: 'sol', damprock: 'lluvia', smoothrock: 'arena', icyrock: 'nieve' }
const SIN_ATAQUE = ['bodypress', 'foulplay', 'seismictoss', 'nightshade', 'superfang', 'endeavor', 'counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'finalgambit', 'fissure', 'horndrill', 'guillotine', 'sheercold']
const SALEN = ['trick', 'switcheroo', 'partingshot', 'healingwish', 'memento', 'batonpass', 'shedtail', 'chillyreception'] // con un objeto Elección sí tienen sentido
const POR_EFECTO = ['uturn', 'voltswitch', 'flipturn', 'breakingswipe', 'nuzzle', 'knockoff', 'rapidspin', 'mortalspin', 'icywind', 'electroweb', 'snarl', 'lowsweep', 'rocktomb', 'bulldoze', 'clearsmog', 'strugglebug', 'dragontail', 'circlethrow'] // se llevan por lo que hacen, no por el daño
const tiene = (m: Mon, l: string[]) => l.some(x => m.ab === x || m.mv.includes(x))
/** Lo que se contradice o no hace nada en un Pokémon. Son reglas fijas del juego, no opiniones sobre si es bueno. */
function pegas(m: Mon, eq: Mon[]) {
  const out: string[] = [], p = D.pokes[m.id], O = m.it && D.objs[m.it].n, mv = (l: string[]) => lista(l.map(x => D.movs[x].n)), con = (...l: string[]) => l.filter(x => m.mv.includes(x))
  const estado = m.mv.filter(deEstado), pega = m.mv.filter(x => !deEstado(x)), usa = (c: 'P' | 'S') => pega.filter(x => D.movs[x].c === c && !SIN_ATAQUE.includes(x)), fis = usa('P'), esp = usa('S')
  const hay = (k: string) => eq.some(x => tiene(x, PONE[k][1]))
  if (m.it.startsWith('choice')) {
    const mal = estado.filter(x => !SALEN.includes(x)), una = con('fakeout', 'firstimpression')
    if (mal.length) out.push(`con ${O} solo puede repetir el primer movimiento que use. Si usa ${mv(mal)}, se queda atrapado sin atacar hasta que lo cambies.`)
    if (una.length) out.push(`con ${O} solo puede repetir el primer movimiento, y ${mv(una)} solo funciona nada más salir.`)
  }
  if (m.it === 'assaultvest' && estado.length) out.push(`${O} solo deja usar ataques, así que no podrá usar ${mv(estado)}.`)
  if (m.it === 'choiceband' && !fis.length) out.push(`${O} sube el Ataque, pero no lleva ataques físicos.`)
  if (m.it === 'choicespecs' && !esp.length) out.push(`${O} sube el Ataque Especial, pero no lleva ataques especiales.`)
  if (REFUERZA[m.it] && pega.length && !pega.some(x => D.movs[x].t === REFUERZA[m.it] || x === 'weatherball' || x === 'terrainpulse') && !/ate$|liquidvoice|dragonize/.test(m.ab)) out.push(`${O} refuerza los ataques de tipo ${TIPOS[REFUERZA[m.it]][0]}, pero no lleva ninguno.`)
  if (FRENA[m.it] && eficacia(FRENA[m.it], p.t) <= 1) out.push(`${O} solo actúa ante ataques supereficaces de tipo ${TIPOS[FRENA[m.it]][0]}, y no es débil a ese tipo.`)
  if (D.objs[m.it]?.mega && p.obj !== m.it) out.push(`${O} no es su megapiedra, así que no hace nada.`)
  if (ALARGA[m.it] && !tiene(m, PONE[ALARGA[m.it]][1])) out.push(`${O} alarga el clima (${PONE[ALARGA[m.it]][0]}), pero este Pokémon no lo pone.`)
  if (m.it === 'lightclay' && !con('reflect', 'lightscreen', 'auroraveil').length) out.push(`${O} alarga las pantallas, pero no lleva ninguna.`)
  if (m.it === 'terrainextender' && !Object.values(PONE).slice(4).some(x => tiene(m, x[1]))) out.push(`${O} alarga los campos, pero este Pokémon no pone ninguno.`)
  if (m.it === 'airballoon' && (p.t.includes('flying') || m.ab === 'levitate')) out.push(`${O} evita los ataques de tipo Tierra, que ya no le afectan.`)
  if (m.it === 'toxicorb' && p.t.some(t => t === 'poison' || t === 'steel')) out.push(`${O} no puede envenenarlo por su tipo.`)
  if (m.it === 'flameorb' && p.t.includes('fire')) out.push(`${O} no puede quemarlo por su tipo.`)
  if (m.it === 'lightball' && especie(m.id) !== 'Pikachu') out.push(`${O} solo sirve a Pikachu.`)
  if (m.ab === 'klutz' && m.it && m.it !== 'ironball' && !con('trick', 'switcheroo', 'fling').length) out.push(`con la habilidad ${D.habs.klutz.n}, el objeto no le hace efecto.`)
  if (!m.it && !con('acrobatics').length) out.push('no lleva objeto.')
  for (const x of [m.ab, m.it, ...m.mv]) if (PIDE[x] && !hay(PIDE[x]) && !(x === m.ab && p.ab.length < 2)) out.push(`${(D.habs[x] ?? D.objs[x] ?? D.movs[x]).n} necesita ${PONE[PIDE[x]][0]}, y nadie del equipo lo pone.`)
  if (con('sleeptalk', 'snore').length && !con('rest').length) out.push(`${mv(con('sleeptalk', 'snore'))} solo funciona dormido, y no lleva ${D.movs.rest.n}.`)
  if (con('belch', 'stuffcheeks').length && !m.it.endsWith('berry')) out.push(`${mv(con('belch', 'stuffcheeks'))} necesita que lleve una baya.`)
  if (con('spitup', 'swallow').length && !con('stockpile').length) out.push(`${mv(con('spitup', 'swallow'))} no hace nada sin ${D.movs.stockpile.n}.`)
  if (con('swordsdance', 'bellydrum').length && !fis.length) out.push(`${mv(con('swordsdance', 'bellydrum'))} sube el Ataque, pero no lleva ataques físicos.`)
  if (con('nastyplot').length && !esp.length && !con('storedpower').length) out.push(`${D.movs.nastyplot.n} sube el Ataque Especial, pero no lleva ataques especiales.`)
  const [na, mas, menos] = NAT[m.na], baja = (menos === 1 ? fis : menos === 3 ? esp : []).filter(x => !(D.movs[x].pr! > 0) && !POR_EFECTO.includes(x))
  if (mas !== menos && pega.length) {
    if (mas === 1 && !fis.length || mas === 3 && !esp.length) out.push(`la naturaleza ${na} sube ${STATS[mas]}, pero no lleva ataques que lo usen.`)
    if (baja.length) out.push(`la naturaleza ${na} baja ${STATS[menos]}, que es lo que usa ${mv(baja)}.`)
  }
  if (pega.length) for (const [i, l] of [[1, fis], [3, esp]] as const) if (m.sp[i] > 3 && !l.length) out.push(`tiene ${m.sp[i]} puntos en ${STATS[i]}, pero no lleva ataques que lo usen.`)
  if (m.it === 'choicescarf' && menos === 5 && mas !== menos) out.push(`${O} sube la Velocidad y la naturaleza ${na} la baja.`)
  return out.map(x => `${nombre(m.id)}: ${x}`)
}
/** Lo que se estorba entre Pokémon del equipo */
function choques(eq: Mon[]) {
  const out: string[] = [], quien = (l: string[]) => lista(eq.filter(m => tiene(m, l)).map(m => nombre(m.id)))
  const K = Object.keys(PONE)
  for (const [grupo, que] of [[K.slice(0, 4), 'climas'], [K.slice(4), 'campos']] as const) {
    const hay = grupo.filter(k => quien(PONE[k][1]))
    if (hay.length > 1) out.push(`Pones ${que} distintos, y cada uno borra el anterior: ${lista(hay.map(k => `${PONE[k][0]} (${quien(PONE[k][1])})`))}. No los saques juntos.`)
  }
  return out
}
export function avisos(eq: Mon[]) {
  const rep = (f: (m: Mon) => string) => [...new Set(eq.map(f).filter((x, i, l) => x && l.indexOf(x) !== i))]
  return [...rep(m => m.it).map(i => `Objeto repetido: ${D.objs[i].n}. Solo puede llevarlo uno.`), ...rep(m => especie(m.id)).map(e => `${e} está repetido en el equipo.`), ...eq.filter(m => m.mv.length < 4).map(m => `A ${nombre(m.id)} le faltan movimientos.`), ...eq.flatMap(m => pegas(m, eq)), ...choques(eq)]
}

/* ---------- nota del equipo ---------- */
/** Cómo le va a los dos mejores contra cada rival, según cuánto se usa, y cuánto se llevan juntos sus Pokémon en torneos */
export const medir = (eq: Mon[]) => ({
  duelos: suma(RIVALES, r => { const [a, b = -1] = eq.map(m => duelo(m, r.vs[0].m)).sort((x, y) => y - x); return r.u * (a + b / 2) }) / suma(RIVALES, r => r.u),
  // en los dos sentidos: el poco usado va casi siempre con el popular, y al revés no se nota
  parejas: suma(eq, a => suma(eq, b => a === b ? 0 : Math.max(metaDe(a.id)?.co[b.id] ?? 0, metaDe(b.id)?.co[a.id] ?? 0))),
})
/** De 40 a 100, el puesto entre los equipos de torneo; por debajo de 40, lo que casi ninguno saca */
const puntuar = (l: number[], x: number) => x < l[2] ? 40 * Math.max(0, x) / l[2] : 40 + .6 * l.filter(y => y < x).length / l.length * 100
/**
 * De 0 a 100. Desde 40, nivel de torneo. Orienta, no predice: con 833 equipos (29-12-2026) la relación con ganar era floja.
 * shortcut: cada aviso resta 5 a ojo (con dos o más avisos ganaron el 29 %, pero eran solo 19 equipos), ajustar cuando haya más.
 */
export function nota(eq: Mon[]) {
  const x = medir(eq), duelos = Math.round(puntuar(D.nota.duelos, x.duelos)), parejas = Math.round(puntuar(D.nota.parejas, x.parejas)), resta = 5 * avisos(eq).length
  return { duelos, parejas, resta, total: Math.max(0, Math.round((duelos + parejas) / 2) - resta) }
}
/** El mejor resultado real de esos mismos seis Pokémon, si lo hay */
export const resultado = (eq: Mon[]) => D.equipos.filter(e => e.p.length === eq.length && e.p.every(m => eq.some(x => x.id === m.id))).sort((a, b) => a.puesto - b.puesto || b.de - a.de)[0]

/* ---------- importar y exportar (formato Showdown) ---------- */
const SIGLA = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe']
export const exportar = (eq: Mon[]) => eq.map(m => {
  const p = D.pokes[m.id], ev = m.sp.map((v, i) => v ? `${v} ${SIGLA[i]}` : '').filter(Boolean).join(' / ')
  return [`${p.base ? D.pokes[p.base]?.n : p.n}${m.it ? ` @ ${D.objs[m.it].e}` : ''}`, `Ability: ${D.habs[m.ab]?.e}`, 'Level: 50', ev && `EVs: ${ev}`, `${m.na} Nature`, ...m.mv.map(x => `- ${D.movs[x].e}`)].filter(Boolean).join('\n')
}).join('\n\n')
export function importar(txt: string): { eq: Mon[]; fallos: string[] } {
  const eq: Mon[] = [], fallos: string[] = []
  for (const b of txt.replace(/\r/g, '').split(/\n\s*\n/).map(x => x.trim()).filter(x => x && !x.startsWith('==='))) {
    const l = b.split('\n').map(x => x.trim()), [quien, obj = ''] = l[0].split(' @ '), sin = quien.replace(/\s*\((M|F)\)\s*$/, ''), it = toID(obj)
    const base = toID(sin.match(/\(([^()]+)\)\s*$/)?.[1] ?? sin), id0 = D.pokes[base] ? base : base === 'floette' ? 'floetteeternal' : ''
    if (!id0) { fallos.push(`No encuentro "${quien.trim()}" entre los Pokémon permitidos.`); continue }
    const id = Object.keys(D.pokes).find(k => D.pokes[k].base === id0 && D.pokes[k].obj === it) ?? id0, p = D.pokes[id]
    const dato = (re: RegExp) => l.map(x => x.match(re)?.[1]).find(Boolean) ?? ''
    let sp = SIGLA.map(s => +(dato(/^EVs:\s*(.+)/).match(new RegExp(`(\\d+) ${s}\\b`))?.[1] ?? 0))
    if (sp.some(x => x > 32) || suma(sp, x => x) > 66) sp = sp.map(x => Math.min(32, Math.floor((x + 4) / 8))) // venía en EVs clásicos
    while (suma(sp, x => x) > 66) sp[sp.indexOf(Math.max(...sp))]--
    const mvs = l.filter(x => x.startsWith('-')).map(x => toID(x.slice(1))), mv = mvs.filter(x => p.mv.includes(x)).slice(0, 4), na = dato(/^(\w+) Nature/), ab = toID(dato(/^Ability:\s*(.+)/))
    mvs.filter(x => !p.mv.includes(x)).forEach(x => fallos.push(`${nombre(id)} no puede usar ${D.movs[x]?.n ?? x}.`))
    if (it && !D.objs[it]) fallos.push(`El objeto "${obj.trim()}" de ${nombre(id)} no está permitido.`)
    eq.push({ id, it: D.objs[it] ? it : '', ab: p.ab.includes(ab) ? ab : p.ab[0], na: NAT[na] ? na : 'Serious', mv, sp })
  }
  if (eq.length > 6) fallos.push('Había más de seis Pokémon: me quedo con los seis primeros.')
  return { eq: eq.slice(0, 6), fallos }
}

/* ---------- entrenamiento ---------- */
export interface Pregunta { tipo: 'aguante' | 'velocidad' | 'tipos'; texto: string; ids: [string, string]; opciones: string[]; bien: number; porque: string }
const azar = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]
export function pregunta(eq: Mon[]): Pregunta {
  for (let i = 0; i < 200; i++) {
    const m = azar(eq), r = azar(RIVALES.slice(0, 30)), x = r.vs[0].m, tipo = azar(['aguante', 'aguante', 'velocidad', 'velocidad', 'tipos'] as const), a = nombre(m.id), b = nombre(r.id)
    if (tipo === 'velocidad') {
      const raro = Math.random() < .3, env = { ...ENV, raro }, p = antes(m, r, env)
      if (p > .1 && p < .9) continue
      return { tipo, ids: [m.id, r.id], texto: raro ? 'Con Espacio Raro activo, ¿quién ataca antes?' : '¿Quién ataca antes?', opciones: [`Tu ${a}`, `${b} rival`], bien: p > .5 ? 0 : 1, porque: `Tu ${a} tiene ${velocidad(m, ENV, LADO)} de Velocidad y ${b} suele tener ${velocidad(x, ENV, LADO)}.${raro ? ' Con Espacio Raro va primero el más lento.' : ''}` }
    }
    const g = aguante(m, r, ENV).golpes.find(g => g.uso >= 40)
    if (!g) continue
    if (tipo === 'tipos') {
      const ef = eficacia(D.movs[g.mv].t, D.pokes[m.id].t), ops = [0, .25, .5, 1, 2, 4]
      return { tipo, ids: [r.id, m.id], texto: `¿Qué eficacia tiene ${D.movs[g.mv].n} (${TIPOS[D.movs[g.mv].t][0]}) contra tu ${a}?`, opciones: ops.map(o => '×' + String(o).replace('.', ',')), bien: ops.indexOf(ef), porque: porque(x, g.mv, m) }
    }
    if (g.p > .1 && g.p < .9) continue
    return { tipo, ids: [r.id, m.id], texto: `¿Aguanta tu ${a} el ataque ${D.movs[g.mv].n} de ${b}?`, opciones: ['Lo aguanta', 'Cae'], bien: g.p > .5 ? 0 : 1, porque: `Le quita entre el ${num(g.lo)} y el ${num(g.hi)} % de la vida. ${porque(x, g.mv, m)}` }
  }
  throw new Error('No hay preguntas claras para este equipo')
}
