// Apartado Equipo
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { Importar } from './capturas.tsx'
import { Buscador, COLOR, Desplegable, Icono, Poke, Tipo, anadirEquipo, borrarEquipo, color, delTipo, fecha, objeto, pctNum, renombrarEquipo, type Cambiar, type Guardado } from './comun.tsx'
import { D, ENV, NAT, RIVALES, STATS, TIPOS, aguante, amenazas, antes, avisos, detalle, eficacia, exportar, grado, libres, lista, metaDe, minimo, nombre, nota, nuevo, num, parejas, pegada, pista, porque, puntosPara, remate, resultado, stat, velocidad, type Env, type Golpe, type Mon, type Rival } from './motor.ts'

/* ---------- cuentas de cada Pokémon contra el meta ---------- */
interface Cuentas { st: number[]; ag: string[]; ko: string[]; ve: string[] }
const memo = new Map<string, Cuentas>()
export function cuentas(m: Mon, env: Env): Cuentas {
  const k = JSON.stringify([m, env])
  let c = memo.get(k)
  if (!c) {
    const f = (p: (r: Rival) => number) => RIVALES.filter(r => p(r) >= .9).map(r => r.id)
    c = { st: [0, 1, 2, 3, 4].map(i => stat(m, i)).concat(velocidad(m, env, env.yo)), ag: f(r => aguante(m, r, env).p), ko: f(r => pegada(m, r, env).p), ve: f(r => antes(m, r, env)) }
    if (memo.size > 500) memo.clear()
    memo.set(k, c)
  }
  return c
}
export const algunos = (l: string[]) => l.length > 5 ? `${l.slice(0, 5).map(nombre).join(', ')} y ${l.length - 5} más` : lista(l.map(nombre))
export const Dif = ({ a, b }: { a: number; b?: number }) => b === undefined || a === b ? null : <span className={a > b ? 'mas' : 'menos'}> {a > b ? '+' : '−'}{Math.abs(a - b)}</span>

/** Lo último que se ha tocado y cómo estaba todo justo antes */
interface Ultimo { que: string; eq: Mon[]; env: Env }

/* ---------- estrategias ---------- */
type Clave = [string, (e: Env) => boolean, (e: Env, v: boolean) => Env]
const lado = (l: 'yo' | 'el', k: keyof Env['yo'], n: string): Clave => [n, e => e[l][k], (e, v) => ({ ...e, [l]: { ...e[l], [k]: v } })]
const uno = (c: 'clima' | 'campo', v: string, n: string): Clave => [n, e => e[c] === v, (e, on) => ({ ...e, [c]: on ? v : '' })]
export const RAPIDAS: Clave[] = [lado('yo', 'afin', 'Viento Afín'), ['Espacio Raro', e => e.raro, (e, v) => ({ ...e, raro: v })], lado('yo', 'refuerzo', 'Refuerzo'), lado('yo', 'intim', 'Intimidación')]
export const RESTO: [string, Clave[]][] = [
  ['Tu lado', [lado('yo', 'reflejo', 'Reflejo'), lado('yo', 'pantalla', 'Pantalla de Luz'), lado('yo', 'gastado', 'Liviano activado')]],
  ['Clima', [uno('clima', 'Sun', 'Sol'), uno('clima', 'Rain', 'Lluvia'), uno('clima', 'Sand', 'Arena'), uno('clima', 'Snow', 'Nieve')]],
  ['Campo', [uno('campo', 'Grassy', 'Hierba'), uno('campo', 'Psychic', 'Psíquico'), uno('campo', 'Electric', 'Eléctrico'), uno('campo', 'Misty', 'Niebla')]],
  ['Rival', [lado('el', 'afin', 'Viento Afín'), lado('el', 'refuerzo', 'Refuerzo'), lado('el', 'intim', 'Intimidación'), lado('el', 'reflejo', 'Reflejo'), lado('el', 'pantalla', 'Pantalla de Luz'), lado('el', 'gastado', 'Liviano activado')]],
]
export const activas = (env: Env) => RESTO.flatMap(([g, l]) => l.filter(c => c[1](env)).map(c => g === 'Rival' ? `${c[0]} del rival` : g === 'Campo' ? `Campo ${c[0]}` : c[0]))
function Estrategias({ env, poner }: { env: Env; poner: (e: Env, que: string) => void }) {
  const boton = (c: Clave, de = '') => <button key={c[0]} className="interruptor" aria-pressed={c[1](env)} onClick={() => poner(c[2](env, !c[1](env)), `${c[0]}${de}: ${c[1](env) ? 'desactivado' : 'activado'}`)}>{c[0]}</button>
  const mas = activas(env)
  return <section className="condiciones" aria-label="Estrategias">
    <span className="suave">¿Y si tuvieras…?</span>{RAPIDAS.map(c => boton(c))}
    <details className="menu"><summary className="interruptor">{mas.length ? `Más: ${mas.join(', ')}` : 'Clima, campo, pantallas y rival'}</summary><div className="caja">{RESTO.map(([g, l]) => <div key={g} className="grupo" role="group" aria-label={g}><span>{g}</span>{l.map(c => boton(c, g === 'Rival' ? ' del rival' : ''))}</div>)}</div></details>
    {env !== ENV && <button className="enlace" onClick={() => poner(ENV, 'Estrategias: todas desactivadas')}>Quitar todo</button>}
  </section>
}

/* ---------- menú de equipos ---------- */
function MenuEquipos({ g, cambiar, alCambiar }: { g: Guardado; cambiar: Cambiar; alCambiar: () => void }) {
  const [modo, setModo] = useState<'' | 'importar' | 'exportar' | 'renombrar' | 'borrar'>(''), [txt, setTxt] = useState(''), [aviso, setAviso] = useState<string[]>([])
  const e = g.equipos[g.act], menu = useRef<HTMLDetailsElement>(null)
  const anadir = (nombre: string, p: Mon[]) => { cambiar(anadirEquipo(nombre, p)); alCambiar() }
  const abrir = (m: typeof modo, t = '') => { setModo(m); setTxt(t); setAviso([]); menu.current?.removeAttribute('open') }
  const cerrar = () => setModo('')
  return <>
    <div className="equipos">
      <select aria-label="Equipo que editas" value={g.act} onChange={x => { cambiar(g => ({ ...g, act: +x.target.value })); alCambiar(); cerrar() }}>{g.equipos.map((x, i) => <option key={i} value={i}>{x.nombre}</option>)}</select>
      <button className="boton" onClick={() => abrir('importar')}>Importar equipo</button>
      <details className="menu" ref={menu}><summary className="interruptor">Más opciones</summary><div className="caja lista">
        <button onClick={() => { anadir(`Equipo ${g.equipos.length + 1}`, []); abrir('') }}>Nuevo equipo vacío</button>
        <button onClick={() => { anadir(`${e.nombre} (copia)`, e.p); abrir('') }}>Duplicar este</button>
        <button onClick={() => abrir('renombrar', e.nombre)}>Cambiar el nombre</button>
        <button onClick={() => abrir('exportar', exportar(e.p))} disabled={!e.p.length}>Copiar para compartir</button>
        <button onClick={() => abrir('borrar')}>Borrar este equipo</button>
      </div></details>
    </div>
    {modo && <section className="bloque ventana">
      {modo === 'renombrar' && <form onSubmit={x => { x.preventDefault(); if (txt.trim() && txt.trim() !== e.nombre) cambiar(renombrarEquipo(txt.trim())); cerrar() }}><label>Nombre del equipo <input autoFocus value={txt} maxLength={40} onChange={x => setTxt(x.target.value)} /></label> <button className="boton">Guardar</button> <button type="button" className="enlace" onClick={cerrar}>Cancelar</button></form>}
      {modo === 'borrar' && <><p>¿Borrar «{e.nombre}»? No se puede deshacer.</p><button className="boton peligro" onClick={() => { cambiar(borrarEquipo); alCambiar(); cerrar() }}>Borrar equipo</button> <button className="enlace" onClick={cerrar}>Cancelar</button></>}
      {modo === 'importar' && <><header className="entre"><h2>Importar equipo</h2><button className="enlace" onClick={cerrar}>Cerrar</button></header><Importar listo={(eq, dudas) => { anadir(`Equipo ${g.equipos.length + 1}`, eq); cerrar(); setAviso(dudas.length ? ['Equipo creado. Revisa esto:', ...dudas] : ['✓ Equipo creado.']) }} /></>}
      {modo === 'exportar' && <><p className="suave">Tu amigo puede importarlo aquí mismo o en Showdown.</p><textarea autoFocus rows={10} value={txt} readOnly aria-label="Texto del equipo" />
        <button className="boton" onClick={() => navigator.clipboard.writeText(txt).then(() => setAviso(['Copiado.']), () => setAviso(['El navegador no me deja copiar: selecciona el texto y pulsa Ctrl+C.']))}>Copiar</button> <button className="enlace" onClick={cerrar}>Cerrar</button></>}
    </section>}
    {aviso.length > 0 && <section className="bloque avisos" role="status"><button className="cerrar" aria-label="Cerrar" onClick={() => setAviso([])}>×</button>{aviso.map(a => <p key={a}>{a}</p>)}</section>}
  </>
}

/* ---------- editor de un Pokémon ---------- */
export const VERBO = ['aguantas a', 'debilitas de un golpe a', 'aguantas a', 'debilitas de un golpe a', 'aguantas a', 'atacas antes que']
// las dos fuentes recortan la cola: no salir en la lista no es un 0 %
const cuanto = (l: [string, number][], k: string) => { const u = l.find(x => x[0] === k)?.[1]; return u ? `${num(u)} %` : 'casi nadie' }
export const donde = (r: Rival | undefined, k: string, l: 'it' | 'mv') => r?.lad && <span className="donde">En torneos, {cuanto(r[l], k)}; en la clasificatoria, {cuanto(r.lad[l], k)}.</span>
function Editor({ m, dm, env, base, poner, agarrar, ver, buscar, quitar }: { m: Mon; dm: Mon; env: Env; base?: Mon; poner: (m: Mon, que: string, sigue?: boolean) => void; agarrar: () => void; ver: (it: string | null) => void; buscar: () => void; quitar: () => void }) {
  const p = D.pokes[m.id], r = metaDe(m.id), L = libres(m), [aviso, setAviso] = useState(''), [mirada, setMirada] = useState('')
  const pistas = useMemo(() => STATS.map((_, i) => pista(dm, i, env)), [dm, env])
  const its = r?.it.map(x => x[0]) ?? [], uso = (l: [string, number][] | undefined, k: string) => { const u = l?.find(x => x[0] === k)?.[1]; return u ? `${num(u)} %` : '' }
  const chipsObj = p.obj ? [p.obj] : [...new Set([...its, ...(m.it ? [m.it] : [])])], chipsMov = [...new Set([...m.mv, ...(r?.mv.map(x => x[0]) ?? [])])]
  const porNombre = (l: string[], o: Record<string, { n: string }>) => l.sort((a, b) => o[a].n.localeCompare(o[b].n, 'es'))
  const valor = (x: Mon, i: number) => i === 5 ? velocidad(x, env, env.yo) : stat(x, i)
  const mira = (id: string) => ({ onMouseEnter: () => setMirada(id), onFocus: () => setMirada(id), onBlur: () => setMirada('') }), lleno = m.mv.length > 3
  const vistaObj = chipsObj.includes(mirada) ? mirada : m.it, vistaMov = chipsMov.includes(mirada) ? mirada : ''
  const vista = p.ab.includes(mirada) ? mirada : D.habs[m.ab] ? m.ab : p.ab[0]
  function mover(i: number, quiere: number) {
    const v = Math.min(quiere, m.sp[i] + L)
    setAviso(quiere > v ? 'No quedan puntos libres: baja antes otra barra.' : '')
    if (v !== m.sp[i]) poner({ ...m, sp: m.sp.map((x, j) => j === i ? v : x) }, STATS[i], true)
  }
  return <section className="bloque editor" aria-label="Pokémon que editas" style={delTipo(p.t[0])}>
    <div className="quien"><div className="escena"><Poke id={m.id} ani titulo={nombre(m.id)} /></div><div>
      <header className="entre"><h2>{nombre(m.id)}<span className="tipos">{p.t.map(t => <Tipo key={t} t={t} />)}</span></h2><span><button className="enlace" onClick={buscar}>Cambiar</button><button className="enlace" onClick={quitar}>Quitar</button></span></header>
      <p className="suave">{r ? `Lo lleva el ${num(r.u)} % de los equipos de torneo.${r.lad ? ` Es el ${r.lad.pos}.º más usado en la clasificatoria del juego.` : ''}` : 'Casi nadie lo usa ahora mismo.'}</p>
      <h3>Habilidad {p.ab.length > 1 && <span className="suave">pasa el ratón para ver qué hace</span>}</h3>
      <div className="opciones habilidades" onMouseLeave={() => setMirada('')}>{p.ab.map(a => <button key={a} className="opcion" aria-pressed={a === m.ab} aria-describedby="explica" {...mira(a)} onClick={() => { if (a !== m.ab) poner({ ...m, ab: a }, `Habilidad: ${D.habs[a].n}`) }}>{D.habs[a].n} <small>{uso(r?.ab, a)}</small></button>)}</div>
      <p id="explica" className="explica"><b>{D.habs[vista].n}:</b> {D.habs[vista].d}</p>
      <div className="linea-campos">
        <label>Naturaleza <select value={m.na} onChange={e => poner({ ...m, na: e.target.value }, `Naturaleza: ${NAT[e.target.value][0]}`)}>{Object.entries(NAT).map(([k, [n, a, b]]) => <option key={k} value={k}>{n}{a !== b && ` (+${STATS[a]}, −${STATS[b]})`}</option>)}</select></label>
      </div>
    </div></div>
    <h3>Objeto <span className="suave">{p.obj ? 'fijo por la megaevolución' : 'pasa el ratón para ver qué hace y qué cambiaría'}</span></h3>
    <div className="opciones" onMouseLeave={() => { ver(null); setMirada('') }}>{chipsObj.map(it => <button key={it} className="opcion" aria-pressed={it === m.it} aria-describedby="explica-obj" {...mira(it)} onMouseEnter={() => { ver(it === m.it ? null : it); setMirada(it) }} onClick={() => { ver(null); if (it !== m.it) poner({ ...m, it }, `Objeto: ${objeto(it)}`) }}><Icono it={it} />{objeto(it)} <small>{!p.obj && uso(r?.it, it)}</small></button>)}
      {!p.obj && <select aria-label="Otro objeto" value="" onChange={e => poner({ ...m, it: e.target.value }, `Objeto: ${objeto(e.target.value)}`)}><option value="">Otro…</option>{porNombre(Object.keys(D.objs).filter(o => !D.objs[o].mega && !chipsObj.includes(o)), D.objs).map(o => <option key={o} value={o}>{D.objs[o].n}</option>)}</select>}</div>
    <p id="explica-obj" className="explica">{vistaObj ? <><b>{objeto(vistaObj)}:</b> {D.objs[vistaObj].d} {donde(r, vistaObj, 'it')}</> : 'No lleva objeto.'}</p>
    <h3>Movimientos <span className="suave">{m.mv.length} de 4, pasa el ratón para ver qué hacen</span></h3>
    <div className="opciones" onMouseLeave={() => setMirada('')}>{chipsMov.map(x => { const on = m.mv.includes(x), v = D.movs[x]; return <button key={x} className="opcion" style={delTipo(v.t)} aria-pressed={on} aria-disabled={!on && lleno} aria-describedby="explica-mov" {...mira(x)} onClick={() => (on || !lleno) && poner({ ...m, mv: on ? m.mv.filter(y => y !== x) : [...m.mv, x] }, `${on ? 'Quitado' : 'Añadido'}: ${v.n}`)}><i />{v.n} <small>{uso(r?.mv, x)}</small></button> })}
      {m.mv.length < 4 && <select aria-label="Otro movimiento" value="" onChange={e => poner({ ...m, mv: [...m.mv, e.target.value] }, `Añadido: ${D.movs[e.target.value].n}`)}><option value="">Otro…</option>{porNombre(p.mv.filter(x => !chipsMov.includes(x)), D.movs).map(x => <option key={x} value={x}>{D.movs[x].n} ({TIPOS[D.movs[x].t][0]}{D.movs[x].p ? `, ${D.movs[x].p}` : ''})</option>)}</select>}</div>
    <p id="explica-mov" className="explica">{vistaMov ? <><b>{D.movs[vistaMov].n}:</b> {detalle(vistaMov)} {donde(r, vistaMov, 'mv')}{lleno && !m.mv.includes(vistaMov) && <span className="duda"> Para elegirlo, quita antes uno de los cuatro.</span>}</> : 'Aquí verás qué hace cada movimiento.'}</p>
    <div className="puntos"><header className="entre"><h3>Puntos <span className={L ? 'duda' : 'suave'}>{L ? `te quedan ${L} de 66` : 'los 66 repartidos'}</span></h3>{r && <select aria-label="Repartos habituales" value="" onChange={e => { const v = r.v[+e.target.value]; poner({ ...m, na: v[0], sp: [...v[1]] }, 'Reparto habitual') }}><option value="">Usar un reparto habitual…</option>{r.v.map((v, i) => <option key={i} value={i}>{NAT[v[0]][0]}: {v[1].map((x, j) => x > 3 ? `${x} ${STATS[j]}` : '').filter(Boolean).join(', ')} ({pctNum(v[2])} %{r.est ? ', estimado' : ''})</option>)}</select>}</header>
      {aviso && <p className="duda" role="status">{aviso}</p>}
      {STATS.map((s, i) => { const [, mas, menos] = NAT[m.na], v = valor(m, i), h = pistas[i], d = dm.sp[i]
        return <div className="stat" key={s}><label htmlFor={`s${i}`}>{s}{mas !== menos && i === mas && <span className="mas" title="La naturaleza la sube un 10 %"> ▲</span>}{mas !== menos && i === menos && <span className="menos" title="La naturaleza la baja un 10 %"> ▼</span>}</label><span className="valor">{v}</span><span className="dif"><Dif a={v} b={base?.id === m.id ? valor(base, i) : undefined} /></span>
          <div className="carril">{h.mas > 0 && <span className="marca" style={{ left: `calc(10px + (100% - 20px)*${(d + h.mas) / 32})` }} />}<input type="range" id={`s${i}`} min={0} max={32} value={m.sp[i]} style={{ '--lleno': `${m.sp[i] / 32 * 100}%` } as React.CSSProperties} aria-valuetext={`${m.sp[i]} puntos, ${s} ${v}`} onPointerDown={agarrar} onFocus={agarrar} onChange={e => mover(i, +e.target.value)} /></div><span className="pts">{m.sp[i]}</span>
          <span className="ayuda">{h.mas > 0 && <>Con <b>{h.mas} más</b> {VERBO[i]} {algunos(h.quien)}. </>}{h.sobran > 0 && <>Puedes quitar <b>{h.sobran}</b> {i === 1 || i === 3 ? 'y debilitas de un golpe a los mismos' : 'sin perder a nadie'}.</>}</span></div> })}
    </div>
  </section>
}

/* ---------- panel de enfrentamientos ---------- */
type Vista = 'aguanto' | 'debilito' | 'primero'
export const textoRes = (def: boolean, p: number) => {
  const g = grado(p), n = pctNum(p)
  if (g === 'si') return `✓ ${def ? 'Lo aguantas' : 'Lo debilitas'}${p < .995 ? ` (${n} %)` : ''}`
  if (g === 'duda') return `~ ${def ? 'Lo aguantas' : 'Lo debilitas'} el ${n} %`
  return def ? `✕ No lo aguantas${p >= .005 ? ` (${n} %)` : ''}` : `✕ No de un golpe${p >= .005 ? ` (${n} %)` : ''}`
}
function Fila({ m, r, def, p, golpes, env, eq, mejorar }: { m: Mon; r: Rival; def: boolean; p: number; golpes: Golpe[]; env: Env; eq: Mon[]; mejorar: (m: Mon, que: string) => void }) {
  const [abierta, setAbierta] = useState(false), g = golpes[0], lo = g ? Math.max(0, 100 - g.lo) : 100, hi = g ? Math.max(0, 100 - g.hi) : 100
  return <details className="duelo" style={color(COLOR[grado(p)])} onToggle={e => setAbierta(e.currentTarget.open)}>
    <summary><Poke id={r.id} /><div><div className="linea"><span><b>{nombre(r.id)}</b> <span className="suave">{g ? D.movs[g.mv].n : 'no hace daño'}</span></span>{g && <span>quita {num(g.lo)}–{num(g.hi)} %</span>}</div><div className="vida"><div className="tal" style={{ width: `${lo}%` }} /><div className="fijo" style={{ width: `${hi}%` }} /></div></div><span className="fallo">{textoRes(def, p)}</span></summary>
    {abierta && <Detalle {...{ m, r, def, p, golpes, env, eq, mejorar }} />}
  </details>
}
export function Detalle({ m, r, def, p, golpes, env, eq, mejorar }: Parameters<typeof Fila>[0]) {
  const tipico = r.vs[0].m, g = golpes[0], L = libres(m)
  const arreglo = useMemo(() => {
    if (!g || p >= .9) return null
    if (def) { const s = puntosPara(m, r, env); return s && { t: [s.ps && `+${s.ps} PS`, s.d && `+${s.d} ${STATS[s.i]}`].filter(Boolean).join(' y '), c: s.ps + s.d, sp: m.sp.map((v, i) => v + (i === 0 ? s.ps : i === s.i ? s.d : 0)) } }
    const i = D.movs[g.mv].c === 'P' ? 1 : 3, k = minimo(m, i, r, env)
    return k ? { t: `+${k} ${STATS[i]}`, c: k, sp: m.sp.map((v, j) => v + (j === i ? k : 0)) } : null
  }, [m, r, env, def, p, g])
  const con = !def && p < .9 ? remate(m, eq, tipico, env) : []
  return <div className="detalle">
    {g && <p>{porque(def ? tipico : m, g.mv, def ? m : tipico)}</p>}
    {g && p < .9 && <p>{!arreglo ? (def ? 'Ni con todos los puntos en defensa lo aguantas: cambia de objeto, protégete o no lo dejes atacar.' : 'No basta con más puntos.') : arreglo.c > L ? `Con ${arreglo.t} lo conseguirías, pero te faltan ${arreglo.c - L} puntos libres.` : <button className="boton" onClick={() => mejorar({ ...m, sp: arreglo.sp }, `Puntos para ${def ? 'aguantar' : 'debilitar'} a ${nombre(r.id)}`)}>Poner {arreglo.t}</button>}</p>}
    {con.length > 0 && <p><span className="mas">En el mismo turno</span> lo debilitas junto a {lista(con.map(c => `${nombre(c.id)} (${D.movs[c.mv].n})`))}.</p>}
    <table><thead><tr><th>Ataque</th><th>{def ? 'Lo lleva' : ''}</th><th>Quita</th><th>{def ? 'Lo aguantas' : 'Lo debilitas'}</th></tr></thead><tbody>{golpes.map(x => <tr key={x.mv}><td><Tipo t={D.movs[x.mv].t} /> {D.movs[x.mv].n}</td><td>{def && `${num(x.uso)} %`}</td><td>{num(x.lo)}–{num(x.hi)} %</td><td>{pctNum(x.p)} %</td></tr>)}</tbody></table>
    <p className="suave">Lo que quita está calculado con el {nombre(r.id)} más habitual: {NAT[tipico.na][0]}, {objeto(tipico.it)}, {tipico.sp.map((x, i) => x > 3 ? `${x} ${STATS[i]}` : '').filter(Boolean).join(', ')}{r.est ? ' (reparto estimado: aún no hay datos suyos)' : ''}. El tanto por ciento cuenta sus {r.vs.length} versiones más usadas.</p>
  </div>
}
export function Primero({ m, eq, env, mejorar }: { m: Mon; eq: Mon[]; env: Env; mejorar: (m: Mon, que: string) => void }) {
  const l = RIVALES.map(r => ({ r, p: antes(m, r, env), v: velocidad(r.vs[0].m, env, env.el) })), g = [['Vas antes que', 'si'], ['Depende de sus puntos u objeto', 'duda'], ['Van antes que tú', 'no']] as const
  const prio = RIVALES.flatMap(r => r.mv.filter(([x, u]) => D.movs[x].pr! > 0 && D.movs[x].p && u >= 20).map(([x, u]) => ({ r, x, u })))
  return <>
    <p className="velocidad"><Poke id={m.id} tam={56} /><b>{velocidad(m, env, env.yo)}</b> <span>de Velocidad{env.raro ? '. Con Espacio Raro va primero el más lento' : ''}.{l.some(x => x.p < .9) && ' El número amarillo son los puntos que te faltan: pulsa para ponerlos.'}</span></p>
    {g.map(([t, k]) => { const s = l.filter(x => grado(x.p) === k).sort((a, b) => env.raro ? a.v - b.v : b.v - a.v); return <div key={k} className="tramo" style={color(COLOR[k])}><h3>{t} <span className="suave">{s.length}</span></h3><div className="fichas">{s.map(x => { const n = k === 'si' ? 0 : minimo(m, 5, x.r, env), puede = n > 0 && n <= libres(m); return <button key={x.r.id} className="ficha" disabled={!puede} title={`${nombre(x.r.id)}: ${x.v} de Velocidad${k === 'si' ? '' : n ? `. Te faltan ${n} puntos` : '. No basta con puntos'}`} onClick={() => mejorar({ ...m, sp: m.sp.map((v, i) => i === 5 ? v + n : v) }, `Velocidad para ir antes que ${nombre(x.r.id)}`)}><Poke id={x.r.id} tam={42} titulo={nombre(x.r.id)} />{x.v}{puede && <small>+{n}</small>}</button> })}</div></div> })}
    <details className="sub"><summary>Tu equipo, del primero al último</summary><div className="fichas">{[...eq].sort((a, b) => (velocidad(b, env, env.yo) - velocidad(a, env, env.yo)) * (env.raro ? -1 : 1)).map(x => <span key={x.id} className="ficha"><Poke id={x.id} tam={42} titulo={nombre(x.id)} />{velocidad(x, env, env.yo)}</span>)}</div></details>
    <details className="sub"><summary>Ataques que se adelantan a la Velocidad ({prio.length})</summary><ul className="prioridad">{prio.map(({ r, x, u }) => <li key={r.id + x}><Poke id={r.id} tam={32} /> {nombre(r.id)}: {D.movs[x].n} <span className="suave">{num(u)} %</span></li>)}</ul></details>
  </>
}
function Panel({ m, eq, env, mejorar }: { m: Mon; eq: Mon[]; env: Env; mejorar: (m: Mon, que: string) => void }) {
  const [vista, setVista] = useState<Vista>('aguanto'), [todos, setTodos] = useState(false), [orden, setOrden] = useState('uso'), def = vista === 'aguanto'
  const filas = useMemo(() => vista === 'primero' ? [] : RIVALES.map(r => ({ r, ...(def ? aguante(m, r, env) : pegada(m, r, env)) })), [m, env, vista])
  const dos = useMemo(() => def ? parejas(m, env) : [], [m, env, def])
  const n = (g: string) => filas.filter(f => grado(f.p) === g).length, ver = orden === 'uso' ? filas : [...filas].sort((a, b) => b.r.u * (1 - b.p) - a.r.u * (1 - a.p))
  return <section className="bloque" aria-label="Enfrentamientos">
    <div className="pestanas" role="tablist">{([['aguanto', '¿Qué aguanto?'], ['debilito', '¿A quién debilito?'], ['primero', '¿Quién va primero?']] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={vista === k} onClick={() => setVista(k)}>{t}</button>)}</div>
    {vista === 'primero' ? <Primero {...{ m, eq, env, mejorar }} /> : <>
      <div className="entre cuenta"><span><span className="mas">✓ {n('si')}</span> <span className="duda">~ {n('duda')}</span> <span className="menos">✕ {n('no')}</span></span><label className="suave">Ordenar por <select value={orden} onChange={e => setOrden(e.target.value)}><option value="uso">más usados</option><option value="peligro">los que más te cuestan</option></select></label></div>
      <p className="suave">{def ? 'La barra es la vida que te queda tras su ataque más peligroso.' : 'La barra es la vida que le queda tras tu mejor ataque.'} La parte rayada depende de la suerte. Pulsa una fila para ver por qué y cómo arreglarlo.</p>
      {dos.length > 0 && <details className="sub aviso"><summary>⚠ Cuidado: {dos.length === 1 ? 'hay una pareja habitual que te debilita' : `hay ${dos.length} parejas habituales que te debilitan`} atacando a la vez</summary><ul className="prioridad">{dos.map(x => <li key={x.a + x.b}><Poke id={x.a} tam={36} /><Poke id={x.b} tam={36} /> <span>{nombre(x.a)} ({D.movs[x.ma].n}) y {nombre(x.b)} ({D.movs[x.mb].n}) <span className="menos">{pctNum(x.p)} %</span></span></li>)}</ul></details>}
      {ver.slice(0, todos ? 99 : 12).map(f => <Fila key={vista + f.r.id} {...{ m, def, env, eq, mejorar }} {...f} />)}
      <button className="enlace" onClick={() => setTodos(!todos)}>{todos ? 'Ver solo los 12 primeros' : `Ver los ${filas.length} rivales`}</button></>}
  </section>
}

/* ---------- desplegables de equipo ---------- */
const NIVELES: [number, string][] = [[80, 'De los más sólidos'], [60, 'Nivel de torneo, bien armado'], [40, 'Nivel de torneo'], [20, 'Le falta para nivel de torneo'], [0, 'Tiene mucho que mejorar']]
export function Medidor({ eq, antes }: { eq: Mon[]; antes?: Mon[] }) {
  const x = useMemo(() => eq.length === 6 ? nota(eq) : null, [eq]), y = useMemo(() => antes?.length === 6 ? nota(antes) : null, [antes])
  const real = useMemo(() => resultado(eq), [eq])
  if (!x) return <p className="suave">Completa los seis Pokémon para ver la nota del equipo.</p>
  const color = x.total >= 40 ? 'mas' : x.total >= 20 ? 'duda' : 'menos'
  return <details className="bloque medidor">
    <summary><span>Nota del equipo</span><span><strong className={color}>{x.total}</strong>/100 <Dif a={x.total} b={y?.total} /></span><span className="regla" role="img" aria-label={`${x.total} de 100`}><i className={color} style={{ width: `${x.total}%` }} /></span><span className="suave">{NIVELES.find(n => x.total >= n[0])![1]}{real && <b className="logro">Estos seis quedaron {real.puesto}.º de {real.de} el {fecha(real.fecha)}</b>}</span></summary>
    <ul>
      <li><b>{x.duelos}</b> <span>Contra los rivales más usados: cómo le va a tu equipo uno contra uno, con tus puntos, objetos y ataques.</span></li>
      <li><b>{x.parejas}</b> <span>Compañeros: cuánto se llevan juntos tus Pokémon en los torneos. Una idea original saca menos aquí aunque sea buena.</span></li>
      {x.resta > 0 && <li><b className="menos">−{x.resta}</b> <span>Por los avisos de debajo: 5 puntos cada uno.</span></li>}
    </ul>
    <p className="suave">Desde 40, nivel de torneo; uno normal ronda los 70. Sirve para detectar equipos flojos, no para saber quién ganará. No ve la estrategia: Viento Afín, Espacio Raro, pantallas, clima… {real && 'Un buen resultado real dice más que esta nota.'}</p>
  </details>
}
export function Conjunto({ eq }: { eq: Mon[] }) {
  const am = useMemo(() => amenazas(eq), [eq]), [tipo, setTipo] = useState('')
  const quienes = (titulo: string, clase: string, f: (x: number) => boolean) => { const l = eq.map(m => ({ m, x: eficacia(tipo, D.pokes[m.id].t) })).filter(e => f(e.x)); return <div><h3 className={clase}>{titulo}</h3>{l.length ? <ul>{l.map(({ m, x }) => <li key={m.id}><Poke id={m.id} tam={56} /><b>{nombre(m.id)}</b><span className={clase}>{x ? `×${String(x).replace('.', ',')}` : 'Inmune'}</span></li>)}</ul> : <p className="suave">Ninguno.</p>}</div> }
  const tipos = Object.keys(TIPOS).map(t => { const e = eq.map(m => eficacia(t, D.pokes[m.id].t)); return { t, d: e.filter(x => x > 1).length, r: e.filter(x => x < 1).length } }), malos = tipos.filter(x => x.d >= 3)
  return <>
    <Desplegable titulo="Lo que más le cuesta a tu equipo" extra={am.length ? lista(am.slice(0, 3).map(a => nombre(a.r.id))) : 'Nada destacable'}>
      <ul className="amenazas">{am.map(({ r, ganan }) => <li key={r.id}><Poke id={r.id} tam={56} /><div><b>{nombre(r.id)}</b> <span className="suave">en el {num(r.u)} % de los equipos</span><br />{ganan.length ? `Solo ${ganan.length === 1 ? 'le gana' : 'le ganan'} ${lista(ganan.map(nombre))}.` : 'Ninguno de los tuyos le gana uno contra uno.'}</div></li>)}</ul>
    </Desplegable>
    <Desplegable titulo="Debilidades por tipo" extra={malos.length ? `Tres o más débiles a ${lista(malos.map(x => TIPOS[x.t][0]))}` : 'Bien repartidas'}>
      <p className="suave">Pulsa un tipo para ver cuáles de los tuyos son.</p>
      <div className="debilidades">{tipos.map(({ t, d, r }) => <button key={t} className={`celda ${d >= 3 ? 'riesgo' : ''}`} aria-pressed={tipo === t} onClick={() => setTipo(tipo === t ? '' : t)}><Tipo t={t} /><span><b className={d ? 'menos' : ''}>{d}</b> débiles</span><span><b className={r ? 'mas' : ''}>{r}</b> resisten</span></button>)}</div>
      {tipo && <div className="contra" aria-live="polite">{quienes(`Débiles a ${TIPOS[tipo][0]}`, 'menos', x => x > 1)}{quienes(`Resisten ${TIPOS[tipo][0]}`, 'mas', x => x < 1)}<p className="suave">El número es por cuánto se multiplica el daño. Solo cuenta los tipos, no las habilidades ni los objetos.</p></div>}
    </Desplegable>
  </>
}
export const Datos = () => <Desplegable titulo="De dónde salen los datos" extra={`${D.torneos.equipos} equipos de torneo, normativa ${D.reg}`}>
  <p>Quién se usa y con qué objeto, movimientos y naturaleza: {D.torneos.n} torneos de Limitless del {fecha(D.torneos.desde)} al {fecha(D.torneos.hasta)}. Se actualiza cada día.</p>
  <p>Los puntos de cada rival no se publican en los torneos. Salen {D.ladder ? <>a medias de la clasificatoria del juego, al {fecha(D.ladder.fecha)} (<a href="https://championsbattledata.com/" target="_blank" rel="noreferrer">datos de Pokémon Champions Battle Data</a>, web de aficionados, cada día), y</> : 'solo'} de las partidas de nivel alto de Showdown que recoge Smogon ({D.smogon.mes}, normativa {D.smogon.reg}, cada mes).</p>
  {D.ladder && <p>La clasificatoria junta cada Pokémon con sus megas, y publica por separado las naturalezas y los puntos: la app empareja los que tienen sentido juntos.</p>}
  <p>El daño lo calcula la calculadora oficial de Smogon, la misma que usa Showdown.</p>
</Desplegable>

export function Cambio({ u, eq, env, act, cerrar }: { u: Ultimo; eq: Mon[]; env: Env; act: number; cerrar: () => void }) {
  const m = eq[act], x = u.eq[act]
  if (!m || x?.id !== m.id) return null
  const a = cuentas(x, u.env), b = cuentas(m, env), si: string[] = [], no: string[] = []
  for (const [k, v] of [['ag', 'aguantas a'], ['ve', 'atacas antes que'], ['ko', 'debilitas de un golpe a']] as const) {
    const g = b[k].filter(i => !a[k].includes(i)), q = a[k].filter(i => !b[k].includes(i))
    if (g.length) si.push(`${v} ${algunos(g)}`)
    if (q.length) no.push(`${v} ${algunos(q)}`)
  }
  return <div className="cambio" aria-live="polite"><button className="cerrar" aria-label="Cerrar" onClick={cerrar}>×</button><p><b>{nombre(m.id)}. {u.que}</b></p>{si.map(t => <p key={t}><span className="mas">✓ Ahora</span> {t}</p>)}{no.map(t => <p key={t}><span className="menos">✕ Ya no</span> {t}</p>)}{!si.length && !no.length && <p className="suave">No cambia ningún enfrentamiento de este Pokémon.</p>}
    {m.it.startsWith('choice') && m.it !== x.it && <p className="duda">{objeto(m.it)}: quedas bloqueado en el primer movimiento que uses.</p>}</div>
}

/** Todo lo que hace el apartado Equipo, sin pantalla: la usan la interfaz de ordenador y la de móvil */
export function usarEquipo(g: Guardado, cambiar: Cambiar) {
  const eq = g.equipos[g.act].p
  const [sel, setSel] = useState(0), [buscando, setBuscando] = useState(false), [env, setEnv] = useState(ENV), [ultimo, setUltimo] = useState<Ultimo | null>(null), [previa, setPrevia] = useState<string | null>(null)
  const agarre = useRef<Mon[]>(eq), act = Math.min(sel, Math.max(0, eq.length - 1)), nuevoHueco = sel >= eq.length || buscando
  const guardar = (p: Mon[]) => cambiar(g => ({ ...g, equipos: g.equipos.map((e, i) => i === g.act ? { ...e, p } : e) }))
  const visto = useMemo(() => previa === null ? eq : eq.map((m, i) => i === act ? { ...m, it: previa } : m), [eq, previa, act])
  // las barras y botones responden al instante; los cálculos llegan un momento después
  const deq = useDeferredValue(visto), denv = useDeferredValue(env), listo = deq.length === eq.length && deq[act]?.id === eq[act]?.id
  const base = previa === null ? ultimo : { que: `Si llevara ${objeto(previa)}`, eq, env }, dbase = useDeferredValue(base)
  function poner(m: Mon, que: string, sigue = false) {
    const de = sigue ? agarre.current : eq, d = m.sp.map((v, i) => v - (de[act]?.sp[i] ?? 0)), i = STATS.indexOf(que)
    setUltimo({ que: i >= 0 ? `${que}: ${d[i] < 0 ? '−' : '+'}${Math.abs(d[i])} ${Math.abs(d[i]) === 1 ? 'punto' : 'puntos'}` : que, eq: de, env })
    guardar(eq.map((x, j) => j === act ? m : x))
  }
  const limpiar = () => { setUltimo(null); setPrevia(null); setBuscando(false) }
  function elegir(id: string) {
    const resto = eq.filter((_, i) => !(buscando && i === act)), m = nuevo(id, resto)
    guardar(buscando ? eq.map((x, i) => i === act ? m : x) : [...eq, m])
    limpiar()
    if (!buscando) setSel(eq.length)
  }
  const quitar = () => { guardar(eq.filter((_, i) => i !== act)); limpiar(); setSel(Math.max(0, act - 1)) }
  return { eq, act, sel, setSel, buscando, setBuscando, nuevoHueco, env, setUltimo, setPrevia, deq, denv, listo, dbase, poner, limpiar, elegir, quitar, agarrar: () => { agarre.current = eq }, estrategia: (e: Env, que: string) => { setUltimo({ que, eq, env }); setEnv(e) } }
}

export function Equipo({ g, cambiar }: { g: Guardado; cambiar: Cambiar }) {
  const { eq, act, sel, setSel, buscando, setBuscando, nuevoHueco, env, setUltimo, setPrevia, deq, denv, listo, dbase, poner, limpiar, elegir, quitar, agarrar, estrategia } = usarEquipo(g, cambiar)
  const av = avisos(eq)
  return <>
    <MenuEquipos g={g} cambiar={cambiar} alCambiar={() => { setSel(0); limpiar() }} />
    <section className="equipo" aria-label="Tu equipo">{Array.from({ length: 6 }, (_, j) => { const m = deq[j]
      if (!m || !eq[j]) return <button key={j} className="carta vacia" aria-pressed={sel === j && nuevoHueco} disabled={j > eq.length} onClick={() => { limpiar(); setSel(j) }}>+ Añadir Pokémon</button>
      const c = cuentas(m, denv), x = dbase?.eq[j]?.id === m.id ? cuentas(dbase.eq[j], dbase.env) : undefined, n = RIVALES.length
      return <button key={j} className="carta" style={delTipo(D.pokes[m.id].t[0])} aria-pressed={j === sel} onClick={() => { limpiar(); setSel(j) }}><span className="foto"><Poke id={m.id} tam={72} /></span><span><b>{nombre(m.id)}</b><span className="dato">{objeto(m.it)}</span><span className="dato">Antes que <strong>{c.ve.length}</strong>/{n}<Dif a={c.ve.length} b={x?.ve.length} /></span><span className="dato">Aguanta <strong>{c.ag.length}</strong>/{n}<Dif a={c.ag.length} b={x?.ag.length} /></span></span></button> })}</section>
    {eq.length > 0 && <Medidor eq={deq} antes={dbase?.eq} />}
    {av.map(a => <p key={a} className="duda" role="status">⚠ {a}</p>)}
    {eq.length > 0 && <Estrategias env={env} poner={estrategia} />}
    {nuevoHueco ? <section className="bloque"><Buscador titulo={buscando ? `Cambiar ${nombre(eq[act].id)} por…` : 'Añadir Pokémon'} elegir={elegir} equipo={buscando ? eq.filter((_, i) => i !== act) : eq} sugerencias cerrar={eq.length ? () => { setBuscando(false); setSel(act) } : undefined} /></section>
      : listo && <div className="trabajo">
        <Editor key={g.act + '/' + act + eq[act].id} m={eq[act]} dm={deq[act]} env={denv} base={dbase?.eq[act]} poner={poner} agarrar={agarrar} ver={setPrevia} buscar={() => setBuscando(true)} quitar={quitar} />
        <Panel m={deq[act]} eq={deq} env={denv} mejorar={poner} />
      </div>}
    {deq.length > 2 && <Conjunto eq={deq} />}
    <Datos />
    {dbase && listo && !nuevoHueco && <Cambio u={dbase} eq={deq} env={denv} act={act} cerrar={() => setUltimo(null)} />}
  </>
}
