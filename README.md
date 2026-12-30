# Equipos para Pokémon Champions

App en español para montar equipos de dobles: qué aguantas, a quién debilitas, quién va primero, qué falla en tu equipo y equipos reales de torneo.

## Usarla (lo más fácil)

Abre **https://rgsanchez15.github.io/equipos-champions/** en el navegador. No hay que instalar nada y puedes usarla sin cuenta. Los datos se actualizan solos cada día.

Sin cuenta, tus equipos y partidas se guardan solo en tu navegador: si borras los datos de navegación, se pierden. Si te registras en la pantalla de entrada, los tendrás en todos tus dispositivos. Todavía no se puede recuperar una contraseña olvidada. Para pasar un equipo a otra persona, usa *Más opciones* y *Copiar para compartir*; la otra persona lo pega en *Importar equipo*.

## Tenerla en tu ordenador (Windows)

1. Instala [Node.js](https://nodejs.org), versión LTS (24 o posterior).
2. En esta página, pulsa **Code** y después **Download ZIP**.
3. Descomprime el ZIP en una carpeta.
4. Abre **abrir.cmd** con doble clic. La primera vez tarda un poco porque descarga lo que necesita. Si Windows avisa de que no conoce el archivo, pulsa *Más información* y *Ejecutar de todas formas*.
5. Se abre en el navegador. Deja abierta la ventana negra mientras la uses; al cerrarla, se cierra la app.

## De dónde salen los datos

- Torneos: [Limitless](https://play.limitlesstcg.com/)
- Clasificatoria del juego: datos de [Pokémon Champions Battle Data](https://championsbattledata.com/)
- Repartos y cálculo de daño: [Smogon](https://www.smogon.com/stats/) y [@smogon/calc](https://github.com/smogon/damage-calc) (licencia MIT, incluida en `src/smogon-calc.js`)
- Textos, dibujos y datos del juego: [PokeAPI](https://pokeapi.co/) y [Pokémon Showdown](https://pokemonshowdown.com/)

Proyecto de aficionados, gratuito y sin relación con Nintendo, Creatures, GAME FREAK ni The Pokémon Company. Pokémon y sus nombres son marcas de sus dueños.
