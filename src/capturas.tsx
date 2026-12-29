// Importar un equipo: desde capturas del juego o desde texto de Showdown
import { useEffect, useRef, useState } from 'react'
import { ZONAS, ZONAS_SP, ZONAS_ST, interpretar, tarjetas, type Caja } from './lectura.ts'
import { MOVIL, TACTIL } from './comun.tsx'
import { importar, type Mon } from './motor.ts'

interface Captura { lienzo: HTMLCanvasElement; cajas: Caja[]; url: string }
type Capturas = { movs?: Captura; stats?: Captura }

async function abrir(f: Blob): Promise<{ c: Captura; pestana: 'movs' | 'stats' } | null> {
  const b = await createImageBitmap(f), lienzo = document.createElement('canvas')
  lienzo.width = b.width; lienzo.height = b.height
  const x = lienzo.getContext('2d', { willReadFrequently: true })!
  x.drawImage(b, 0, 0)
  const t = tarjetas(x.getImageData(0, 0, b.width, b.height).data, b.width, b.height)
  return t && { c: { lienzo, cajas: t.cajas, url: URL.createObjectURL(f) }, pestana: t.pestana }
}
/** Recorta un dato de la tarjeta, lo amplía y lo deja en negro sobre blanco */
function recorte(c: Captura, caja: Caja, [x, y, w, h]: number[]) {
  const al = 64, an = Math.round(al * (w * caja.w) / (h * caja.h)), r = document.createElement('canvas'), m = 12
  r.width = an + 2 * m; r.height = al + 2 * m
  const k = r.getContext('2d', { willReadFrequently: true })!
  k.fillStyle = '#fff'; k.fillRect(0, 0, r.width, r.height)
  k.imageSmoothingQuality = 'high'
  k.drawImage(c.lienzo, caja.x + x * caja.w, caja.y + y * caja.h, w * caja.w, h * caja.h, m, m, an, al)
  const d = k.getImageData(m, m, an, al)
  // las letras son blancas: solo cuenta lo que es claro en los tres colores
  for (let i = 0; i < d.data.length; i += 4) { const v = 255 - Math.max(0, Math.min(255, (Math.min(d.data[i], d.data[i + 1], d.data[i + 2]) - 150) * 3.4)); d.data[i] = d.data[i + 1] = d.data[i + 2] = v }
  k.putImageData(d, m, m)
  return r
}

async function leer({ movs, stats }: Capturas, avance: (p: number) => void) {
  const { createWorker, createScheduler, PSM } = await import('tesseract.js')
  const texto = createScheduler(), cifras = createScheduler()
  try {
    await Promise.all([texto, texto, ...(stats ? [cifras] : [])].map(async s => {
      const w = await createWorker(s === cifras ? 'eng' : 'spa')
      await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, ...(s === cifras && { tessedit_char_whitelist: '0123456789' }) })
      s.addWorker(w)
    }))
    const n = movs!.cajas.length, total = n * (stats ? 19 : 7)
    let hechos = 0
    const ocr = async (s: typeof texto, c: Captura, caja: Caja, z: number[]) => { const r = await s.addJob('recognize', recorte(c, caja, z)); avance(++hechos / total); return r.data.text.trim() }
    return await Promise.all(movs!.cajas.map(async (caja, i) => {
      const T = (z: number[]) => ocr(texto, movs!, caja, z), N = (z: number[]) => ocr(cifras, stats!, stats!.cajas[i], z)
      const [nombre, hab, obj, mv, st, sp] = await Promise.all([T(ZONAS.nombre), T(ZONAS.hab), T(ZONAS.obj), Promise.all(ZONAS.movs.map(T)), stats && Promise.all(ZONAS_ST.map(N)), stats && Promise.all(ZONAS_SP.map(N))])
      return { nombre, hab, obj, movs: mv, st, sp }
    }))
  } finally { await Promise.allSettled([texto.terminate(), cifras.terminate()]) }
}

function Capturas({ listo }: { listo: (eq: Mon[], dudas: string[]) => void }) {
  const [c, setC] = useState<Capturas>({}), [avance, setAvance] = useState<number | null>(null), [fallo, setFallo] = useState(''), encima = useRef<HTMLInputElement>(null)
  async function anadir(fs: Iterable<File>) {
    setFallo('')
    for (const f of fs) {
      if (!f.type.startsWith('image/')) continue
      const r = await abrir(f).catch(() => null)
      if (r) setC(v => ({ ...v, [r.pestana]: r.c }))
      else setFallo('En esa imagen no encuentro las tarjetas moradas del equipo. Tiene que ser una captura de la pantalla para replicar equipo, no una foto a la tele.')
    }
  }
  useEffect(() => {
    const pegar = (e: ClipboardEvent) => { if (e.clipboardData?.files.length) { e.preventDefault(); void anadir([...e.clipboardData.files]) } }
    addEventListener('paste', pegar)
    return () => removeEventListener('paste', pegar)
  }, [])
  async function empezar() {
    setFallo('')
    if (c.stats && c.stats.cajas.length !== c.movs!.cajas.length) return setFallo('Las dos capturas no tienen el mismo número de Pokémon. ¿Son del mismo equipo?')
    setAvance(0)
    try {
      const r = (await leer(c, setAvance)).map(interpretar), eq = r.flatMap(x => x.m ?? []), dudas = r.flatMap(x => x.dudas)
      if (!eq.length) return setFallo('No he podido leer ningún Pokémon. Prueba con capturas más grandes o más nítidas.')
      listo(eq, c.stats ? dudas : [...dudas, 'Sin la captura de estadísticas, los puntos y la naturaleza son los más habituales, no los de este equipo.'])
    } catch (e) { console.error(e); setFallo('No he podido poner en marcha el lector. La primera vez necesita internet; inténtalo otra vez.') } finally { setAvance(null) }
  }
  return <div className="capturas" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void anadir([...e.dataTransfer.files]) }}>
    {TACTIL.matches ? <><p>En el juego, escribe el código del equipo y haz una captura de cada pestaña: la de movimientos y la de estadísticas.</p><button className="boton claro" onClick={() => encima.current?.click()}>Elegir las capturas</button></>
      : <p>En el juego, escribe el código del equipo y haz una captura de cada pestaña. Arrástralas aquí, pégalas con Ctrl+V o <button className="enlace" onClick={() => encima.current?.click()}>elígelas del ordenador</button></p>}
    <input ref={encima} type="file" accept="image/*" multiple hidden onChange={e => { void anadir([...e.target.files ?? []]); e.target.value = '' }} />
    <div className="huecos">{([['movs', 'Movimientos'], ['stats', 'Estadísticas']] as const).map(([k, t]) => <div key={k} className={c[k] ? 'puesta' : ''}>{c[k] && <img src={c[k].url} alt="" />}<span>{c[k] ? `✓ ${t}` : `Falta la de ${t.toLowerCase()}`}</span></div>)}</div>
    {fallo && <p className="menos" role="alert">{fallo}</p>}
    {avance !== null ? <p role="status">Leyendo… {Math.round(avance * 100)} %</p> : <button className="boton" disabled={!c.movs} onClick={empezar}>{c.movs && !c.stats ? 'Leer sin las estadísticas' : 'Leer equipo'}</button>}
    <p className="suave">Las capturas se leen en tu {MOVIL.matches ? 'teléfono' : TACTIL.matches ? 'tablet' : 'ordenador'} y no se envían a ningún sitio.</p>
  </div>
}

export function Importar({ listo }: { listo: (eq: Mon[], dudas: string[]) => void }) {
  const [texto, setTexto] = useState(false), [txt, setTxt] = useState(''), [fallo, setFallo] = useState('')
  return <div className="importar">
    <div className="pestanas" role="tablist"><button role="tab" aria-selected={!texto} onClick={() => setTexto(false)}>Con capturas del juego</button><button role="tab" aria-selected={texto} onClick={() => setTexto(true)}>Con texto de Showdown</button></div>
    {!texto ? <Capturas listo={listo} /> : <><textarea autoFocus rows={8} value={txt} aria-label="Texto del equipo" placeholder="Pega aquí el texto del equipo" onChange={e => setTxt(e.target.value)} />
      {fallo && <p className="menos" role="alert">{fallo}</p>}
      <button className="boton" disabled={!txt.trim()} onClick={() => { const r = importar(txt); if (r.eq.length) listo(r.eq, r.fallos); else setFallo('No he encontrado ningún Pokémon en ese texto.') }}>Usar este equipo</button></>}
  </div>
}
