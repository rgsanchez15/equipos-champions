import './carga.css'

export const LOGO = import.meta.env.BASE_URL + 'logo.svg'

export const Carga = () => <main className="carga" role="status" aria-label="Cargando MansoDex">
  <svg viewBox="100 40 440 560" aria-hidden="true">
    <ellipse className="c-sombra" cx="320" cy="585" rx="150" ry="13" />
    <g className="c-aparato">
      <rect x="120" y="60" width="400" height="500" rx="56" fill="#ff5a63" stroke="#10203a" strokeWidth="14" />
      <path d="M127 190H300l44-48h169" fill="none" stroke="#10203a" strokeWidth="12" />
      <circle className="c-lente" cx="200" cy="126" r="40" fill="#86ccff" stroke="#f0f3fb" strokeWidth="12" />
      <circle cx="188" cy="113" r="11" fill="#fff" />
      <g className="c-luces" stroke="#10203a" strokeWidth="6"><circle cx="270" cy="102" r="13" fill="#ff7a7d" /><circle cx="310" cy="102" r="13" fill="#f6cb52" /><circle cx="350" cy="102" r="13" fill="#5ed694" /></g>
      <rect x="165" y="230" width="310" height="270" rx="34" fill="#86ccff" stroke="#10203a" strokeWidth="12" />
      <g fill="none" stroke="#10203a" strokeWidth="16" strokeLinecap="round">
        <path className="c-dormido" d="M222 340q34 34 68 0M350 340q34 34 68 0" />
        <path d="M286 418q17 20 34 0q17 20 34 0" />
      </g>
      <g className="c-despierto" fill="#10203a"><circle cx="256" cy="346" r="22" /><circle cx="384" cy="346" r="22" /></g>
      <g className="c-mofletes" fill="#ff7a7d"><ellipse cx="220" cy="405" rx="26" ry="16" /><ellipse cx="420" cy="405" rx="26" ry="16" /></g>
    </g>
  </svg>
  <img src={LOGO} alt="" />
</main>
