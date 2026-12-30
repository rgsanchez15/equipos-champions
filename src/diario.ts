// Saca conclusiones de las partidas apuntadas. Solo cuenta lo que el jugador ha contestado
import type { Guardado, Jugada } from './comun.tsx'

export interface Cuenta { k: string; g: number; n: number }
/** Partidas jugadas y ganadas por cada valor que devuelve f, de más a menos jugadas */
export function contar(l: Jugada[], f: (p: Jugada) => string[]): Cuenta[] {
  const o = new Map<string, Cuenta>()
  for (const p of l) for (const k of new Set(f(p))) { const c = o.get(k) ?? { k, g: 0, n: 0 }; c.n++; c.g += +p.gano; o.set(k, c) }
  return [...o.values()].sort((a, b) => b.n - a.n || b.g - a.g)
}
/** Los dos que salen primero, sin importar el orden */
export const pareja = (ids: string[] = []) => ids.length > 1 ? ids.slice(0, 2).sort().join('+') : ''
export const salidas = (l: Jugada[]) => contar(l, p => [pareja(p.mios)].filter(Boolean))
/** Rivales con los que se pierde más de la mitad; si se sabe a quién sacó, los que se quedaron fuera no cuentan */
export const dificiles = (l: Jugada[]) => contar(l, p => p.suyos?.length === 4 ? p.suyos : p.rivales).filter(c => c.n > 1 && c.g / c.n < .5).sort((a, b) => b.n - b.g - (a.n - a.g))
/** Partidas contra equipos que comparten al menos cuatro Pokémon con este */
export const parecidas = (l: Jugada[], riv: string[]) => l.filter(p => p.rivales.filter(id => riv.includes(id)).length >= 4)
/** Evita que dos equipos compartan nombre y se mezclen sus partidas */
export function sinRepetir(nombre: string, usados: string[]) {
  let n = nombre
  for (let i = 2; usados.includes(n); i++) n = `${nombre} (${i})`
  return n
}
/** Tabla que abre Excel en español. El apóstrofo evita que una nota se ejecute como fórmula */
export function tabla(l: Jugada[], nombre: (id: string) => string) {
  const c = (s = '') => `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`, j = (ids?: string[]) => (ids ?? []).map(nombre).join(', ')
  return '\ufeff' + [['Fecha', 'Resultado', 'Equipo', 'Equipo rival', 'Mi salida', 'Mis dos de atrás', 'Salida rival', 'Sus dos de atrás', 'Mi mejor Pokémon', 'Quién me costó más', 'Qué usó el rival', 'Por qué', 'Seguí la recomendación', 'Nota'],
    ...l.map(p => [p.fecha, p.gano ? 'Ganada' : 'Perdida', p.equipo, j(p.rivales), j(p.mios?.slice(0, 2)), j(p.mios?.slice(2)), j(p.suyos?.slice(0, 2)), j(p.suyos?.slice(2)), p.mejor && nombre(p.mejor), p.peor && nombre(p.peor), p.uso?.join(', '), p.motivo, p.consejo === undefined ? '' : p.consejo ? 'Sí' : 'No', p.nota])].map(f => f.map(x => c(x || '')).join(';')).join('\r\n')
}
/** Junta lo de la nube con lo de este navegador sin perder nada: lo idéntico no se repite y dos versiones de un equipo quedan como dos */
export function fundir(nube: Guardado, aqui: Guardado): Guardado {
  const faltan = <T,>(a: T[], b: T[]) => { const ya = a.map(x => JSON.stringify(x)); return b.filter(x => { const i = ya.indexOf(JSON.stringify(x)); if (i >= 0) ya.splice(i, 1); return i < 0 }) }
  const equipos = [...nube.equipos]
  for (const e of faltan(nube.equipos, aqui.equipos)) equipos.push({ ...e, nombre: sinRepetir(e.nombre, equipos.map(q => q.nombre)) })
  const tipos = { ...nube.tipos }
  for (const [t, v] of Object.entries(aqui.tipos)) if (v[1] > (tipos[t]?.[1] ?? 0)) tipos[t] = v
  return { ...nube, equipos, partidas: [...nube.partidas, ...faltan(nube.partidas, aqui.partidas)], racha: Math.max(nube.racha, aqui.racha), mejor: Math.max(nube.mejor, aqui.mejor), tipos }
}
