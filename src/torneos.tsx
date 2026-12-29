// Apartado Torneos: equipos reales para copiar o tomar como referencia
import { useMemo, useState, type ReactNode } from 'react'
import { Icono, Poke, Tipo, anadirEquipo, capa, delTipo, fecha, objeto, volver, type Cambiar } from './comun.tsx'
import { D, NAT, STATS, completar, detalle, metaDe, nombre, type EquipoReal, type Mon } from './motor.ts'

const lunes = (f: string) => { const d = new Date(f + 'T12:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10) }
const Puesto = ({ e }: { e: EquipoReal }) => <span><b>{e.puesto === 1 ? '🏆 Ganó el torneo' : `Quedó ${e.puesto}.º`}</b> <span className="suave">de {e.de} jugadores, {fecha(e.fecha)}</span></span>

/** Tarjetas de equipos con filtro por Pokémon; children son los filtros propios de cada pantalla */
export function Lista({ l, usar, children }: { l: EquipoReal[]; usar: (e: EquipoReal) => void; children: ReactNode }) {
  const [q, setQ] = useState(''), [ver, setVer] = useState(6), v = l.filter(e => !q || e.p.some(m => m.id === q))
  const ids = useMemo(() => [...new Set(D.equipos.flatMap(e => e.p.map(m => m.id)))].sort((a, b) => nombre(a).localeCompare(nombre(b), 'es')), [])
  return <>
    <div className="filtros">{children}<select aria-label="Que lleve este Pokémon" value={q} onChange={e => setQ(e.target.value)}><option value="">Con cualquier Pokémon</option>{ids.map(id => <option key={id} value={id}>Con {nombre(id)}</option>)}</select></div>
    {!v.length && <p className="suave">Ningún equipo cumple estos filtros. Prueba con otra semana u otro Pokémon.</p>}
    <div className="torneo">{v.slice(0, ver).map((e, i) => <button key={i} onClick={() => usar(e)}><span className="seis">{e.p.map(m => <Poke key={m.id} id={m.id} tam={72} titulo={nombre(m.id)} />)}</span><Puesto e={e} /></button>)}</div>
    {v.length > ver && <button className="enlace" onClick={() => setVer(ver + 6)}>Ver más equipos</button>}
  </>
}

const Puntos = ({ sp }: { sp: number[] }) => <span className="real-sp">{sp.map((v, i) => v > 0 && <span key={i}><b>{v}</b> {STATS[i]}</span>)}</span>
function Ficha({ m }: { m: Mon }) {
  const meta = metaDe(m.id), v = meta?.v.filter(x => x[0] === m.na) ?? [], [, sube, baja] = NAT[m.na]
  return <article className="real">
    <header><Poke id={m.id} tam={72} /><div><b>{nombre(m.id)}</b><span>{D.pokes[m.id].t.map(t => <Tipo key={t} t={t} />)}</span></div></header>
    <p className="real-obj"><Icono it={m.it} /> <span className="con-explica" title={D.objs[m.it]?.d}>{objeto(m.it)}</span></p>
    <p><span className="suave">Habilidad:</span> {D.habs[m.ab] ? <span className="con-explica" title={D.habs[m.ab].d}>{D.habs[m.ab].n}</span> : 'No publicada'}</p>
    <p><span className="suave">Naturaleza:</span> {NAT[m.na][0]}{sube !== baja && ` (+${STATS[sube]}, −${STATS[baja]})`}</p>
    <ul className="real-mv">{m.mv.map(x => <li key={x} className="opcion" title={detalle(x)}><i style={delTipo(D.movs[x].t)} />{D.movs[x].n}</li>)}</ul>
    <p className="suave">{v.length && !meta!.est ? 'Puntos más usados' : 'Puntos estimados'}</p><Puntos sp={m.sp} />
    {v.length > 1 && !meta!.est && <><p className="suave">Otra opción habitual</p><Puntos sp={v[1][1]} /></>}
  </article>
}

export function Torneos({ cambiar, ir }: { cambiar: Cambiar; ir: () => void }) {
  const semanas = [...new Set(D.equipos.map(e => lunes(e.fecha)))], [semana, setSemana] = useState(semanas[0] ?? ''), [oro, setOro] = useState(false), [e, setE] = useState<EquipoReal | null>(null)
  const ahora = lunes(new Date().toISOString().slice(0, 10)), l = D.equipos.filter(x => (!semana || lunes(x.fecha) === semana) && (!oro || x.puesto === 1))
  const eq = useMemo(() => e?.p.map(completar) ?? [], [e])
  return <>
    {e && <section className="bloque">
      <header className="entre"><h2 className="grande">{e.torneo}</h2><span><button className="enlace" onClick={() => volver(() => setE(null))}>Volver</button><button className="boton" onClick={() => { cambiar(anadirEquipo(`${e.puesto}.º de ${e.de}, ${fecha(e.fecha)}`, eq)); ir() }}>Copiar a mis equipos</button></span></header>
      <p><Puesto e={e} /></p>
      <div className="fichero">{eq.map(m => <Ficha key={m.id} m={m} />)}</div>
      <p className="suave">El objeto, la habilidad, la naturaleza y los ataques son los que llevó el jugador. Los puntos no se publican en los torneos: son los que más se usan con ese Pokémon y esa naturaleza en {D.ladder ? 'la clasificatoria del juego y en Showdown' : 'Showdown'}.</p>
    </section>}
    {/* oculta, y no quitada, para conservar los filtros al volver */}
    <section className="bloque" hidden={!!e}>
      <h2 className="grande">Equipos de torneo</h2>
      <p className="suave">Los ocho primeros de cada torneo con 32 jugadores o más, normativa {D.reg}. Pulsa uno para ver qué llevaba y copiarlo.</p>
      <Lista l={l} usar={x => { setE(x); capa(() => setE(null)); scrollTo(0, 0) }}>
        {semanas.map(s => <button key={s} className="interruptor" aria-pressed={semana === s} onClick={() => setSemana(s)}>{s === ahora ? 'Esta semana' : `Semana del ${fecha(s)}`}</button>)}
        {semanas.length > 1 && <button className="interruptor" aria-pressed={!semana} onClick={() => setSemana('')}>Todas</button>}
        <label className="casilla"><input type="checkbox" checked={oro} onChange={x => setOro(x.target.checked)} /> Solo ganadores</label>
      </Lista>
    </section>
  </>
}
