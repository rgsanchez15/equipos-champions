// Interfaz de móvil y tablet: el apartado Equipo en dos niveles (los seis y la ficha de uno), paneles que suben y barra inferior.
// La lógica es la misma que en ordenador (usarEquipo); aquí solo hay pantalla.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Importar } from './capturas.tsx'
import { Buscador, COLOR, Icono, Poke, Tipo, anadirEquipo, borrarEquipo, capa, cerrarCapas, color, delTipo, llano, objeto, pctNum, renombrarEquipo, volver, type Cambiar, type Guardado } from './comun.tsx'
import { Cambio, Conjunto, Datos, Detalle, Dif, Medidor, Primero, RAPIDAS, RESTO, VERBO, activas, algunos, donde, usarEquipo } from './equipo.tsx'
import { D, ENV, NAT, RIVALES, STATS, aguante, avisos, deEstado, detalle, exportar, grado, libres, metaDe, nombre, num, parejas, pegada, pista, stat, velocidad, type Env, type Golpe, type Mon, type Rival } from './motor.ts'

/* ---------- piezas ---------- */
const TRAZO: Record<string, ReactNode> = {
  equipo: <><circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" /></>,
  partida: <path d="M4 4l11 11m-3 3l6-6m-1 5l3 3M20 4l-5.500 5.500M9.500 14.500L6 18m-2-4l6 6m-5-3l-2 2" />,
  entrenar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  torneos: <path d="M8 4h8v6a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v4m-4 2h8" />,
  atras: <path d="M15 5l-7 7 7 7" />, sigue: <path d="M9 5l7 7-7 7" />, abajo: <path d="M6 9l6 6 6-6" />, cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  mas: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="4" />, anadir: <path d="M12 5v14M5 12h14" />,
}
const Trazo = ({ k }: { k: string }) => <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">{TRAZO[k]}</svg>

export const BarraMovil = ({ l, ap, ir }: { l: readonly (readonly [string, string])[]; ap: string; ir: (k: string) => void }) =>
  <nav className="barra">{l.map(([k, t]) => <button key={k} aria-current={ap === k ? 'page' : undefined} onClick={() => ir(k)}><Trazo k={k} />{t}</button>)}</nav>

/** Panel que sube desde abajo. Se cierra con la cruz, tocando fuera o con «atrás» */
export function Hoja({ titulo, alta, cerrar, children }: { titulo: string; alta?: boolean; /** Solo hace falta si también se abre en ordenador */ cerrar?: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null), abierta = useRef(0)
  useEffect(() => { if (!r.current!.open) { r.current!.showModal(); abierta.current = performance.now() } }, [])
  return <dialog ref={r} className={`hoja ${alta ? 'alta' : ''}`} aria-label={titulo} onClose={() => volver(cerrar)} onClick={e => { if (e.target === r.current && performance.now() - abierta.current > 500) volver(cerrar) /* un doble toque al abrir no lo cierra */ }}>
    <div className="hoja-dentro"><header><h2>{titulo}</h2><button className="redondo" aria-label="Cerrar" onClick={() => volver(cerrar)}><Trazo k="cerrar" /></button></header><div className="hoja-cuerpo">{children}</div></div>
  </dialog>
}
const Opcion = ({ on, t, izq, uso, children, tocar, estilo }: { on?: boolean; t: string; izq?: ReactNode; uso?: number; children?: ReactNode; tocar: () => void; estilo?: CSSProperties }) =>
  <button className="fila-op" aria-pressed={on} style={estilo} onClick={tocar}>{izq}<span><b>{t}</b>{children && <span className="suave">{children}</span>}</span>{uso !== undefined && <span className="uso">{num(uso)} %</span>}</button>

/** Los habituales con su explicación y, debajo, todos los demás con buscador */
function Elegir({ habituales, resto, pinta, titulo }: { habituales: string[]; resto: string[]; pinta: (id: string) => ReactNode; titulo: (id: string) => string }) {
  const [q, setQ] = useState(''), b = llano(q.trim()), pasa = (l: string[]) => b ? l.filter(id => llano(titulo(id)).includes(b)) : l
  const a = pasa(habituales), z = pasa([...resto].sort((x, y) => titulo(x).localeCompare(titulo(y), 'es')))
  return <>
    {resto.length > 0 && <input type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre" value={q} onChange={e => setQ(e.target.value)} />}
    {a.map(pinta)}{z.length > 0 && <h3>{b ? 'Menos usados' : 'Todos los demás'}</h3>}{z.map(pinta)}{!a.length && !z.length && <p className="suave">No hay ninguno con ese nombre.</p>}
  </>
}

/* ---------- pestañas de la ficha ---------- */
type Poner = (m: Mon, que: string, sigue?: boolean) => void
const Dato = ({ t, v, izq, children, tocar }: { t: string; v: string; izq?: ReactNode; children?: ReactNode; tocar?: () => void }) =>
  <button className="dato-m" disabled={!tocar} onClick={tocar}><span className="suave">{t}</span><b>{izq}{v}</b>{tocar && <Trazo k="sigue" />}{children && <span className="explica-m">{children}</span>}</button>

function Ficha({ m, abrir }: { m: Mon; abrir: (h: string) => void }) {
  const p = D.pokes[m.id], ab = D.habs[m.ab] ? m.ab : p.ab[0]
  return <>
    <div className="movs">{Array.from({ length: Math.min(4, m.mv.length + 1) }, (_, i) => { const x = m.mv[i], v = D.movs[x]
      return v ? <button key={i} className="mov" style={delTipo(v.t)} onClick={() => abrir(`mv${i}`)}><i /><b>{v.n}</b><span className="suave">{deEstado(x) ? 'Estado' : v.c === 'P' ? 'Físico' : 'Especial'}</span><span className="pot">{v.p > 1 ? v.p : ''}</span></button>
        : <button key={i} className="mov vacio" onClick={() => abrir(`mv${i}`)}><Trazo k="anadir" /> Añadir movimiento</button> })}</div>
    <Dato t="Objeto" v={objeto(m.it)} izq={<Icono it={m.it} />} tocar={p.obj ? undefined : () => abrir('it')}>{D.objs[m.it]?.d}</Dato>
    <Dato t="Habilidad" v={D.habs[ab].n} tocar={p.ab.length > 1 ? () => abrir('ab') : undefined}>{D.habs[ab].d}</Dato>
  </>
}

function Puntos({ m, dm, env, base, poner, agarrar, abrir }: { m: Mon; dm: Mon; env: Env; base?: Mon; poner: Poner; agarrar: () => void; abrir: (h: string) => void }) {
  const L = libres(m), [, mas, menos] = NAT[m.na], pistas = useMemo(() => STATS.map((_, i) => pista(dm, i, env)), [dm, env])
  const valor = (x: Mon, i: number) => i === 5 ? velocidad(x, env, env.yo) : stat(x, i)
  const mover = (i: number, quiere: number, sigue: boolean) => { const v = Math.max(0, Math.min(quiere, 32, m.sp[i] + L)); if (v !== m.sp[i]) poner({ ...m, sp: m.sp.map((x, j) => j === i ? v : x) }, STATS[i], sigue) }
  return <>
    <div className="quedan"><p><b className={L ? 'duda' : ''}>{L}</b> <span className="suave">{L === 1 ? 'punto libre' : 'puntos libres'} de 66</span></p>{metaDe(m.id) && <button className="boton claro" onClick={() => abrir('reparto')}>Repartos habituales</button>}</div>
    <Dato t="Naturaleza" v={NAT[m.na][0]} tocar={() => abrir('na')}>{mas === menos ? 'No cambia nada' : <>Sube <span className="mas">{STATS[mas]}</span> y baja <span className="menos">{STATS[menos]}</span></>}</Dato>
    {STATS.map((s, i) => { const v = valor(m, i), h = pistas[i]
      return <div className="stat-m" key={s}>
        <label htmlFor={`m${i}`}>{s}{mas !== menos && i === mas && <span className="mas" title="La naturaleza la sube"> ▲</span>}{mas !== menos && i === menos && <span className="menos" title="La naturaleza la baja"> ▼</span>}</label>
        <span className="valor-m">{v}<Dif a={v} b={base?.id === m.id ? valor(base, i) : undefined} /></span>
        <span className="pasos"><button aria-label={`Quitar un punto a ${s}`} disabled={!m.sp[i]} onClick={() => mover(i, m.sp[i] - 1, false)}>−</button><b>{m.sp[i]}</b><button aria-label={`Poner un punto en ${s}`} disabled={!L || m.sp[i] > 31} onClick={() => mover(i, m.sp[i] + 1, false)}>+</button></span>
        <div className="carril">{h.mas > 0 && <span className="marca" style={{ left: `calc(14px + (100% - 28px)*${(dm.sp[i] + h.mas) / 32})` }} />}<input type="range" id={`m${i}`} min={0} max={32} value={m.sp[i]} style={{ '--lleno': `${m.sp[i] / 32 * 100}%` } as CSSProperties} aria-valuetext={`${m.sp[i]} puntos, ${s} ${v}`} onPointerDown={agarrar} onFocus={agarrar} onChange={e => mover(i, +e.target.value, true)} /></div>
        {h.mas > 0 ? <p className="suave">Con <b>{h.mas} más</b> {VERBO[i]} {algunos(h.quien)}.</p> : h.sobran > 0 && <p className="suave">Te sobran <b>{h.sobran}</b>: sin ellos {i === 1 || i === 3 ? 'debilitas de un golpe a los mismos' : 'no pierdes a nadie'}.</p>}
      </div> })}
  </>
}

const GRADOS = [['si', '✓'], ['duda', '~'], ['no', '✕']] as const
interface Duelo { r: Rival; p: number; golpes: Golpe[] }
function Rivales({ m, env, def, ver, abrir }: { m: Mon; env: Env; def: boolean; ver: (d: Duelo) => void; abrir: (h: string) => void }) {
  const [solo, setSolo] = useState(''), [todos, setTodos] = useState(false)
  const l = useMemo<Duelo[]>(() => RIVALES.map(r => ({ r, ...(def ? aguante(m, r, env) : pegada(m, r, env)) })), [m, env, def]), dos = useMemo(() => def ? parejas(m, env) : [], [m, env, def])
  const v = l.filter(f => !solo || grado(f.p) === solo), que = { si: def ? 'aguantas' : 'debilitas', duda: 'depende', no: def ? 'no aguantas' : 'no de un golpe' }
  return <>
    <div className="recuento" role="group" aria-label="Ver solo">{GRADOS.map(([k, s]) => <button key={k} style={color(COLOR[k])} aria-pressed={solo === k} onClick={() => setSolo(solo === k ? '' : k)}><b>{s} {l.filter(f => grado(f.p) === k).length}</b><span>{que[k]}</span></button>)}</div>
    {dos.length > 0 && <button className="aviso-m" onClick={() => abrir('parejas')}><span>⚠</span><span>{dos.length === 1 ? 'Una pareja habitual te debilita' : `${dos.length} parejas habituales te debilitan`} atacando a la vez</span><Trazo k="sigue" /></button>}
    <p className="suave leyenda">{def ? 'Vida que te queda tras su ataque más peligroso' : 'Vida que le queda tras tu mejor ataque'}. Lo rayado depende de la suerte.</p>
    {v.slice(0, todos ? 99 : 12).map(f => { const g = f.golpes[0], q = (x?: number) => `${x === undefined ? 100 : Math.max(0, 100 - x)}%`, k = grado(f.p)
      return <button key={f.r.id} className="rival-m" style={color(COLOR[k])} onClick={() => ver(f)}><Poke id={f.r.id} tam={52} />
        <span className="linea-m"><b>{nombre(f.r.id)}</b><b className="res">{GRADOS.find(x => x[0] === k)![1]}{f.p < .995 && ` ${pctNum(f.p)} %`}</b></span>
        <span className="vida"><span className="tal" style={{ width: q(g?.lo) }} /><span className="fijo" style={{ width: q(g?.hi) }} /></span>
        <span className="linea-m suave"><span>{g ? D.movs[g.mv].n : 'No hace daño'}</span>{g && <span>quita {num(g.lo)}–{num(g.hi)} %</span>}</span></button> })}
    {!v.length && <p className="suave">Ninguno.</p>}
    {v.length > 12 && <button className="boton claro ancho-m" onClick={() => setTodos(!todos)}>{todos ? 'Ver solo los 12 primeros' : `Ver los ${v.length}`}</button>}
  </>
}

/* ---------- apartado Equipo ---------- */
const PESTANAS = [['ficha', 'Ficha'], ['puntos', 'Puntos'], ['aguanto', 'Aguanto'], ['debilito', 'Debilito'], ['primero', 'Velocidad']] as const
const LADOS = [['Tu equipo', [...RAPIDAS, ...RESTO[0][1]]], ...RESTO.slice(1)] as typeof RESTO

export function EquipoMovil({ g, cambiar, normativa, tablet }: { g: Guardado; cambiar: Cambiar; normativa: string; tablet: boolean }) {
  const q = usarEquipo(g, cambiar), { eq, deq, act, env, denv, dbase, poner, limpiar } = q, e = g.equipos[g.act]
  const [dentro, setDentro] = useState(false), [pes, setPes] = useState<string>('ficha'), [der, setDer] = useState<string>('aguanto'), [hoja, setHoja] = useState(''), [duelo, setDuelo] = useState<Duelo | null>(null), [txt, setTxt] = useState(''), [aviso, setAviso] = useState<string[]>([])
  const alto = useRef(0), heroe = useRef<HTMLElement>(null)
  // al volver de la ficha, los seis siguen donde estaban
  useLayoutEffect(() => { scrollTo(0, dentro ? 0 : alto.current) }, [dentro])
  const abrir = (h: string, t = '') => { if (!hoja) capa(() => { setHoja(''); q.setBuscando(false) }); setTxt(t); setHoja(h) }
  const entrar = (i: number) => { alto.current = scrollY; limpiar(); q.setSel(i); setPes('ficha'); setAviso([]); setDentro(true); capa(() => { setDentro(false); q.setUltimo(null) }) }
  const elige = (m: Mon, que: string) => { poner(m, que); volver() }
  const otro = () => { q.setSel(0); limpiar(); volver() }
  const anadir = (n: string, p: Mon[]) => { cambiar(anadirEquipo(n, p)); otro() }
  const m = eq[act], dm = q.listo ? deq[act] : m, vista = dentro && !!m, r = m && metaDe(m.id), p = m && D.pokes[m.id]
  // en tablet hay dos columnas: a la izquierda se toca el Pokémon y a la derecha se ve qué consigue
  const izq = tablet && pes !== 'puntos' ? 'ficha' : pes, def = (tablet ? der : pes) === 'aguanto'
  const pestanas = (l: readonly (readonly [string, string])[], on: string, ir: (k: string) => void) => <div className="pest-m" role="tablist">{l.map(([k, t]) => <button key={k} role="tab" aria-selected={on === k} onClick={() => ir(k)}>{t}</button>)}</div>
  const cuerpo = (k: string) => <section className="cuerpo-m" key={act + k}>
    {k !== 'ficha' && !(tablet && k === 'puntos') && <button className="ysi" aria-pressed={encendidas.length > 0} onClick={() => abrir('env')}><span className="suave">¿Y si…?</span> <b>{encendidas.join(', ') || 'Viento Afín, clima, pantallas'}</b><Trazo k="sigue" /></button>}
    {k === 'ficha' ? <Ficha m={m} abrir={abrir} />
      : k === 'puntos' ? <Puntos {...{ m, dm, env: denv, poner, abrir }} base={dbase?.eq[act]} agarrar={q.agarrar} />
      : k === 'primero' ? <Primero m={dm} eq={deq} env={denv} mejorar={poner} />
      : <Rivales m={dm} env={denv} def={k === 'aguanto'} abrir={abrir} ver={d => { setDuelo(d); abrir('duelo') }} />}
  </section>
  const encendidas = [...RAPIDAS.filter(c => c[1](env)).map(c => c[0]), ...activas(env)]

  return <>
    {!vista ? <>
      <header className="cab-m"><button className="nombre-m" onClick={() => abrir('equipos')}><h1>{e.nombre}</h1><Trazo k="abajo" /></button><button className="redondo" aria-label="Opciones del equipo" onClick={() => abrir('opciones')}><Trazo k="mas" /></button></header>
      {aviso.length > 0 && <section className="nota-m" role="status">{aviso.map(a => <p key={a}>{a}</p>)}<button className="enlace" onClick={() => setAviso([])}>Entendido</button></section>}
      <section className="seis-m" aria-label="Tu equipo">{Array.from({ length: 6 }, (_, j) => { const x = eq[j]
        return x ? <button key={j} className="pieza" style={delTipo(D.pokes[x.id].t[0])} onClick={() => entrar(j)}><Poke id={x.id} tam={104} /><b>{nombre(x.id)}</b><span>{objeto(x.it)}</span></button>
          : j === eq.length ? <button key={j} className="pieza hueco-m" onClick={() => { q.setSel(j); abrir('buscar') }}><Trazo k="anadir" />Añadir Pokémon</button> : <span key={j} className="pieza hueco-m" /> })}</section>
      <div className="lado-m">{eq.length > 0 && <Medidor eq={deq} />}
      {avisos(eq).map(a => <p key={a} className="aviso-m" role="status"><span>⚠</span><span>{a}</span></p>)}
      <div className="plegados">{deq.length > 2 && <Conjunto eq={deq} />}<Datos /></div>
      <p className="suave pie-m">{normativa}</p></div>
    </> : <div className="ficha-m" style={delTipo(p.t[0])}>
      <header className="heroe" ref={heroe}>
        <div className="carrusel"><button className="redondo" aria-label="Volver al equipo" onClick={() => volver()}><Trazo k="atras" /></button>
          <div>{eq.map((x, i) => <button key={i} aria-label={nombre(x.id)} aria-pressed={i === act} onClick={() => { limpiar(); q.setSel(i) }}><Poke id={x.id} tam={38} /></button>)}</div>
          <button className="redondo" aria-label={`Opciones de ${nombre(m.id)}`} onClick={() => abrir('mas')}><Trazo k="mas" /></button></div>
        <div className="quien-m"><div><h1>{nombre(m.id)}</h1><p className="tipos-m">{p.t.map(t => <Tipo key={t} t={t} />)}</p><p>{r ? <><b>{num(r.u)} %</b> en torneos{r.lad && <><br /><b>{r.lad.pos}.º</b> en la clasificatoria</>}</> : 'Casi nadie lo usa'}</p></div><Poke key={m.id} id={m.id} ani titulo={nombre(m.id)} /></div>
      </header>
      {tablet ? <div className="paneles-m"><div>{pestanas(PESTANAS.slice(0, 2), izq, setPes)}{cuerpo(izq)}</div><div>{pestanas(PESTANAS.slice(2), der, setDer)}{cuerpo(der)}</div></div>
        : <>{pestanas(PESTANAS, pes, k => { setPes(k); q.setUltimo(null); scrollTo(0, Math.min(scrollY, heroe.current!.offsetHeight)) })}{cuerpo(pes)}</>}
      {dbase && q.listo && !hoja && <Cambio u={dbase} eq={deq} env={denv} act={act} cerrar={() => q.setUltimo(null)} />}
    </div>}

    {hoja === 'equipos' && <Hoja titulo="Tus equipos">
      {g.equipos.map((x, i) => <button key={i} className="fila-op" aria-pressed={i === g.act} onClick={() => { cambiar(y => ({ ...y, act: i })); otro() }}><span><b>{x.nombre}</b><span className="minis">{x.p.length ? x.p.map(y => <Poke key={y.id} id={y.id} tam={40} />) : <span className="suave">Vacío</span>}</span></span></button>)}
      <div className="botones-m"><button className="boton" onClick={() => abrir('importar')}>Importar equipo</button><button className="boton claro" onClick={() => anadir(`Equipo ${g.equipos.length + 1}`, [])}>Nuevo equipo vacío</button></div>
    </Hoja>}
    {hoja === 'opciones' && <Hoja titulo={e.nombre}>
      <Opcion t="Importar equipo" tocar={() => abrir('importar')}>Con capturas del juego o texto de Showdown</Opcion>
      {eq.length > 0 && <Opcion t="Compartir" tocar={() => abrir('exportar', exportar(eq))}>Para un amigo o para Showdown</Opcion>}
      <Opcion t="Cambiar el nombre" tocar={() => abrir('renombrar', e.nombre)} />
      <Opcion t="Duplicar" tocar={() => anadir(`${e.nombre} (copia)`, e.p)}>Para probar cambios sin perder el original</Opcion>
      <Opcion t="Borrar equipo" tocar={() => abrir('borrar')} />
    </Hoja>}
    {hoja === 'renombrar' && <Hoja titulo="Nombre del equipo"><form onSubmit={x => { x.preventDefault(); if (txt.trim() && txt.trim() !== e.nombre) cambiar(renombrarEquipo(txt.trim())); volver() }}><input autoFocus aria-label="Nombre del equipo" value={txt} maxLength={40} onChange={x => setTxt(x.target.value)} /><div className="botones-m"><button className="boton">Guardar</button></div></form></Hoja>}
    {hoja === 'borrar' && <Hoja titulo={`¿Borrar «${e.nombre}»?`}><p>No se puede deshacer.</p><div className="botones-m"><button className="boton peligro" onClick={() => { cambiar(borrarEquipo); otro() }}>Borrar equipo</button><button className="boton claro" onClick={() => volver()}>Conservarlo</button></div></Hoja>}
    {hoja === 'importar' && <Hoja alta titulo="Importar equipo"><Importar listo={(l, dudas) => { anadir(`Equipo ${g.equipos.length + 1}`, l); setAviso(dudas.length ? ['Equipo creado. Revisa esto:', ...dudas] : ['✓ Equipo creado.']) }} /></Hoja>}
    {hoja === 'exportar' && <Hoja titulo="Compartir equipo"><p className="suave">Quien lo reciba puede pegarlo en «Importar equipo» o en Showdown.</p><textarea rows={9} value={txt} readOnly aria-label="Texto del equipo" /><Compartir txt={txt} titulo={e.nombre} /></Hoja>}
    {hoja === 'buscar' && <Hoja alta titulo={q.buscando ? `Cambiar ${nombre(m.id)} por…` : 'Añadir Pokémon'}><Buscador titulo="" sugerencias equipo={q.buscando ? eq.filter((_, i) => i !== act) : eq} elegir={id => { q.elegir(id); volver() }} /></Hoja>}
    {vista && hoja === 'mas' && <Hoja titulo={nombre(m.id)}>
      <Opcion t="Cambiar por otro Pokémon" tocar={() => { q.setBuscando(true); abrir('buscar') }} />
      <Opcion t="Quitar del equipo" tocar={() => { q.quitar(); setHoja(''); setDentro(false); cerrarCapas() }} />
    </Hoja>}
    {vista && hoja === 'ab' && <Hoja titulo="Habilidad">{p.ab.map(a => <Opcion key={a} on={a === m.ab} t={D.habs[a].n} uso={r?.ab.find(x => x[0] === a)?.[1]} tocar={() => a === m.ab ? volver() : elige({ ...m, ab: a }, `Habilidad: ${D.habs[a].n}`)}>{D.habs[a].d}</Opcion>)}</Hoja>}
    {vista && hoja === 'na' && <Hoja alta titulo="Naturaleza">{Object.entries(NAT).map(([k, [n, a, b]]) => <Opcion key={k} on={k === m.na} t={n} tocar={() => k === m.na ? volver() : elige({ ...m, na: k }, `Naturaleza: ${n}`)}>{a === b ? 'No cambia nada' : `Sube ${STATS[a]}, baja ${STATS[b]}`}</Opcion>)}</Hoja>}
    {vista && r && hoja === 'reparto' && <Hoja titulo="Repartos habituales">{r.est && <p className="duda">Estimados: aún no hay datos suyos.</p>}{r.v.map((v, i) => <Opcion key={i} on={v[0] === m.na && v[1].join() === m.sp.join()} t={NAT[v[0]][0]} uso={+pctNum(v[2])} tocar={() => elige({ ...m, na: v[0], sp: [...v[1]] }, 'Reparto habitual')}>{v[1].map((x, j) => x > 3 ? `${x} ${STATS[j]}` : '').filter(Boolean).join(', ')}</Opcion>)}</Hoja>}
    {vista && hoja === 'it' && <Hoja alta titulo="Objeto"><Elegir titulo={objeto} habituales={[...new Set([...(m.it ? [m.it] : []), ...(r?.it.map(x => x[0]) ?? [])])]} resto={Object.keys(D.objs).filter(o => !D.objs[o].mega && o !== m.it && !r?.it.some(x => x[0] === o))}
      pinta={o => <Opcion key={o} on={o === m.it} t={objeto(o)} izq={<span className="ico"><Icono it={o} /></span>} tocar={() => o === m.it ? volver() : elige({ ...m, it: o }, `Objeto: ${objeto(o)}`)}>{D.objs[o].d} {donde(r, o, 'it')}</Opcion>} /></Hoja>}
    {vista && hoja.startsWith('mv') && <Movimientos m={m} r={r} i={+hoja[2]} elige={elige} />}
    {vista && hoja === 'env' && <Hoja titulo="¿Y si…?"><p className="suave">Actívalo y cambian todas las cuentas del equipo.</p>
      {LADOS.map(([t, l]) => <div key={t} className="grupo-m" role="group" aria-label={t}><h3>{t}</h3>{l.map(c => <button key={c[0]} className="interruptor" aria-pressed={c[1](env)} onClick={() => q.estrategia(c[2](env, !c[1](env)), `${c[0]}${t === 'Rival' ? ' del rival' : ''}: ${c[1](env) ? 'desactivado' : 'activado'}`)}>{c[0]}</button>)}</div>)}
      <div className="botones-m"><button className="boton" onClick={() => volver()}>Listo</button>{encendidas.length > 0 && <button className="boton claro" onClick={() => q.estrategia(ENV, 'Estrategias: todas desactivadas')}>Quitar todo</button>}</div></Hoja>}
    {vista && hoja === 'parejas' && <Hoja titulo="Parejas peligrosas"><p className="suave">Por separado las aguantas, pero no si te atacan las dos en el mismo turno.</p>{parejas(dm, denv).map(x => <div key={x.a + x.b} className="pareja-m"><Poke id={x.a} tam={52} /><Poke id={x.b} tam={52} /><span><b>{nombre(x.a)}</b> con {D.movs[x.ma].n} y <b>{nombre(x.b)}</b> con {D.movs[x.mb].n}</span><b className="menos">{pctNum(x.p)} %</b></div>)}</Hoja>}
    {vista && duelo && hoja === 'duelo' && <Hoja alta titulo={`${nombre(m.id)} y ${nombre(duelo.r.id)}`}><div className="cara-m"><Poke id={m.id} tam={96} /><Poke id={duelo.r.id} tam={96} /></div><Detalle m={dm} {...duelo} def={def} env={denv} eq={deq} mejorar={elige} /></Hoja>}
  </>
}

function Movimientos({ m, r, i, elige }: { m: Mon; r?: Rival; i: number; elige: (m: Mon, que: string) => void }) {
  const ahora = m.mv[i], hab = (r?.mv.map(x => x[0]) ?? []).filter(x => !m.mv.includes(x))
  return <Hoja alta titulo={ahora ? `Cambiar ${D.movs[ahora].n}` : 'Añadir movimiento'}>
    {ahora && <><p className="suave">{detalle(ahora)} {donde(r, ahora, 'mv')}</p><button className="enlace quitar-m" onClick={() => elige({ ...m, mv: m.mv.filter(x => x !== ahora) }, `Quitado: ${D.movs[ahora].n}`)}>Quitar este movimiento</button></>}
    <Elegir titulo={x => D.movs[x].n} habituales={hab} resto={D.pokes[m.id].mv.filter(x => !hab.includes(x) && !m.mv.includes(x))}
      pinta={x => <Opcion key={x} t={D.movs[x].n} izq={<i className="punto-m" />} estilo={delTipo(D.movs[x].t)} tocar={() => elige({ ...m, mv: ahora ? m.mv.map(y => y === ahora ? x : y) : [...m.mv, x] }, `${ahora ? 'Cambiado por' : 'Añadido'}: ${D.movs[x].n}`)}>{detalle(x)} {donde(r, x, 'mv')}</Opcion>} />
  </Hoja>
}

function Compartir({ txt, titulo }: { txt: string; titulo: string }) {
  const [dicho, setDicho] = useState(''), enviar = 'share' in navigator
  const copiar = () => navigator.clipboard.writeText(txt).then(() => setDicho('Copiado.'), () => setDicho('El navegador no me deja copiar: mantén pulsado el texto y elige Copiar.'))
  return <><div className="botones-m">{enviar && <button className="boton" onClick={() => { navigator.share({ title: titulo, text: txt }).catch(() => { /* ha cancelado el envío */ }) }}>Enviar</button>}<button className={`boton ${enviar ? 'claro' : ''}`} onClick={copiar}>Copiar</button></div>{dicho && <p role="status">{dicho}</p>}</>
}
