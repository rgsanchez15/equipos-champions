// Cuentas: quién ha entrado y su copia en Supabase. Todo se guarda antes en el navegador; la nube va detrás
import { createClient, type User } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent } from 'react'
import { LOGO } from './carga.tsx'
import { CLAVE, Poke, capa, cerrarCapas, delTipo, type Cambiar, type Guardado } from './comun.tsx'
import { fundir } from './diario.ts'
import { D } from './motor.ts'
import { Hoja } from './movil.tsx'

// Esta clave es pública a propósito: son las reglas de la base de datos (supabase/guardados.sql) las que dejan a cada uno solo con lo suyo
const sb = createClient('https://hjtetfyghtzopvdjxwiu.supabase.co', 'sb_publishable_0NpM-T7tjaSP0JpD6YeT5w_0Bx6tO5O')
const MARCA = CLAVE + '-cuenta', SIN = CLAVE + '-sin-cuenta'
/** De quién son los equipos de este navegador, qué versión de la nube tienen y si falta subir algo */
interface Marca { id: string; v: number; pend: boolean }
const leerMarca = (): Marca | undefined => { try { return JSON.parse(localStorage.getItem(MARCA) ?? 'null') ?? undefined } catch { return undefined } }

const ERRORES: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  user_already_exists: 'Ya hay una cuenta con ese correo. Pulsa «Ya tengo cuenta».',
  email_exists: 'Ya hay una cuenta con ese correo. Pulsa «Ya tengo cuenta».',
  weak_password: 'Esa contraseña es demasiado fácil. Prueba con una más larga.',
  email_address_invalid: 'Ese correo no es válido.',
  email_not_confirmed: 'Falta confirmar el correo de esta cuenta.',
  over_request_rate_limit: 'Demasiados intentos seguidos. Espera unos minutos.',
}
const explicar = (e: { code?: string }) => ERRORES[e.code ?? ''] ?? 'No he podido conectar con las cuentas. Prueba otra vez en un rato.'

export function usarCuenta(g: Guardado, setG: Cambiar, limpiar: (x: unknown) => Guardado, vacio: () => Guardado) {
  const [user, setUser] = useState<User | null | undefined>(undefined), [sin, setSin] = useState(() => !!localStorage.getItem(SIN)), [estado, setEstado] = useState<'guardado' | 'guardando' | 'fallo'>('guardado'), [juntado, setJuntado] = useState(false)
  const [r] = useState(() => ({ g, marca: leerMarca(), uid: '', otra: false, tarea: undefined as Promise<boolean> | undefined }))
  const apuntar = (m: Marca) => { r.marca = m; try { localStorage.setItem(MARCA, JSON.stringify(m)) } catch { /* de avisar se encarga App */ } }
  const poner = (n: Guardado) => { r.g = n; localStorage.setItem(CLAVE, JSON.stringify(n)); setG(() => n) }

  /** Recuerda si se prefiere usar la app sin cuenta */
  const sinCuenta = (si: boolean) => { setSin(si); try { if (si) localStorage.setItem(SIN, '1'); else localStorage.removeItem(SIN) } catch { /* solo se volverá a preguntar */ } }

  async function hacer() {
    setEstado('guardando')
    try {
      do {
        r.otra = false
        const id = r.uid
        if (!id) return false
        const { data: fila, error } = await sb.from('guardados').select('datos,version').maybeSingle()
        if (error) throw error
        if (r.uid !== id) { r.otra = true; continue }
        const nube = fila && limpiar(fila.datos), m = r.marca, base: number = fila?.version ?? 0
        let subir = true
        if (m && m.id !== id) { // quedaba lo de otra cuenta: no se mezcla
          if (m.pend) localStorage.setItem(CLAVE + '-copia', JSON.stringify(r.g))
          poner(nube ?? vacio()); subir = !nube
        } else if (nube && !m) { // primera vez en este navegador: se suma lo que hubiera, menos el equipo de ejemplo
          const ejemplo = JSON.stringify(vacio().equipos[0])
          poner(fundir(nube, { ...r.g, equipos: r.g.equipos.filter(e => JSON.stringify(e) !== ejemplo) }))
        } else if (nube && m && base !== m.v) {
          subir = m.pend
          if (subir) setJuntado(true)
          poner(subir ? fundir(nube, r.g) : nube)
        } else if (nube) subir = m!.pend
        apuntar({ id, v: base, pend: subir })
        if (!subir) continue
        const enviado = r.g, t = sb.from('guardados')
        const { data, error: mal } = await (base
          ? t.update({ datos: enviado, version: base + 1, actualizado: new Date().toISOString() }).eq('usuario', id).eq('version', base)
          : t.insert({ datos: enviado })).select('version')
        if (mal && mal.code !== '23505') throw mal
        if (!data?.length) { r.otra = true; continue } // otro dispositivo se ha adelantado: se vuelve a leer y se juntan
        if (r.uid !== id) { r.otra = true; continue }
        const queda = r.g !== enviado
        apuntar({ id, v: base + 1, pend: queda })
        r.otra ||= queda
      } while (r.otra)
      setEstado('guardado')
      return true
    } catch (e) { console.error(e); setEstado('fallo'); return false }
  }
  const sincronizar = () => { if (r.tarea) r.otra = true; else r.tarea = hacer().finally(() => { r.tarea = undefined }); return r.tarea }

  useEffect(() => {
    if (g === r.g) return
    r.g = g
    if (r.marca) apuntar({ ...r.marca, pend: true })
    if (!r.uid) return
    const t = setTimeout(sincronizar, 1500)
    return () => clearTimeout(t)
  }, [g])
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null)), alDia = () => { if (r.uid) sincronizar() }
    document.addEventListener('visibilitychange', alDia); addEventListener('online', alDia)
    return () => { data.subscription.unsubscribe(); document.removeEventListener('visibilitychange', alDia); removeEventListener('online', alDia) }
  }, [])
  useEffect(() => {
    r.uid = user?.id ?? ''
    if (r.uid) { sinCuenta(false); sincronizar() }
    // Sin marca guardada es que se ha cerrado sesión, aquí o en otra pestaña. Si solo ha caducado, los equipos se quedan
    else if (r.marca && !localStorage.getItem(MARCA)) { r.marca = undefined; setJuntado(false); poner(vacio()) }
  }, [user?.id])

  async function salir() {
    if (!await sincronizar() || r.marca?.pend) return 'No he podido subir tus últimos cambios, así que no cierro la sesión para que no los pierdas. Revisa la conexión.'
    localStorage.removeItem(MARCA)
    const { error } = await sb.auth.signOut({ scope: 'local' })
    if (error && r.marca) apuntar(r.marca)
    return error ? explicar(error) : ''
  }
  // undefined: aún se está mirando si hay sesión. Si este navegador ya tenía cuenta, no se espera a la red
  const conocido = !!r.marca, pantalla = user || sin || (user === undefined && conocido) ? 'app' : user === null ? 'entrada' : 'espera'
  return { user, estado, juntado, conocido, pantalla, salir, sincronizar, sinCuenta }
}

/** Lanza una petición y enseña el error si lo hay */
function usarEnvio() {
  const [mal, setMal] = useState(''), [espera, setEspera] = useState(false)
  const hacer = async (f: () => Promise<string>) => {
    setEspera(true); setMal('')
    const e = await f().catch(x => { console.error(x); return explicar({}) })
    setEspera(false); setMal(e)
  }
  return { mal, setMal, espera, hacer }
}

/** Pantalla de entrada: sale antes que la app si no se ha entrado ni se ha elegido seguir sin cuenta */
export function Entrada({ c, muestra }: { c: ReturnType<typeof usarCuenta>; muestra: string[] }) {
  const [nueva, setNueva] = useState(!c.conocido), [ver, setVer] = useState(false), { mal, setMal, espera, hacer } = usarEnvio()
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const d = new FormData(ev.currentTarget), email = String(d.get('correo')).trim(), password = String(d.get('clave'))
    hacer(async () => {
      if (!nueva) { const { error } = await sb.auth.signInWithPassword({ email, password }); return error ? explicar(error) : '' }
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { nombre: String(d.get('nombre')).trim() } } })
      return error ? explicar(error) : data.session ? '' : 'Falta confirmar el correo de esta cuenta.'
    })
  }
  return <main className="entrada">
    <section className="portada">
      <h1><img src={LOGO} alt="MansoDex" /></h1>
      <p>Monta tu equipo de dobles y mira al momento qué aguanta y a quién debilita.</p>
      <div className="muestra" aria-hidden="true">{muestra.map(id => <span key={id} style={delTipo(D.pokes[id].t[0])}><Poke id={id} tam={120} /></span>)}</div>
    </section>
    <section className="acceso">
      <div className="pestanas">{([[true, 'Registrarse'], [false, 'Iniciar sesión']] as const).map(([v, t]) => <button key={t} type="button" aria-pressed={nueva === v} onClick={() => { setNueva(v); setMal('') }}>{t}</button>)}</div>
      <form onSubmit={enviar}>
        <p className="suave">{nueva ? 'Tendrás tus equipos y partidas en todos tus dispositivos. Lo que ya tengas en este navegador se guardará en tu cuenta.' : 'Entra para ver tus equipos y partidas.'}</p>
        {nueva && <label>Nombre de usuario<input name="nombre" required maxLength={30} autoComplete="nickname" /></label>}
        <label>Correo<input name="correo" type="email" required autoComplete="email" /></label>
        <label>Contraseña<input name="clave" type={ver ? 'text' : 'password'} required minLength={nueva ? 8 : undefined} autoComplete={nueva ? 'new-password' : 'current-password'} /></label>
        <label className="ver"><input type="checkbox" checked={ver} onChange={e => setVer(e.target.checked)} />Ver la contraseña</label>
        {nueva && <p className="suave">Mínimo 8 caracteres. Apúntala bien: de momento no se puede recuperar.</p>}
        {mal && <p className="menos" role="alert">{mal}</p>}
        <button className="boton" disabled={espera}>{espera ? 'Un momento…' : nueva ? 'Crear mi cuenta' : 'Entrar'}</button>
      </form>
      <button className="enlace" onClick={() => c.sinCuenta(true)}>Seguir sin cuenta</button>
    </section>
  </main>
}

/** Botón de la cabecera: con cuenta abre su panel; sin ella lleva a la pantalla de entrada */
export function Cuenta({ c }: { c: ReturnType<typeof usarCuenta> }) {
  const [abierta, setAbierta] = useState(false), { mal, setMal, espera, hacer } = usarEnvio(), { user } = c
  if (!user) return <button className="interruptor quien-soy" onClick={() => c.sinCuenta(false)}>Entrar</button>
  const cerrar = () => setAbierta(false), nombre: string = user.user_metadata.nombre || user.email
  return <>
    <button className="interruptor quien-soy" onClick={() => { setMal(''); capa(cerrar); setAbierta(true) }}>{nombre}{c.estado === 'fallo' && <span className="duda"> · sin subir</span>}</button>
    {abierta && <Hoja titulo="Tu cuenta" cerrar={cerrar}>
      <p><b>{nombre}</b>{nombre !== user.email && <span className="suave"> · {user.email}</span>}</p>
      <p role="status" className={c.estado === 'fallo' ? 'duda' : 'suave'}>{{ guardado: 'Tus equipos y partidas están guardados en tu cuenta.', guardando: 'Guardando…', fallo: 'Los últimos cambios están solo en este navegador. Se subirán cuando haya conexión.' }[c.estado]}</p>
      {c.juntado && <p className="duda">Habías cambiado cosas en dos sitios a la vez y he guardado las dos versiones. Si ves un equipo repetido, borra el que sobre.</p>}
      {c.estado === 'fallo' && <button className="boton claro" onClick={c.sincronizar}>Subir ahora</button>}
      {mal && <p className="menos" role="alert">{mal}</p>}
      <button className="boton" disabled={espera} onClick={() => hacer(async () => { const e = await c.salir(); if (!e) cerrarCapas(); return e })}>Cerrar sesión</button>
      <p className="suave">Al cerrarla, tus equipos se quitan de este navegador, pero siguen en tu cuenta.</p>
    </Hoja>}
  </>
}
