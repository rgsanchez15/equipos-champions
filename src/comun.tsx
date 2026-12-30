// Piezas que comparten los tres apartados
import { useState, type CSSProperties, type ReactNode } from 'react'
import { sinRepetir } from './diario.ts'
import { D, RIVALES, TIPOS, especie, metaDe, nombre, num, sugerir, type Env, type Grado, type Mon } from './motor.ts'

export interface Equipo { nombre: string; p: Mon[] }
export interface Jugada { fecha: string; gano: boolean; motivo: string; nota: string; equipo: string; rivales: string[]
  /** Opcionales: lo que el jugador quiso contestar. En mios y suyos, los dos primeros son la salida */
  mios?: string[]; suyos?: string[]; mejor?: string; peor?: string; uso?: string[]; consejo?: boolean }
export interface Guardado { equipos: Equipo[]; act: number; partidas: Jugada[]; racha: number; mejor: number; tipos: Record<string, [number, number]> }
export const CLAVE = 'equipos-champions'
export type Cambiar = (f: (g: Guardado) => Guardado) => void
export const anadirEquipo = (nombre: string, p: Mon[]) => (g: Guardado): Guardado => ({ ...g, equipos: [...g.equipos, { nombre: sinRepetir(nombre, [...g.equipos.map(q => q.nombre), ...g.partidas.map(q => q.equipo)]), p }], act: g.equipos.length })
export const renombrarEquipo = (nombre: string) => (g: Guardado): Guardado => { const v = g.equipos[g.act].nombre, n = sinRepetir(nombre, [...g.equipos.map(q => q.nombre), ...g.partidas.map(q => q.equipo)]); return { ...g, equipos: g.equipos.map((q, i) => i === g.act ? { ...q, nombre: n } : q), partidas: g.partidas.map(q => q.equipo === v ? { ...q, equipo: n } : q) } }
export const borrarEquipo = (g: Guardado): Guardado => { const equipos = g.equipos.filter((_, i) => i !== g.act); return { ...g, equipos: equipos.length ? equipos : [{ nombre: 'Equipo 1', p: [] }], act: 0 } }

/* ---------- móvil: el botón «atrás» del teléfono cierra lo último que se abrió ---------- */
export const MOVIL = matchMedia('(max-width: 700px), (max-height: 500px) and (pointer: coarse)')
/** Móvil o tablet: pantallas que se manejan con el dedo. Una ventana pequeña de ordenador, con ratón, no entra */
export const TACTIL = matchMedia('(max-width: 700px), (max-width: 1600px) and (pointer: coarse)')
const pila: (() => void)[] = []
let cerrando = false
addEventListener('popstate', () => {
  cerrando = false
  const n = history.state?.n ?? 0
  if (n > pila.length) history.back() // «adelante» no reabre nada
  while (pila.length > n) pila.pop()!()
})
/** Apunta cómo cerrar lo que se acaba de abrir. En ordenador no hace nada */
export function capa(cerrar: () => void) {
  if (!TACTIL.matches) return
  history.scrollRestoration = 'manual'
  if (!pila.length) history.replaceState({ n: 0 }, '')
  pila.push(cerrar)
  history.pushState({ n: pila.length }, '')
}
export function volver(si?: () => void) { if (!pila.length) si?.(); else if (!cerrando) { cerrando = true; history.back() } }
export function cerrarCapas() { if (pila.length && !cerrando) { cerrando = true; history.go(-pila.length) } }

export const fecha = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })

export const COLOR: Record<Grado, string> = { si: 'var(--si)', duda: 'var(--duda)', no: 'var(--no)' }
export const color = (c: string) => ({ '--c': c }) as CSSProperties
export const delTipo = (t: string) => ({ '--tipo': TIPOS[t][1], '--sobre': ['ghost', 'dragon', 'dark', 'fighting'].includes(t) ? '#fff' : '#141a2b' }) as CSSProperties
export const Tipo = ({ t }: { t: string }) => <span className="tipo" style={delTipo(t)}>{TIPOS[t][0]}</span>
export const objeto = (it: string) => D.objs[it]?.n ?? 'Sin objeto'
export const pctNum = (p: number) => String(Math.floor(p * 100 + 1e-6)) // hacia abajo: nunca promete de más

const SPRITES = 'https://play.pokemonshowdown.com/sprites/'
export const Poke = ({ id, ani, tam = 46, titulo }: { id: string; ani?: boolean; tam?: number; titulo?: string }) =>
  <img key={id + ani} className="poke" src={`${SPRITES}${ani ? 'ani' : 'home'}/${D.pokes[id].img}.${ani ? 'gif' : 'png'}`} alt={titulo ?? ''} title={titulo} width={ani ? undefined : tam} height={ani ? undefined : tam} loading="lazy"
    onError={e => { const i = e.currentTarget; if (i.src.includes('/ani/')) i.src = `${SPRITES}home/${D.pokes[id].img}.png` }} />
export const Icono = ({ it }: { it: string }) => D.objs[it]?.s ? <img src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${D.objs[it].s}.png`} alt="" width={24} height={24} loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} /> : null

export const Desplegable = ({ titulo, extra, children, abierto }: { titulo: ReactNode; extra?: ReactNode; children: ReactNode; abierto?: boolean }) =>
  <details className="bloque plegado" open={abierto}><summary><h2>{titulo}</h2>{extra && <span className="suave">{extra}</span>}</summary><div className="dentro">{children}</div></details>

export const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Buscador de Pokémon: primero los que mejor encajan y los más usados */
export function Buscador({ elegir, equipo = [], sugerencias, cerrar, titulo }: { elegir: (id: string) => void; equipo?: Mon[]; sugerencias?: boolean; cerrar?: () => void; titulo: string }) {
  const [q, setQ] = useState(''), ya = new Set(equipo.map(m => especie(m.id))), b = llano(q.trim())
  const todos = [...RIVALES.map(r => r.id), ...Object.keys(D.pokes).filter(id => !metaDe(id))].filter(id => !ya.has(especie(id)) && (!b || llano(nombre(id)).includes(b)))
  const sug = sugerencias && !b ? sugerir(equipo) : []
  return <div className="buscador">
    {titulo && <header className="entre"><h2>{titulo}</h2>{cerrar && <button className="enlace" onClick={cerrar}>Cancelar</button>}</header>}
    <input type="search" autoFocus={!TACTIL.matches} placeholder="Escribe un nombre" aria-label="Buscar Pokémon" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && b && todos[0]) elegir(todos[0]) }} />
    {sug.length > 0 && <><h3>{equipo.length ? 'Los que mejor encajan con tu equipo' : 'Buenos para empezar'}</h3>
      <div className="sugeridos">{sug.map(s => <button key={s.id} className="sugerido" onClick={() => elegir(s.id)}><Poke id={s.id} tam={52} /><span><b>{nombre(s.id)}</b><span className="suave">{s.porque[0].toUpperCase() + s.porque.slice(1)}.</span></span></button>)}</div>
      <h3>Los más usados</h3></>}
    <div className="rejilla">{todos.slice(0, 24).map(id => <button key={id} className="hallado" onClick={() => elegir(id)}><Poke id={id} tam={56} /><b>{nombre(id)}</b><span className="suave">{metaDe(id) ? `${num(metaDe(id)!.u)} %` : 'poco usado'}</span></button>)}</div>
    {!todos.length && <p className="suave">No hay ninguno con ese nombre en la normativa {D.reg}. Revisa si está bien escrito o si ya lo llevas.</p>}
  </div>
}
export type { Env, Mon }
