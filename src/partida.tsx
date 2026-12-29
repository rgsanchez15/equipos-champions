// Apartados Partida y Entrenar
import { useMemo, useState, type ReactNode } from 'react'
import { Importar } from './capturas.tsx'
import { Buscador, COLOR, Desplegable, Poke, capa, color, fecha, objeto, volver as atras, type Cambiar, type Guardado, type Jugada } from './comun.tsx'
import { contar, dificiles, pareja, parecidas, salidas, tabla, type Cuenta } from './diario.ts'
import { Lista } from './torneos.tsx'
import { D, ENV, apoyos, completar, equiposDuros, lista, nombre, nuevo, preparar, pregunta, remate, type Mon } from './motor.ts'

const MOTIVOS = ['Fue más rápido que yo', 'No aguanté un golpe clave', 'Me faltó daño', 'Elegí mal los cuatro', 'Me sorprendió su estrategia', 'Mala suerte', 'Otro']
const ACIERTOS = ['Mi salida funcionó', 'Fui más rápido', 'Pegué más fuerte', 'Aguanté bien', 'Leí bien sus jugadas', 'Se equivocó', 'Buena suerte']
const JUGADAS = ['Viento Afín', 'Espacio Raro', 'Sorpresa', 'Señuelo o Polvo Ira', 'Sol', 'Lluvia', 'Arena', 'Nieve']
const Falta = ({ ir }: { ir: () => void }) => <section className="bloque"><h2>Primero necesitas un equipo</h2><p className="suave">Añade al menos cuatro Pokémon.</p><button className="boton" onClick={ir}>Ir a mi equipo</button></section>
const tono = (v: number) => COLOR[v > .2 ? 'si' : v < -.2 ? 'no' : 'duda']

type Modo = 'inicio' | 'elegir' | 'importar' | 'practicar' | 'listo'
export function Partida({ g, cambiar, ir }: { g: Guardado; cambiar: Cambiar; ir: () => void }) {
  const eq = g.equipos[g.act].p, [riv, setRiv] = useState<Mon[]>([]), [modo, setModo] = useState<Modo>('inicio'), [dudas, setDudas] = useState<string[]>([]), [hecha, setHecha] = useState(false)
  if (eq.length < 4) return <Falta ir={ir} />
  const usar = (l: Mon[], d: string[] = []) => { setRiv(l); setDudas(d); setModo('listo'); scrollTo(0, 0) }
  const inicio = () => { setRiv([]); setDudas([]); setModo('inicio') }, empezar = () => atras(inicio)
  const entrar = (m: Modo) => { setHecha(false); setModo(m); capa(inicio); scrollTo(0, 0) }
  const fila = (vacios: boolean) => <div className="rivales">{Array.from({ length: vacios ? 6 : riv.length }, (_, i) => riv[i] ? <button key={i} className="rival" title="Pulsa para quitarlo" onClick={() => { setRiv(riv.filter((_, j) => j !== i)); setModo('elegir') }}><Poke id={riv[i].id} tam={72} /><b>{nombre(riv[i].id)}</b><span className="suave">{objeto(riv[i].it)}</span></button> : <span key={i} className="rival hueco">{i + 1}</span>)}</div>
  const volver = <button className="enlace" onClick={empezar}>Volver</button>
  return <>
    {modo === 'inicio' && hecha && <p className="mas" role="status">✓ Partida guardada.</p>}
    {modo === 'inicio' && <section className="bloque">
      <h2 className="grande">¿Contra quién juegas?</h2>
      <div className="caminos">
        <button onClick={() => entrar('elegir')}><span><Poke id="rillaboom" tam={72} /><Poke id="incineroar" tam={72} /></span><b>Elegir sus Pokémon</b><span className="suave">Marca los seis que ves antes del combate</span></button>
        <button onClick={() => entrar('practicar')}><span><Poke id="garchomp" tam={72} /><Poke id="sneasler" tam={72} /></span><b>Practicar</b><span className="suave">Contra un equipo real de torneo</span></button>
        <button onClick={() => entrar('importar')}><span><Poke id="kingambit" tam={72} /><Poke id="whimsicott" tam={72} /></span><b>Importar su equipo</b><span className="suave">Si tienes capturas o el texto</span></button>
      </div>
    </section>}
    {modo === 'elegir' && <section className="bloque">
      <header className="entre"><h2 className="grande">{riv.length ? `Llevas ${riv.length} de 6` : 'Marca sus seis Pokémon'}</h2><span>{volver}{riv.length >= 4 && <button className="boton" onClick={() => usar(riv)}>Ver qué llevar</button>}</span></header>
      {fila(true)}
      <Buscador key={riv.length} titulo="" equipo={riv} elegir={id => { const l = [...riv, nuevo(id, riv)]; if (l.length === 6) usar(l); else setRiv(l) }} />
    </section>}
    {modo === 'importar' && <section className="bloque"><header className="entre"><h2 className="grande">Importar el equipo rival</h2>{volver}</header><Importar listo={usar} /></section>}
    {modo === 'practicar' && <Practicar eq={eq} usar={usar} volver={volver} />}
    {modo === 'listo' && <>
      <section className="bloque"><header className="entre"><h2>Tu rival</h2><button className="boton" onClick={empezar}>Cambiar rival</button></header>{fila(false)}{dudas.map(d => <p key={d} className="duda" role="status">{d}</p>)}</section>
      <Recomendacion eq={eq} riv={riv} l={g.partidas.filter(p => p.equipo === g.equipos[g.act].nombre)} />
      <Apuntar key={riv.map(m => m.id).join()} eq={eq} riv={riv} guardar={p => { cambiar(x => ({ ...x, partidas: [{ ...p, fecha: new Date().toISOString().slice(0, 10), equipo: g.equipos[g.act].nombre, rivales: riv.map(m => m.id) }, ...x.partidas] })); empezar(); setHecha(true); scrollTo(0, 0) }} />
    </>}
    {modo === 'inicio' && <Registro g={g} cambiar={cambiar} />}
  </>
}

function Practicar({ eq, usar, volver }: { eq: Mon[]; usar: (l: Mon[]) => void; volver: ReactNode }) {
  const [duros, setDuros] = useState(true), dificiles = useMemo(() => equiposDuros(eq).map(x => x.e), [eq])
  return <section className="bloque">
    <header className="entre"><h2 className="grande">Elige un equipo</h2>{volver}</header>
    <Lista l={duros ? dificiles : D.equipos} usar={e => usar(e.p.map(completar))}><button className="interruptor" aria-pressed={duros} onClick={() => setDuros(true)}>Los que más te cuestan</button><button className="interruptor" aria-pressed={!duros} onClick={() => setDuros(false)}>Los más recientes</button></Lista>
  </section>
}

function Recomendacion({ eq, riv, l }: { eq: Mon[]; riv: Mon[]; l: Jugada[] }) {
  const p = useMemo(() => preparar(eq, riv), [eq, riv]), orden = [...p.salida, ...p.cuatro.filter(i => !p.salida.includes(i))]
  const gana = (i: number) => riv.filter((_, j) => p.M[i][j] > .2).map(m => nombre(m.id))
  const peligros = riv.filter((_, j) => Math.max(...p.cuatro.map(i => p.M[i][j])) <= .2)
  const [a, b] = p.salida, juntos = riv.filter(d => remate(eq[a], [eq[b]], d, ENV).length)
  const antes = parecidas(l, riv.map(m => m.id)), suSalida = contar(antes, x => x.suyos?.slice(0, 2) ?? []).slice(0, 2), misma = salidas(l).find(c => c.k === pareja([eq[a].id, eq[b].id]))
  return <section className="bloque">
    <h2>Lleva estos cuatro</h2>
    <div className="plan">{orden.map((i, n) => { const v = gana(i), ap = apoyos(eq[i]); return <article key={i} className={n < 2 ? 'sale' : ''}><span className="puesto">{n < 2 ? 'Sale primero' : 'Detrás'}</span><Poke id={eq[i].id} tam={96} /><b>{nombre(eq[i].id)}</b><p>{v.length ? `Gana a ${lista(v)}.` : 'Va por su apoyo.'}{ap.length > 0 && ` Además, ${lista(ap)}.`}</p></article> })}</div>
    {juntos.length > 0 && <p><span className="mas">✓ Jugada de dos:</span> {lista([nombre(eq[a].id), nombre(eq[b].id)])}, atacando al mismo, debilitan en un turno a {lista(juntos.map(m => nombre(m.id)))}.</p>}
    {peligros.length > 0 && <p><span className="menos">⚠ Cuidado con {lista(peligros.map(m => nombre(m.id)))}:</span> ninguno de los cuatro le gana con claridad.</p>}
    {antes.length > 0 && <p><b>Ya has jugado contra equipos parecidos:</b> ganaste {antes.filter(x => x.gano).length} de {antes.length}.{suSalida.length > 0 && ` Entre los que más sacan de salida: ${lista(suSalida.map(c => nombre(c.k)))}.`}</p>}
    {misma && <p><b>Con esta salida</b> has ganado {misma.g} de {misma.n}.</p>}
    <details className="sub"><summary>Ver todos los cruces</summary><div className="desliza"><table className="cruces"><thead><tr><th />{riv.map(m => <th key={m.id}><Poke id={m.id} tam={44} titulo={nombre(m.id)} /></th>)}</tr></thead><tbody>{eq.map((m, i) => <tr key={m.id} className={p.cuatro.includes(i) ? '' : 'fuera'}><th><Poke id={m.id} tam={44} titulo={nombre(m.id)} /></th>{riv.map((r, j) => { const v = p.M[i][j]; return <td key={r.id} style={color(tono(v))}>{v > .2 ? <>✓<span> Ganas</span></> : v < -.2 ? <>✕<span> Pierdes</span></> : <>~<span> Igualado</span></>}</td> })}</tr>)}</tbody></table></div><p className="suave">Cada cruce es uno contra uno: quién pega más fuerte y quién va antes. No tiene en cuenta cambios, protecciones ni ataques con prioridad; úsalo como punto de partida.</p></details>
  </section>
}

/** Elegir hasta cuatro por orden: los dos primeros son la salida */
const Cuatro = ({ titulo, ids, v, poner, children }: { titulo: string; ids: string[]; v: string[]; poner: (v: string[]) => void; children?: ReactNode }) => <fieldset>
  <legend>{titulo}</legend><p className="suave">Pulsa primero los dos que salieron y luego los de atrás. {children}</p>
  <div className="escoger">{ids.map(id => { const n = v.indexOf(id); return <button type="button" key={id} aria-pressed={n >= 0} disabled={n < 0 && v.length === 4} onClick={() => poner(n < 0 ? [...v, id] : v.filter(x => x !== id))}><Poke id={id} tam={56} /><b>{nombre(id)}</b><span>{n < 0 ? '' : n < 2 ? 'Salió' : 'Detrás'}</span></button> })}</div></fieldset>
const Uno = ({ titulo, ids, v, poner }: { titulo: string; ids: string[]; v: string; poner: (v: string) => void }) => <fieldset>
  <legend>{titulo}</legend><div className="escoger">{ids.map(id => <button type="button" key={id} aria-pressed={v === id} onClick={() => poner(v === id ? '' : id)}><Poke id={id} tam={56} /><b>{nombre(id)}</b></button>)}</div></fieldset>

function Apuntar({ eq, riv, guardar }: { eq: Mon[]; riv: Mon[]; guardar: (p: Omit<Jugada, 'fecha' | 'equipo' | 'rivales'>) => void }) {
  const [gano, setGano] = useState<boolean | null>(null), [mios, setMios] = useState<string[]>([]), [suyos, setSuyos] = useState<string[]>([]), [mejor, setMejor] = useState(''), [peor, setPeor] = useState(''), [uso, setUso] = useState<string[]>([]), [motivo, setMotivo] = useState(''), [nota, setNota] = useState('')
  const consejo = useMemo(() => { const p = preparar(eq, riv); return [...p.salida, ...p.cuatro.filter(i => !p.salida.includes(i))].map(i => eq[i].id) }, [eq, riv])
  const elegibles = mios.length ? mios : eq.map(m => m.id), rivales = suyos.length ? suyos : riv.map(m => m.id), resultado = (v: boolean) => { setGano(v); setMotivo('') }
  return <section className="bloque"><h2>¿Cómo ha ido?</h2><div className="opciones resultado"><button className="opcion" aria-pressed={gano === true} onClick={() => resultado(true)}>He ganado</button><button className="opcion" aria-pressed={gano === false} onClick={() => resultado(false)}>He perdido</button></div>
    {gano !== null && <form className="apuntar" onSubmit={e => { e.preventDefault(); guardar({ gano, motivo, nota: nota.trim(), mios, suyos, uso, mejor: elegibles.includes(mejor) ? mejor : '', peor: rivales.includes(peor) ? peor : '', consejo: mios.length === 4 ? consejo.every(id => mios.includes(id)) : undefined }) }}>
      <p className="suave ancho">Contesta solo lo que quieras. Cuanto más apuntes, más podrá decirte la app.</p>
      <Cuatro titulo="¿Qué cuatro llevaste?" ids={eq.map(m => m.id)} v={mios} poner={setMios}><button type="button" className="enlace" onClick={() => setMios(consejo)}>Llevé los recomendados</button></Cuatro>
      <Cuatro titulo="¿Qué sacó el rival?" ids={riv.map(m => m.id)} v={suyos} poner={setSuyos} />
      <Uno titulo="¿Cuál fue tu mejor Pokémon?" ids={elegibles} v={mejor} poner={setMejor} />
      <Uno titulo="¿Cuál te dio más problemas?" ids={rivales} v={peor} poner={setPeor} />
      <fieldset><legend>¿Qué usó el rival?</legend><div className="opciones">{JUGADAS.map(x => <button type="button" key={x} className="opcion" aria-pressed={uso.includes(x)} onClick={() => setUso(uso.includes(x) ? uso.filter(y => y !== x) : [...uso, x])}>{x}</button>)}</div></fieldset>
      <fieldset><legend>{gano ? '¿Por qué ganaste?' : '¿Por qué perdiste?'}</legend><div className="opciones">{(gano ? ACIERTOS : MOTIVOS).map(x => <button type="button" key={x} className="opcion" aria-pressed={motivo === x} onClick={() => setMotivo(motivo === x ? '' : x)}>{x}</button>)}</div></fieldset>
      <label className="ancho">Nota <input value={nota} maxLength={200} placeholder="Algo que quieras recordar" onChange={e => setNota(e.target.value)} /></label>
      <div className="ancho"><button className="boton">Guardar partida</button></div></form>}</section>
}

const Marcador = ({ titulo, l, vacio }: { titulo: string; l: Cuenta[]; vacio: string }) => <div><h3>{titulo}</h3>{l.length ? <ul className="marcador">{l.slice(0, 6).map(c => { const ids = c.k.split('+'), p = c.g / c.n; return <li key={c.k} style={color(c.n < 3 ? 'var(--suave)' : tono(2 * p - 1))}><span>{ids.map(id => <Poke key={id} id={id} tam={40} />)}</span><b>{lista(ids.map(nombre))}</b><span className="cuanto">{c.g} de {c.n}</span><i><i style={{ width: `${p * 100}%` }} /></i></li> })}</ul> : <p className="suave">{vacio}</p>}</div>

function Registro({ g, cambiar }: { g: Guardado; cambiar: Cambiar }) {
  const nombres = [...new Set(g.partidas.map(p => p.equipo))], actual = g.equipos[g.act].nombre, [cual, setCual] = useState(nombres.includes(actual) ? actual : '')
  const l = g.partidas.filter(p => !cual || p.equipo === cual), n = l.filter(p => p.gano).length
  if (!g.partidas.length) return null
  const vale = (c: Cuenta) => c.k.split('+').every(id => D.pokes[id]), motivos = (gano: boolean) => contar(l.filter(p => p.gano === gano && p.motivo), p => [p.motivo]).slice(0, 3).map(c => `${c.k.toLowerCase()} (${c.n})`)
  const consejo = contar(l.filter(p => p.consejo !== undefined), p => [p.consejo ? 'si' : 'no']), con = consejo.find(c => c.k === 'si'), sin = consejo.find(c => c.k === 'no'), usos = contar(l, p => p.uso ?? []).filter(c => c.n > 1), estrellas = contar(l, p => p.mejor && D.pokes[p.mejor] ? [p.mejor] : []).slice(0, 2)
  const descargar = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([tabla(g.partidas, id => D.pokes[id] ? nombre(id) : id)], { type: 'text/csv' })); a.href = u; a.download = 'mis-partidas.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000) }
  return <Desplegable abierto titulo="Mis partidas" extra={l.length > 0 && `${n} ganadas y ${l.length - n} perdidas (${Math.round(n / l.length * 100)} %)`}>
    {(nombres.length > 1 || !nombres.includes(cual)) && <select aria-label="Partidas de qué equipo" value={cual} onChange={e => setCual(e.target.value)}><option value="">Todos mis equipos</option>{nombres.map(x => <option key={x}>{x}</option>)}</select>}
    <div className="marcadores">
      <Marcador titulo="Tus Pokémon" l={contar(l, p => p.mios ?? []).filter(vale)} vacio="Apunta qué cuatro llevas y verás con quién ganas más." />
      <Marcador titulo="Tus salidas" l={salidas(l).filter(vale)} vacio="Aquí saldrán las parejas con las que mejor empiezas." />
      <Marcador titulo="Los rivales que más te cuestan" l={dificiles(l).filter(vale)} vacio="De momento, ninguno te gana más de la mitad de las veces." />
    </div>
    <p className="suave">Partidas ganadas de las jugadas con cada uno. En gris, menos de tres: todavía no dice mucho.</p>
    {motivos(false).length > 0 && <p><b>Por qué pierdes:</b> {lista(motivos(false))}.</p>}
    {motivos(true).length > 0 && <p><b>Por qué ganas:</b> {lista(motivos(true))}.</p>}
    {estrellas.length > 0 && <p><b>Los que más destacan:</b> {lista(estrellas.map(c => `${nombre(c.k)} (${c.n})`))}.</p>}
    {usos.length > 0 && <p><b>Según lo que usa el rival, ganas:</b> {lista(usos.map(c => `${c.g} de ${c.n} contra ${c.k}`))}.</p>}
    {(con || sin) && <p><b>¿Merece la pena seguir la recomendación?</b> {[con && `Siguiéndola ganas ${con.g} de ${con.n}`, sin && `${con ? 'a' : 'A'} tu manera, ${sin.g} de ${sin.n}`].filter(Boolean).join('; ')}.</p>}
    <details className="sub"><summary>Ver todas las partidas</summary><ul className="registro">{l.map((p, i) => <li key={i}><span className={p.gano ? 'mas' : 'menos'}>{p.gano ? '✓ Ganada' : '✕ Perdida'}</span><span className="suave">{fecha(p.fecha)}, {p.equipo}</span><span>{p.rivales.map(id => D.pokes[id] && <Poke key={id} id={id} tam={34} titulo={nombre(id)} />)}</span><span>{[p.motivo, p.nota].filter(Boolean).join('. ')}</span><button className="enlace" onClick={() => { if (confirm('¿Borrar esta partida del registro?')) cambiar(x => ({ ...x, partidas: x.partidas.filter(q => q !== p) })) }}>Borrar</button></li>)}</ul></details>
    <button className="enlace" onClick={descargar}>Descargar todas para Excel</button>
  </Desplegable>
}

const TIPO_PREG = { aguante: 'aguantar golpes', velocidad: 'Velocidad', tipos: 'tipos' }
export function Entrenar({ g, cambiar, ir }: { g: Guardado; cambiar: Cambiar; ir: () => void }) {
  const eq = g.equipos[g.act].p
  return eq.length < 4 ? <Falta ir={ir} /> : <Preguntas key={g.act} {...{ g, cambiar, eq }} />
}
function Preguntas({ g, cambiar, eq }: { g: Guardado; cambiar: Cambiar; eq: Mon[] }) {
  const [q, setQ] = useState(() => pregunta(eq)), [r, setR] = useState<number | null>(null)
  const flojo = Object.entries(g.tipos).filter(([, [, n]]) => n >= 5).map(([k, [b, n]]) => ({ k, p: b / n })).sort((a, b) => a.p - b.p)[0]
  function responder(i: number) {
    if (r !== null) return
    setR(i)
    const bien = i === q.bien
    cambiar(x => { const racha = bien ? x.racha + 1 : 0, [b, n] = x.tipos[q.tipo] ?? [0, 0]; return { ...x, racha, mejor: Math.max(racha, x.mejor), tipos: { ...x.tipos, [q.tipo]: [b + +bien, n + 1] } } })
  }
  return <section className="bloque pregunta">
    <p className="suave">Racha: <b>{g.racha}</b>. Tu mejor racha: <b>{g.mejor}</b>.{flojo && flojo.p < .8 && ` Lo que más fallas: ${TIPO_PREG[flojo.k as keyof typeof TIPO_PREG]}.`}</p>
    <div className="cara">{q.ids.map((id, i) => <span key={i}><Poke id={id} ani titulo={nombre(id)} /></span>)}</div>
    <h2>{q.texto}</h2>
    <div className="opciones respuestas">{q.opciones.map((o, i) => <button key={q.texto + o} className={`opcion ${r === null ? '' : i === q.bien ? 'bien' : i === r ? 'mal' : ''}`} onClick={() => responder(i)}>{o}</button>)}</div>
    <div aria-live="polite" className="solucion">{r !== null && <><p><b className={r === q.bien ? 'mas' : 'menos'}>{r === q.bien ? '✓ Correcto.' : `✕ No: ${q.opciones[q.bien]}.`}</b> {q.porque}</p><button className="boton" autoFocus onClick={() => { setQ(pregunta(eq)); setR(null) }}>Siguiente</button></>}</div>
  </section>
}
