// Iconos SVG propios (sin librerías). Siempre decorativos: el texto va al lado.
const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const RUTAS = {
  inicio: <><path d="M4 11l8-7 8 7" /><path d="M6 10v9h12v-9" /></>,
  actividades: <><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  grupos: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14.2c2.4.3 4 2.2 4 5.8" /></>,
  calendario: <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  flecha: <path d="M9 6l6 6-6 6" />,
};

export default function Icono({ nombre, tam = 22 }) {
  return (
    <svg className="icono" width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...trazo}>
      {RUTAS[nombre]}
    </svg>
  );
}
