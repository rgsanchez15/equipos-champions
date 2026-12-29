// Descarga y prepara public/datos.json: npm run datos
// Torneos (a diario): Limitless. Repartos de puntos: clasificatoria del juego (a diario, championsbattledata.com) y Smogon (cada mes), a medias. Datos legales: Showdown. Nombres en español: PokeAPI.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { NAT, cargar, casa, completar, medir } from '../src/motor.ts'
import { Generations, toID } from '../src/smogon-calc.js'

const SALIDA = new URL('../public/datos.json', import.meta.url)
// abrir.cmd lo usa para no descargar más de una vez al día
if (process.argv.includes('--si-hace-falta') && existsSync(SALIDA) && JSON.parse(readFileSync(SALIDA)).fecha === new Date().toISOString().slice(0, 10)) process.exit()

const SD = 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/champions/'
const CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/'
const LAD = 'https://championsbattledata.com/api'
const LIM = 'https://play.limitlesstcg.com/api/'
// el meta sale de las dos últimas semanas; los equipos de ejemplo, de las cuatro últimas
const DIAS = 14, DIAS_EQUIPOS = 28, MAX_TORNEOS = 40, MIN_JUGADORES = 16, MIN_EQUIPOS = 32

async function pedir(url, tipo = 'json', intentos = 5) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch(e => ({ ok: false, status: String(e), headers: new Headers() }))
    if (r.ok) return r[tipo]()
    if (i === intentos || r.status === 404) throw new Error(`${r.status} en ${url}`)
    const s = r.status === 429 ? +(r.headers.get('retry-after') || 65) : 3
    console.log(`Reintento en ${s} s: ${r.status} ${url}`)
    await new Promise(ok => setTimeout(ok, s * 1000))
  }
}
const sumar = (o, k, n = 1) => { if (k) o[k] = (o[k] ?? 0) + n }
const total = o => Object.values(o).reduce((a, b) => a + b, 0)
/** Los más frecuentes, en porcentaje sobre n */
const top = (o, n, cuantos, min) => Object.entries(o).map(([k, v]) => [k, Math.round(1000 * v / n) / 10]).filter(x => x[1] >= min).sort((a, b) => b[1] - a[1]).slice(0, cuantos)

/* ---------- fuentes ---------- */
const [dex, tsLegal, tsMovs, juegos, indice, ...csv] = await Promise.all([
  pedir('https://play.pokemonshowdown.com/data/pokedex.json'),
  pedir(SD + 'formats-data.ts', 'text'), pedir(SD + 'learnsets.ts', 'text'),
  pedir(LIM + 'games'), pedir('https://www.smogon.com/stats/', 'text'),
  ...['moves', 'move_names', 'items', 'item_names', 'abilities', 'ability_names', 'ability_flavor_text', 'move_flavor_text', 'item_flavor_text'].map(f => pedir(`${CSV}${f}.csv`, 'text')),
])
const gen = Generations.get(0)

/* ---------- nombres en español ---------- */
function nombres(ids, textos) {
  const slug = {}, es = {}
  for (const l of ids.split('\n').slice(1)) { const [n, s] = l.split(','); if (s) slug[n] = s }
  for (const l of textos.split('\n')) { const m = l.trim().match(/^(\d+),7,"?(.*?)"?$/); if (m) es[m[1]] = m[2] }
  const o = {}
  for (const [n, s] of Object.entries(slug)) if (!o[toID(s)]?.n) o[toID(s)] = { n: es[n], s }
  return o
}
const esMov = nombres(csv[0], csv[1]), esObj = nombres(csv[2], csv[3]), esHab = nombres(csv[4], csv[5])
esObj.leek ??= { n: 'Puerro' } // PokeAPI lo guarda con su nombre antiguo

/** Explicación oficial en español de cada cosa, la del juego más reciente */
function explicar(ids, textos) {
  const slug = Object.fromEntries(ids.split('\n').slice(1).map(l => l.split(',')).filter(c => c[1]).map(c => [c[0], toID(c[1])])), v = {}, o = {}
  for (const [, n, ver, a, b] of textos.matchAll(/^(\d+),(\d+),7,(?:"((?:[^"]|"")*)"|(.*))$/gm)) if (+ver >= (v[slug[n]] ?? 0)) { v[slug[n]] = +ver; o[slug[n]] = (a ?? b).replaceAll('""', '"').replace(/\s+/g, ' ').trim() }
  return o
}
const dHab = explicar(csv[4], csv[6]), dMov = explicar(csv[0], csv[7]), dObj = explicar(csv[2], csv[8])
// nuevas de Champions o cambiadas en él, donde el texto oficial falta o no vale: resumen de lo que hacen en Showdown
const EXPLICA = {
  eelevate: 'No le afectan los ataques de tipo Tierra. Al debilitar a un Pokémon con un ataque, sube un nivel su característica más alta.',
  piercingdrill: 'Sus movimientos de contacto alcanzan al rival aunque use Protección, pero entonces hacen solo una cuarta parte del daño.',
  dragonize: 'Convierte los movimientos de tipo Normal en tipo Dragón y aumenta un 20 % su potencia.',
  auraguard: 'Reduce a la mitad el daño que recibe de los movimientos de contacto.',
  megasol: 'Usa sus movimientos como si hiciera sol, aunque no lo haga.',
  firemane: 'Aumenta un 50 % la fuerza de sus ataques de tipo Fuego.',
  spicyspray: 'Quema al Pokémon que lo golpee con un ataque.',
  unseenfist: 'Sus movimientos de contacto alcanzan al rival aunque use Protección, pero entonces hacen solo una cuarta parte del daño.',
  healer: 'Al final de cada turno, tiene un 50 % de posibilidades de curar el problema de estado de su aliado.',
  toxicboost: 'Si está envenenado, duplica la potencia de sus ataques físicos.',
  stalwart: 'Sus movimientos ignoran las habilidades y los movimientos que desvían ataques, y también atraviesan a los sustitutos.',
  freezedry: 'Ataca al objetivo enfriándolo súbitamente. Es supereficaz contra Pokémon de tipo Agua.',
  ragefist: 'Cuantos más golpes haya recibido el usuario, mayor será la potencia. La cuenta vuelve a cero si se retira del combate.',
  toxicthread: 'Ataca al objetivo con hilillos venenosos que reducen mucho su Velocidad y lo envenenan.',
  leek: 'Si lo lleva Farfetch’d o Sirfetch’d, aumenta mucho sus posibilidades de asestar golpes críticos.',
  specialorder: 'Al entrar en combate, sube un nivel su Ataque Especial.',
}

/* ---------- Pokémon legales ---------- */
/** Lee un .ts de Showdown: por cada entrada, lo que captura re en sus líneas */
function entradas(ts, re) {
  const o = {}; let a
  for (const l of ts.split('\n')) { const e = l.match(/^\t(\w+): \{/); if (e) o[a = e[1]] = []; else if (a) { const m = l.match(re); if (m) o[a].push(m[1]) } }
  return o
}
const legal = new Set(Object.entries(entradas(tsLegal, /^\t\ttier: "(.+)"/)).filter(([, t]) => t[0] && t[0] !== 'Illegal').map(([k]) => k))
const aprende = entradas(tsMovs, /^\t\t\t(\w+): \[/)
// formas que la calculadora o los torneos llaman de otra manera
const ALIAS = { aegislash: 'aegislashboth', floette: 'floetteeternal' }
const pokes = {}, movs = {}, objs = {}, habs = {}, megaDe = {}
const forma = d => toID(d.baseSpecies ?? d.name) + (d.forme ? '-' + toID(d.forme) : '')
for (const e of gen.species) {
  const d = e.id === ALIAS.aegislash ? dex.aegislash : dex[e.id]
  if (!d || !legal.has(toID(d.name))) continue
  const p = { n: d.name, c: e.name, img: forma(d), t: e.types.map(toID), b: ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(k => e.baseStats[k]), ab: [...new Set(Object.values(d.abilities).map(toID))] }
  if (d.requiredItem && /Mega/.test(d.forme ?? '')) {
    const b = toID(d.name.replace(/-Mega.*$/, ''))
    p.base = e.id === 'floettemega' ? 'floetteeternal' : dex[b] ? b : toID(d.baseSpecies)
    p.obj = toID(d.requiredItem)
    megaDe[p.base + '|' + p.obj] = e.id
  }
  p.mv = [...new Set([...(aprende[p.base ?? toID(d.name)] ?? []), ...(aprende[toID(d.baseSpecies ?? '')] ?? [])])].filter(m => gen.moves.get(m)).sort()
  if (!p.mv.length) continue
  pokes[e.id] = p
  for (const m of p.mv) movs[m] ??= null
  for (const a of p.ab) habs[a] = { n: esHab[a]?.n ?? gen.abilities.get(a)?.name ?? a, e: gen.abilities.get(a)?.name ?? a, d: EXPLICA[a] ?? dHab[a] ?? '' }
}
for (const m in movs) { const x = gen.moves.get(m); movs[m] = { n: esMov[m]?.n ?? x.name, e: x.name, t: toID(x.type), c: x.category?.[0] ?? 'S', p: x.basePower, d: EXPLICA[m] ?? dMov[m] ?? '', ...(x.priority && { pr: x.priority }) } }
for (const i of gen.items) objs[i.id] = { n: esObj[i.id]?.n ?? i.name, e: i.name, s: esObj[i.id]?.s, d: EXPLICA[i.id] ?? dObj[i.id] ?? '', ...(i.megaStone && { mega: 1 }) }

/* ---------- torneos ---------- */
const reg = Object.keys(juegos.find(j => j.id === 'VGC').formats)[0] // la primera es la vigente
const hace = d => new Date(Date.now() - d * 864e5).toISOString(), desde = hace(DIAS)
const todos = (await pedir(`${LIM}tournaments?game=VGC&format=${reg}&limit=200`)).filter(t => t.format === reg)
const torneos = todos.filter(t => t.date >= desde && t.players >= MIN_JUGADORES).slice(0, MAX_TORNEOS)
const anteriores = todos.filter(t => t.date < desde && t.date >= hace(DIAS_EQUIPOS) && t.players >= MIN_EQUIPOS).slice(0, MAX_TORNEOS)
const meta = {}, equipos = [], muestra = [], raros = {}
let n = 0
function leer(m) {
  let id = [m.id, m.name].map(x => toID(String(x ?? '').replace('♀', '-F').replace('♂', ''))).flatMap(x => [x, ALIAS[x], toID(dex[x]?.baseSpecies ?? '')]).find(x => pokes[x])
  if (!id) { sumar(raros, m.id + '/' + m.name); return null }
  const it = toID(m.item ?? '')
  id = megaDe[id + '|' + it] ?? id
  return { id, it: objs[it] ? it : '', ab: pokes[id].base ? pokes[id].ab[0] : toID(m.ability ?? ''), na: m.nature ?? 'Serious', mv: (m.attacks ?? []).map(toID).filter(x => movs[x]) }
}
const pedidos = [...torneos, ...anteriores]
for (let i = 0; i < pedidos.length; i += 3) await Promise.all(pedidos.slice(i, i + 3).map(async t => {
  for (const j of await pedir(`${LIM}tournaments/${t.id}/standings`)) {
    const eq = (j.decklist ?? []).map(leer).filter(Boolean)
    if (eq.length < 4) continue
    if (t.date >= desde) n++
    if (t.date >= desde && eq.length === 6) muestra.push(eq)
    if (t.date >= desde) for (const m of eq) {
      const x = meta[m.id] ??= { c: 0, it: {}, ab: {}, mv: {}, na: {}, co: {} }
      x.c++; sumar(x.it, m.it); sumar(x.ab, m.ab); sumar(x.na, m.na); m.mv.forEach(v => sumar(x.mv, v)); eq.forEach(o => o.id !== m.id && sumar(x.co, o.id))
    }
    if (eq.length === 6 && j.placing && j.placing <= 8 && t.players >= MIN_EQUIPOS) equipos.push({ puesto: j.placing, de: t.players, torneo: t.name, fecha: t.date.slice(0, 10), p: eq })
  }
}))
if (n < 200) throw new Error(`Solo ${n} equipos de la ${reg}: no se cambian los datos`)

/* ---------- repartos de puntos ---------- */
const mes = [...indice.matchAll(/href="(\d{4}-\d{2})\/"/g)].map(m => m[1]).sort().at(-1)
const lista = await pedir(`https://www.smogon.com/stats/${mes}/chaos/`, 'text')
const ficheros = [...new Set([...lista.matchAll(/gen9championsvgc\d{4}reg(\w+?)(bo3)?-1760\.json/g)].map(m => m[0]))].sort()
const quiere = 'reg' + toID(reg)
const fichero = ficheros.filter(f => f.includes(quiere)).sort((a, b) => b.length - a.length)[0] ?? ficheros.at(-1)
const chaos = Object.fromEntries(Object.entries((await pedir(`https://www.smogon.com/stats/${mes}/chaos/${fichero}`)).data).map(([k, v]) => [toID(k), v]))

/* ---------- clasificatoria del juego: si falla, se sigue sin ella ---------- */
const habituales = Object.entries(meta).filter(([, x]) => x.c >= 8).sort((a, b) => b[1].c - a[1].c).slice(0, 60), clasif = {}
let ladder = null
try {
  const [indice, orden] = await Promise.all([pedir(LAD, 'json', 1), pedir(`${LAD}/rankings?format=Doubles`, 'json', 1)])
  const pos = Object.fromEntries(orden.rankings.map(x => [x.showdownId, x.position])), ids = [...new Set(habituales.map(([id]) => pokes[id].base ?? id))].filter(id => pos[id])
  const [d, m, a] = indice.dailyDataFolders[0].split('/')[1].split('_')
  for (let i = 0; i < ids.length; i += 6) await Promise.all(ids.slice(i, i + 6).map(async id => {
    const f = (await pedir(`${LAD}/battle/Doubles/${id}`, 'json', 1).catch(() => null))?.rows
    if (!f) return
    const de = (k, o) => f.filter(x => x.category === k && x.percentage_value > 0 && o[toID(x.name)]).map(x => [toID(x.name), x.percentage_value])
    clasif[id] = { pos: pos[id], it: de('held_item', objs), mv: de('move', movs), sp: f.filter(x => x.category === 'stat_points').map(x => [['hp', 'attack', 'defense', 'sp_atk', 'sp_def', 'speed'].map(k => +x[k + '_points'] || 0), x.percentage_value]).filter(([p, w]) => w > 0 && p.every(v => v <= 32) && p.reduce((s, v) => s + v, 0) <= 66) }
  }))
  if (Object.keys(clasif).length < ids.length / 2) throw new Error('faltan demasiados Pokémon')
  ladder = { fecha: `${a}-${m}-${d}` }
} catch (e) { console.log(`Sin datos de la clasificatoria (${e.message}): se usan los de Smogon`); for (const k in clasif) delete clasif[k] }

const STAT = { atk: 1, def: 2, spa: 3, spd: 4, spe: 5 }
/** Sin datos de reparto: dos repartos típicos según la naturaleza, marcados como estimación */
function estimar(na, mv) {
  const x = gen.natures.get(toID(na)), mas = STAT[x?.plus] ?? 0
  const fis = mv.reduce((s, [m, u]) => s + (movs[m].p ? (movs[m].c === 'P' ? u : -u) : 0), 0) > 0
  const v = (...pares) => { const s = [0, 0, 0, 0, 0, 0]; for (const [i, k] of pares) s[i] = k; return s }
  if (mas === 2 || mas === 4) return [[na, v([0, 32], [mas, 32], [6 - mas, 2]), 1]]
  const at = mas === 1 || mas === 3 ? mas : fis ? 1 : 3
  return mas === 5 ? [[na, v([0, 2], [at, 32], [5, 32]), 1]] : [[na, v([0, 2], [at, 32], [5, 32]), .5], [na, v([0, 32], [at, 32], [5, 2]), .5]]
}
function repartos(id, x, mv) {
  const S = {}
  for (const [k, w] of Object.entries(chaos[id]?.Spreads ?? {})) { const [na, p] = k.split(':'); (S[na] ??= []).push([p.split('/').map(Number), w]) }
  const v = []; let est = 0
  for (const [na, u] of top(x.na, x.c, 4, 5)) {
    const suyos = (clasif[pokes[id].base ?? id]?.sp ?? []).filter(([p]) => NAT[na] && casa(na, p))
    // a medias: la clasificatoria es actual pero de todos los niveles; Smogon es del mes pasado pero de nivel alto
    const j = {}, fuentes = [suyos.reduce((a, x) => a + x[1], 0) >= 3 ? suyos : [], S[na] ?? []].map(l => [...l].sort((a, b) => b[1] - a[1]).slice(0, 3)).filter(l => l.length)
    for (const l of fuentes) for (const [p, w] of l) sumar(j, p.join('/'), w / l.reduce((a, x) => a + x[1], 0))
    const s = Object.entries(j).map(([k, w]) => [k.split('/').map(Number), w]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = s.reduce((a, b) => a + b[1], 0)
    if (t > 0) for (const [p, w] of s) v.push([na, p, u * w / t])
    else { est += u; for (const [a, p, w] of estimar(na, mv)) v.push([a, p, u * w]) }
  }
  const t = v.reduce((a, b) => a + b[2], 0)
  return { v: v.sort((a, b) => b[2] - a[2]).slice(0, 8).map(([a, p, w]) => [a, p, Math.round(1000 * w / t) / 1000]), est: est > t / 2 }
}
const salida = habituales.map(([id, x]) => {
  const mv = top(x.mv, x.c, 12, 3)
  const lad = clasif[pokes[id].base ?? id]
  return { id, u: Math.round(1000 * x.c / n) / 10, ...(lad && { lad: { pos: lad.pos, it: lad.it, mv: lad.mv } }), it: top(x.it, x.c, 6, 2), ab: top(x.ab, x.c, 3, 2), mv, co: Object.fromEntries(top(x.co, x.c, 15, 8)), ...repartos(id, x, mv) }
})

equipos.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.puesto - b.puesto)
const fechas = torneos.map(t => t.date.slice(0, 10)).sort()
const datos = { fecha: new Date().toISOString().slice(0, 10), reg, torneos: { n: torneos.length, equipos: n, desde: fechas[0], hasta: fechas.at(-1) }, smogon: { mes, reg: fichero.match(/reg(\w)(\w)/).slice(1).join('-').toUpperCase() }, ladder, pokes, movs, objs, habs, meta: salida, equipos: equipos.slice(0, 300) }

/* ---------- vara de medir para la nota del equipo ---------- */
cargar(datos)
const cien = l => { const s = [...l].sort((a, b) => a - b); return Array.from({ length: 101 }, (_, i) => Math.round(1000 * s[Math.round(i * (s.length - 1) / 100)]) / 1000) }
// shortcut: 300 equipos repartidos bastan para los percentiles (unos 5 s), usar todos si hiciera falta afinar más
const paso = Math.max(1, muestra.length / 300), medidas = Array.from({ length: Math.min(300, muestra.length) }, (_, i) => medir(muestra[Math.floor(i * paso)].map(completar)))
datos.nota = { duelos: cien(medidas.map(x => x.duelos)), parejas: cien(medidas.map(x => x.parejas)) }
writeFileSync(SALIDA, JSON.stringify(datos))
console.log(`${reg}: ${Object.keys(pokes).length} Pokémon legales, ${torneos.length} torneos, ${n} equipos, ${salida.length} en el meta (${salida.filter(x => x.est).length} con reparto estimado), Smogon ${fichero} de ${mes}`)
if (Object.keys(raros).length) console.log('No reconocidos:', raros)
const sin = (o, f) => Object.entries(o).filter(([k]) => !f[k]?.n).map(([k]) => k)
console.log('Sin nombre en español:', { movimientos: sin(movs, esMov), objetos: sin(objs, esObj), habilidades: sin(habs, esHab) })
console.log('Sin explicación:', [habs, movs, objs].flatMap(o => Object.keys(o).filter(k => !o[k].d)))
