import { StrictMode, useEffect, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { Carga, LOGO } from './carga.tsx'
import { CLAVE, MOVIL, TACTIL, cerrarCapas, fecha, type Guardado } from './comun.tsx'
import { Cuenta, Entrada, usarCuenta } from './cuenta.tsx'
import { Equipo } from './equipo.tsx'
import { D, cargar, nuevo, type Datos, type Mon } from './motor.ts'
import { BarraMovil, EquipoMovil } from './movil.tsx'
import { Entrenar, Partida } from './partida.tsx'
import { Torneos } from './torneos.tsx'
import './estilo.css'
import './entrada.css'
import './movil.css'
import './tablet.css'

const EJEMPLO = ['garchomp', 'charizardmegay', 'incineroar', 'rillaboom', 'sneasler', 'whimsicott']
let aviso = ''

const vacio = (): Guardado => ({ equipos: [{ nombre: 'Equipo de ejemplo', p: EJEMPLO.filter(id => D.pokes[id]).reduce<Mon[]>((a, id) => [...a, nuevo(id, a)], []) }], act: 0, partidas: [], racha: 0, mejor: 0, tipos: {} })
/** Si algo ya no está permitido, deja una copia intacta antes de quitarlo */
function limpiar(x: unknown): Guardado {
  const g: Guardado = { ...vacio(), ...x as Guardado }
  let quitados = 0
  const equipos = g.equipos.map(e => ({ ...e, p: e.p.filter(m => D.pokes[m.id] || !++quitados).map(m => ({ ...m, it: D.objs[m.it] ? m.it : '', mv: m.mv.filter(x => D.movs[x]) })) }))
  if (quitados) { localStorage.setItem(CLAVE + '-copia', JSON.stringify(x)); aviso = `La normativa ${D.reg} ya no permite ${quitados === 1 ? 'un Pokémon' : `${quitados} Pokémon`} de tus equipos, así que ya no aparecen.` }
  return { ...g, equipos, act: Math.min(g.act, equipos.length - 1) }
}
/** Lee lo guardado; si está dañado, deja una copia */
function leer(): Guardado {
  const txt = localStorage.getItem(CLAVE)
  if (!txt) return vacio()
  try {
    return limpiar(JSON.parse(txt))
  } catch {
    localStorage.setItem(CLAVE + '-copia', txt)
    aviso = 'No he podido leer tus equipos guardados. Empiezas con el de ejemplo y he dejado una copia en este navegador.'
    return vacio()
  }
}

const usarPantalla = (q: MediaQueryList) => useSyncExternalStore(f => { q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, () => q.matches)
const APARTADOS = [['equipo', 'Equipo'], ['partida', 'Partida'], ['entrenar', 'Entrenar'], ['torneos', 'Torneos']] as const
function App() {
  const [g, setG] = useState(leer), [ap, setAp] = useState<string>('equipo'), [fallo, setFallo] = useState(false), cuenta = usarCuenta(g, setG, limpiar, vacio)
  useEffect(() => { try { localStorage.setItem(CLAVE, JSON.stringify(g)); setFallo(false) } catch { setFallo(true) } }, [g])
  const dias = Math.floor((Date.now() - +new Date(D.fecha)) / 864e5)
  const tactil = usarPantalla(TACTIL), tablet = !usarPantalla(MOVIL) && tactil
  const irA = (k: string) => { cerrarCapas(); setAp(k); scrollTo(0, 0) }, normativa = `Normativa ${D.reg}. Datos del ${fecha(D.fecha)}${dias > 3 ? `, hace ${dias} días` : ''}`
  if (cuenta.pantalla === 'espera') return null
  if (cuenta.pantalla === 'entrada') return <Entrada c={cuenta} muestra={EJEMPLO.filter(id => D.pokes[id])} />
  if (tactil) return <div className={tablet ? 'movil tablet' : 'movil'}><main>
    <header className="cima-m"><img className="logo-m" src={LOGO} alt="MansoDex" /><Cuenta c={cuenta} /></header>
    {aviso && <p className="duda" role="status">{aviso}</p>}
    {fallo && <p className="menos" role="alert">El navegador no deja guardar. Comparte el equipo contigo para no perderlo.</p>}
    {ap === 'equipo' ? <EquipoMovil g={g} cambiar={setG} normativa={normativa} tablet={tablet} /> : ap === 'partida' ? <Partida g={g} cambiar={setG} ir={() => irA('equipo')} /> : ap === 'torneos' ? <Torneos cambiar={setG} ir={() => irA('equipo')} /> : <Entrenar g={g} cambiar={setG} ir={() => irA('equipo')} />}
  </main><BarraMovil l={APARTADOS} ap={ap} ir={irA} /></div>
  return <main className="pagina">
    <header className="cabecera"><h1><img className="logo" src={LOGO} alt="MansoDex" /></h1>
      <nav>{APARTADOS.map(([k, t]) => <button key={k} aria-current={ap === k ? 'page' : undefined} onClick={() => { setAp(k); scrollTo(0, 0) }}>{t}</button>)}</nav>
      <p className={dias > 3 ? 'duda' : 'suave'}>Normativa {D.reg}. Datos del {fecha(D.fecha)}{dias > 3 && `, hace ${dias} días`}</p><Cuenta c={cuenta} /></header>
    {aviso && <p className="duda" role="status">{aviso}</p>}
    {fallo && <p className="menos" role="alert">El navegador no deja guardar. Usa «Copiar para compartir» para no perder el equipo.</p>}
    {ap === 'equipo' ? <Equipo g={g} cambiar={setG} /> : ap === 'partida' ? <Partida g={g} cambiar={setG} ir={() => setAp('equipo')} /> : ap === 'torneos' ? <Torneos cambiar={setG} ir={() => { setAp('equipo'); scrollTo(0, 0) }} /> : <Entrenar g={g} cambiar={setG} ir={() => setAp('equipo')} />}
  </main>
}

const raiz = createRoot(document.getElementById('app')!)
raiz.render(<Carga />)
// La carga se ve al menos una vuelta entera de la animación; sin animaciones no se espera
const vuelta = new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2400))
fetch(import.meta.env.BASE_URL + 'datos.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Datos> })
  .then(async d => { await vuelta; cargar(d); raiz.render(<StrictMode><App /></StrictMode>) })
  .catch(e => { console.error(e); raiz.render(<main className="pagina"><h1>No se han podido cargar los datos</h1><p>Recarga la página. Si sigue igual, vuelve a abrir el programa con conexión a internet.</p></main>) })
