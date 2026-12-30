import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Guardado, Jugada } from './comun.tsx'
import { contar, dificiles, fundir, parecidas, salidas, sinRepetir, tabla } from './diario.ts'
import { deducir, interpretar } from './lectura.ts'
import * as M from './motor.ts'
import { Generations, Pokemon } from './smogon-calc.js'

M.cargar(JSON.parse(readFileSync(new URL('../public/datos.json', import.meta.url), 'utf8')))
const { D, RIVALES, ENV } = M
const eq = RIVALES.filter((r, i, l) => l.findIndex(x => M.especie(x.id) === M.especie(r.id)) === i).slice(0, 6).reduce<M.Mon[]>((a, r) => [...a, M.nuevo(r.id, a)], [])
const mon = (id: string, o: Partial<M.Mon> = {}): M.Mon => ({ ...M.nuevo(id), ...o })

test('los datos son coherentes', () => {
  assert.ok(RIVALES.length >= 30 && D.equipos.length >= 5)
  for (const r of RIVALES) {
    assert.ok(D.pokes[r.id], r.id)
    assert.ok(Math.abs(r.vs.reduce((a, x) => a + x.w, 0) - 1) < 1e-6, r.id)
    for (const x of r.vs) assert.ok(M.libres(x.m) >= 0 && x.m.sp.every(v => v >= 0 && v <= 32), r.id)
    for (const [m] of r.mv) assert.ok(D.movs[m], m)
  }
})
test('habilidades, objetos y movimientos tienen explicación', () => {
  for (const o of [D.habs, D.objs, D.movs]) assert.deepEqual(Object.keys(o).filter(k => !o[k].d), [])
  assert.match(M.detalle('fakeout'), /^Normal, físico, potencia 40, prioridad \+3\. /)
})
test('avisa de lo que no cuadra y calla si todo encaja', () => {
  const ok = mon('garchomp', { it: 'choicescarf', ab: 'roughskin', na: 'Jolly', mv: ['dragonclaw', 'earthquake', 'rockslide', 'stompingtantrum'], sp: [2, 32, 0, 0, 0, 32] }), a = (o: Partial<M.Mon>) => M.avisos([{ ...ok, ...o }]).join()
  assert.equal(a({}), '')
  assert.match(a({ mv: ['dragonclaw', 'earthquake', 'rockslide', 'protect'] }), /Pañuelo Elección.*Protección/)
  assert.match(a({ it: 'assaultvest', mv: ['dragonclaw', 'earthquake', 'rockslide', 'protect'] }), /solo deja usar ataques/)
  assert.match(a({ na: 'Modest' }), /Modesta sube At\. Esp\..*Modesta baja Ataque/)
  assert.match(a({ it: 'mysticwater' }), /tipo Agua/)
  assert.match(a({ ab: 'sandveil' }), /necesita tormenta de arena/)
  assert.doesNotMatch(M.avisos([{ ...ok, ab: 'sandveil' }, mon('tyranitar', { ab: 'sandstream' })]).join(), /necesita tormenta/)
  assert.match(M.avisos([mon('politoed', { ab: 'drizzle' }), mon('charizardmegay')]).join(), /climas distintos/)
  for (const r of RIVALES) assert.doesNotMatch(M.avisos([M.nuevo(r.id)]).join(), /Elección solo puede|solo deja usar/, r.id) // la app no propone lo que critica
})
test('la nota separa equipos de torneo de equipos flojos', () => {
  const reales = D.equipos.slice(0, 24).map(e => M.nota(e.p.map(M.completar)).total), media = reales.reduce((a, b) => a + b, 0) / reales.length
  const flojo = ['ditto', 'ariados', 'beedrill', 'castform', 'dedenne', 'chimecho'].map(id => M.nuevo(id)), n = M.nota(flojo)
  assert.ok(reales.every(x => x >= 0 && x <= 100) && media > 60, String(media))
  const campeones = D.equipos.filter(e => e.puesto === 1).map(e => M.nota(e.p.map(M.completar)).total) // los datos cambian a diario: se admite alguno raro
  assert.ok(campeones.filter(x => x >= 40).length >= campeones.length * .8, String(campeones))
  assert.equal(M.resultado(D.equipos[0].p.map(M.completar)).puesto, 1)
  assert.equal(M.resultado(eq.slice(0, 5)), undefined)
  assert.ok(n.total < 25, JSON.stringify(n))
})
test('si aguanta todo, enseña primero el ataque que más quita', () => {
  for (const r of RIVALES) for (const m of eq) { const { golpes } = M.aguante(m, r, ENV); if (golpes.length && golpes.every(g => g.p > .999999)) assert.equal(golpes[0].hi, Math.max(...golpes.map(g => g.hi)), `${m.id} ${r.id}`) }
})
test('empareja naturaleza y reparto con sentido', () => {
  const fis = [2, 32, 0, 0, 0, 32], esp = [2, 0, 0, 32, 0, 32], lento = [32, 32, 0, 0, 2, 0], muro = [32, 0, 14, 0, 20, 0]
  const con = (na: string) => [fis, esp, lento, muro].map(p => +M.casa(na, p)).join('')
  assert.equal(con('Adamant'), '1010'); assert.equal(con('Modest'), '0100'); assert.equal(con('Jolly'), '1000')
  assert.equal(con('Brave'), '0010'); assert.equal(con('Calm'), '0001')
  for (const r of RIVALES) for (const [, p] of r.v) assert.ok(p.length === 6 && p.reduce((a, b) => a + b, 0) <= 66, r.id)
})
test('las estadísticas coinciden con Smogon', () => {
  const g = Generations.get(0), K = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
  for (const { vs: [{ m }] } of RIVALES) {
    const s = new Pokemon(g, D.pokes[m.id].c, { level: 50, nature: m.na, evs: Object.fromEntries(K.map((k, i) => [k, m.sp[i]])) }).rawStats
    assert.deepEqual(K.map((_, i) => M.stat(m, i)), K.map(k => s[k]), m.id)
  }
})
test('clima, campo y objetos cambian el daño', () => {
  const zard = mon('charizardmegay'), chomp = mon('garchomp', { it: '' }), max = (e: M.Env, d = chomp) => M.dano(zard, d, 'solarbeam', e, e.yo, e.el)!.r.at(-1)!
  assert.ok(Math.abs(max({ ...ENV, clima: 'Rain' }) / max(ENV) - .5) < .03) // Rayo Solar, mitad con lluvia
  assert.ok(max(ENV, { ...chomp, it: 'assaultvest' }) < max(ENV) * .75)
  assert.equal(M.dano(mon('garchomp'), zard, 'earthquake', ENV, ENV.yo, ENV.el)!.r[0], 0)
  assert.equal(M.dano(chomp, zard, 'protect', ENV, ENV.yo, ENV.el), null)
})
test('Intimidación refuerza a quien tiene Competitivo', () => {
  const k = mon('kingambit'), c = mon('garchomp'), con = { ...ENV, yo: { ...ENV.yo, intim: true } }
  const f = (a: M.Mon, e: M.Env, mv: string) => M.dano(a, c, mv, e, e.el, e.yo)!.r.at(-1)!
  assert.ok(f(k, con, 'kowtowcleave') > f(k, ENV, 'kowtowcleave'))
  assert.ok(f(mon('rillaboom'), con, 'woodhammer') < f(mon('rillaboom'), ENV, 'woodhammer'))
})
test('velocidad: Viento Afín, Espacio Raro y Liviano', () => {
  const s = mon('sneasler', { ab: 'unburden' }), v = M.velocidad(s, ENV, ENV.yo)
  assert.equal(M.velocidad(s, ENV, { ...ENV.yo, afin: true }), v * 2)
  assert.equal(M.velocidad(s, ENV, { ...ENV.yo, gastado: true }), v * 2)
  for (const r of RIVALES) assert.ok(Math.abs(M.antes(s, r, ENV) + M.antes(s, r, { ...ENV, raro: true }) - 1) < 1e-9)
})
test('las probabilidades son válidas y no bajan al añadir defensa', () => {
  for (const m of eq) for (const r of RIVALES.slice(0, 15)) {
    const p = M.aguante(m, r, ENV).p, q = M.aguante({ ...m, sp: [32, m.sp[1], 32, m.sp[3], 32, m.sp[5]] }, r, ENV).p
    assert.ok(p >= 0 && p <= 1 + 1e-9 && q >= p - 1e-9, `${m.id} ${r.id} ${p} ${q}`)
  }
})
test('los puntos que se recomiendan consiguen lo que prometen', () => {
  let n = 0
  for (const m of eq) for (const r of RIVALES.slice(0, 12)) {
    if (M.aguante(m, r, ENV).p >= .9) continue
    const s = M.puntosPara(m, r, ENV)
    if (s) { n++; const sp = [...m.sp]; sp[0] += s.ps; sp[s.i] += s.d; assert.ok(sp.every(v => v <= 32) && M.aguante({ ...m, sp }, r, ENV).p >= .9) }
  }
  assert.ok(n > 0)
  const m = eq[0], h = M.pista(m, 2, ENV), sp = [...m.sp]
  sp[2] -= h.sobran
  for (const r of RIVALES) if (M.aguante(m, r, ENV).p >= .9) assert.ok(M.aguante({ ...m, sp }, r, ENV).p >= .9)
})
test('la preparación elige cuatro distintos y la salida está entre ellos', () => {
  for (const e of D.equipos.slice(0, 5)) {
    const p = M.preparar(eq, e.p.map(M.completar))
    assert.equal(new Set(p.cuatro).size, 4)
    assert.ok(p.salida[0] !== p.salida[1] && p.salida.every(i => p.cuatro.includes(i)))
  }
  assert.equal(M.preparar(eq.slice(0, 2), [eq[3]]).cuatro.length, 2)
})
test('importar y exportar', () => {
  assert.deepEqual(M.importar(M.exportar(eq)), { eq, fallos: [] })
  const { eq: [z], fallos } = M.importar('Llama (Charizard) (M) @ Charizardite Y\nAbility: Blaze\nEVs: 4 HP / 252 SpA / 252 Spe\nTimid Nature\n- Heat Wave\n- Splash\n\nPikachurro @ Life Orb')
  assert.deepEqual([z.id, z.sp, z.ab, z.mv], ['charizardmegay', [1, 0, 0, 32, 0, 32], 'drought', ['heatwave']])
  assert.equal(fallos.length, 2)
  assert.deepEqual(M.importar('hola'), { eq: [], fallos: ['No encuentro "hola" entre los Pokémon permitidos.'] })
})
test('sugerencias, amenazas y preguntas', () => {
  assert.equal(M.sugerir(eq.slice(0, 3)).length, 5)
  assert.ok(M.sugerir(eq).every(s => !eq.some(m => M.especie(m.id) === M.especie(s.id))))
  M.amenazas(eq); M.parejas(eq[0], ENV); M.remate(eq[0], eq, RIVALES[1].vs[0].m, ENV)
  for (let i = 0; i < 60; i++) { const q = M.pregunta(eq); assert.ok(q.bien >= 0 && q.bien < q.opciones.length && !/undefined|NaN/.test(q.texto + q.porque), JSON.stringify(q)) }
  for (const id in D.pokes) { const m = M.nuevo(id); assert.ok(m.mv.length && !/undefined/.test(M.nombre(id)), id); M.pegada(m, RIVALES[0], ENV) }
})
test('capturas: corrige erratas y deduce naturaleza y puntos', () => {
  const st = ['179', '139', '100', '155', '100', '167'], sp = ['9', '0', '0', '25', '0', '32']
  const bien = { id: 'salamencemega', it: 'salamencite', ab: 'aerilate', na: 'Timid', mv: ['dracometeor', 'hypervoice', 'tailwind', 'protect'], sp: [9, 0, 0, 25, 0, 32] }
  const l = { nombre: 'Salarnence', hab: 'Intimidacion', obj: 'Salamencita', movs: ['Cometa Draco', 'Vozarron', 'Viento Afin', 'Proteccian'], st, sp }
  assert.deepEqual(interpretar(l), { m: bien, dudas: [] })
  const roto = interpretar({ ...l, nombre: 'Rex', st: ['179', '139', '100', '', '100', '167'] }) // con mote y un número ilegible
  assert.deepEqual(roto.m, bien)
  assert.equal(roto.dudas.length, 2)
  assert.equal(interpretar({ nombre: 'zzz', hab: '', obj: '', movs: ['', '', '', ''] }).m, null)
  for (const m of eq) { const id = D.pokes[m.id].base ?? m.id, r = deducir(id, [0, 1, 2, 3, 4, 5].map(i => String(M.stat({ ...m, id }, i))), m.sp.map(String)); assert.deepEqual([r.na, r.sp], [m.na, m.sp]) }
})
test('las partidas se cuentan bien, también las antiguas sin detalles', () => {
  const j = (gano: boolean, o: Partial<Jugada> = {}): Jugada => ({ fecha: '2026-12-29', gano, motivo: '', nota: '', equipo: 'A', rivales: ['a', 'b', 'c', 'd', 'e', 'f'], ...o })
  const l = [j(true, { mios: ['x', 'y', 'z', 'w'] }), j(false, { mios: ['y', 'x', 'z', 'v'], suyos: ['a', 'b', 'c', 'd'] }), j(false)]
  assert.deepEqual(salidas(l), [{ k: 'x+y', g: 1, n: 2 }])
  assert.deepEqual(l[1].mios, ['y', 'x', 'z', 'v']) // ordenar la pareja no toca lo guardado
  assert.deepEqual(contar(l, p => p.mios ?? []).find(c => c.k === 'v'), { k: 'v', g: 0, n: 1 })
  assert.deepEqual(dificiles(l).map(c => [c.k, c.n]), [['a', 3], ['b', 3], ['c', 3], ['d', 3]]) // e y f: 1 de 2
  assert.equal(parecidas(l, ['a', 'b', 'c', 'd', 'm', 'n']).length, 3)
  assert.equal(parecidas(l, ['a', 'b', 'c', 'm', 'n', 'o']).length, 0)
  assert.equal(sinRepetir('A', ['A', 'A (2)']), 'A (3)')
  const f = tabla([j(true, { nota: '=1+1;"x"' })], id => id).split('\r\n')
  assert.ok(f.length === 2 && f[1].includes('\'=1+1;""x""'))
})
test('juntar dos dispositivos no pierde ni repite nada', () => {
  const j = (nota: string): Jugada => ({ fecha: '2026-12-30', gano: true, motivo: '', nota, equipo: 'A', rivales: [] }), base = { act: 0, racha: 1, mejor: 3 }
  const nube: Guardado = { ...base, equipos: [{ nombre: 'A', p: eq }, { nombre: 'B', p: [] }], partidas: [j('x')], tipos: { fire: [1, 2] } }
  const aqui: Guardado = { ...base, mejor: 5, equipos: [{ nombre: 'A', p: eq.slice(1) }, { nombre: 'B', p: [] }], partidas: [j('x'), j('x'), j('y')], tipos: { fire: [3, 4] } }
  const r = fundir(nube, aqui)
  assert.deepEqual(r.equipos.map(e => [e.nombre, e.p.length]), [['A', 6], ['B', 0], ['A (2)', 5]])
  assert.deepEqual(r.partidas.map(p => p.nota), ['x', 'x', 'y'])
  assert.deepEqual([r.mejor, r.tipos.fire], [5, [3, 4]])
  assert.deepEqual(fundir(nube, nube), nube)
})
